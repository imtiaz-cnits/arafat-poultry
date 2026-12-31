import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth, hashPassword } from "@/lib/auth";
import { isSuperAdminRole, isDevUser, isValidSystemRole, DEV_EMAILS, normalizePermissions } from "@/lib/roles";
import { recordActivity } from "@/lib/audit-service";
import { getSavedPasswordsMap, saveUserPassword } from "@/lib/password-vault";

export const dynamic = "force-dynamic";

// GET: All Users (Ordered descending by ID as per PROJECT_RULES)
export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) return authResult.errorResponse;
    const authUser = authResult.user;
    if (!isDevUser(authUser.email) && !isSuperAdminRole(authUser.role)) {
      return NextResponse.json({ status: "fail", message: "অননুমোদিত: ইউজার তালিকা শুধুমাত্র সুপার অ্যাডমিন দেখতে পারবেন" }, { status: 403 });
    }

    const users = await prisma.users.findMany({
      where: { NOT: { email: { in: DEV_EMAILS } } },
      orderBy: { id: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        mobile: true,
        role: true,
        status: true,
        img_url: true,
        permissions: true,
        created_at: true,
      },
    });

    const visibleUsers = users.filter((u) => !isDevUser(u.email));
    const savedPasswords = await getSavedPasswordsMap(visibleUsers.map((u) => u.id));

    const serializedUsers = visibleUsers.map((u) => {
      let parsedPermissions: Record<string, boolean> | null = null;
      if (u.permissions) {
        try {
          parsedPermissions = JSON.parse(u.permissions);
        } catch {
          parsedPermissions = null;
        }
      }
      return {
        ...u,
        id: Number(u.id),
        permissions: parsedPermissions,
        saved_password: savedPasswords.get(Number(u.id)) ?? null,
      };
    });

    return NextResponse.json({
      status: "success",
      data: serializedUsers,
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { status: "fail", message: error instanceof Error ? error.message : "Failed to load users" },
      { status: 500 }
    );
  }
}

// POST: Create User by Admin
export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) return authResult.errorResponse;
    const authUser = authResult.user;
    if (!isDevUser(authUser.email) && !isSuperAdminRole(authUser.role)) {
      return NextResponse.json({ status: "fail", message: "অননুমোদিত: নতুন ইউজার শুধুমাত্র সুপার অ্যাডমিন তৈরি করতে পারবেন" }, { status: 403 });
    }

    const body = await req.json();
    const { name, email, mobile, password, role, status, permissions, img_url } = body;

    if (!name || !mobile || typeof password !== "string" || !password.trim() || !role) {
      return NextResponse.json(
        { status: "fail", message: "Name, mobile, password, and role are required" },
        { status: 400 }
      );
    }

    const normalizedRole = String(role).trim().toLowerCase();
    if (normalizedRole === "super_admin") {
      return NextResponse.json(
        { status: "fail", message: "সুপার অ্যাডমিন পদবী শুধুমাত্র dev@arafatpoultry.com এর জন্য সংরক্ষিত" },
        { status: 400 }
      );
    }
    if (!isValidSystemRole(normalizedRole)) {
      return NextResponse.json(
        { status: "fail", message: `Invalid role "${normalizedRole}"` },
        { status: 400 }
      );
    }


    // Check duplicate
    if (email) {
      const existing = await prisma.users.findFirst({ where: { email } });
      if (existing) {
        return NextResponse.json(
          { status: "fail", message: "Email already in use" },
          { status: 400 }
        );
      }
    }

    const hashedPassword = await hashPassword(password);
    const cleanPermissions =
      permissions && typeof permissions === "object" && !Array.isArray(permissions)
        ? normalizePermissions(permissions as Record<string, unknown>, {
            allowUsersManagement: false,
          })
        : normalizePermissions(null, { allowUsersManagement: false });

    const newUser = await prisma.users.create({
      data: {
        name,
        email: email || null,
        mobile,
        password: hashedPassword,
        role: normalizedRole,
        status: status || "approved",
        img_url: img_url || null,
        otp: "000000",
        permissions: JSON.stringify(cleanPermissions),
      },
    });

    await saveUserPassword(newUser.id, password);

    await recordActivity({
      req,
      userId: authUser.id,
      action: "CREATE",
      module: "Users & Roles",
      entityId: newUser.id,
      description: `Created new user account for "${newUser.name}" (${newUser.email || newUser.mobile}) with role "${newUser.role}"`,
    });

    return NextResponse.json({
      status: "success",
      message: "User created successfully",
      data: {
        id: Number(newUser.id),
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
      },
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { status: "fail", message: error instanceof Error ? error.message : "Failed to create user" },
      { status: 500 }
    );
  }
}
