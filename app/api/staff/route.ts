import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { requireAuth } from "@/lib/auth";
import { isAdminRole, isSuperAdminRole, isValidSystemRole, SUPER_ADMIN_EMAIL } from "@/lib/roles";
import { recordActivity } from "@/lib/audit-service";
import { getErrorMessage } from "@/lib/error-utils";

export const dynamic = "force-dynamic";

// GET: All Staff & Employees
export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const userRole = String(authResult.user.role || "").toLowerCase();
    const userPerms = (authResult.user.permissions || {}) as Record<string, boolean>;
    const canViewSalaries = isAdminRole(userRole) || userRole === "manager";
    if (!canViewSalaries && !userPerms.expenses) {
      return NextResponse.json(
        { status: "fail", message: "Forbidden: Staff salary directory requires manager or admin access." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim().toLowerCase();

    const staffMembers = await prisma.users.findMany({
      where: {
        role: "staff",
        NOT: {
          email: {
            in: ["dev@arafatpoultry.com", "admin1@arafatpoultry.com", "admin2@arafatpoultry.com", "sayem@arafatpoultry.com"]
          }
        }
      },
      orderBy: { id: "desc" },
      include: {
        expenses_expenses_staff_idTousers: {
          select: {
            id: true,
            expense_amount: true,
            date: true,
          },
        },
      },
    });

    let formatted = staffMembers.map((s) => {
      const totalPaid = s.expenses_expenses_staff_idTousers.reduce(
        (sum, e) => sum + parseFloat(String(e.expense_amount || 0)),
        0
      );

      if (!canViewSalaries) {
        return {
          id: Number(s.id),
          name: s.name,
          role: s.role || "staff",
          status: s.status,
        };
      }

      return {
        id: Number(s.id),
        name: s.name,
        email: s.email,
        mobile: s.mobile,
        role: s.role || "staff",
        status: s.status,
        total_salary_paid: totalPaid,
        total_payout_count: s.expenses_expenses_staff_idTousers.length,
        created_at: s.created_at,
      };
    });

    if (search) {
      formatted = formatted.filter(
        (s) =>
          s.name.toLowerCase().includes(search) ||
          ("mobile" in s && typeof s.mobile === "string" && s.mobile.includes(search)) ||
          s.role.toLowerCase().includes(search)
      );
    }

    return NextResponse.json({
      status: "success",
      data: formatted,
    });
  } catch (error: unknown) {
    console.error("Staff GET Error:", error);
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to load staff") },
      { status: 500 }
    );
  }
}

// POST: Add New Staff Member
export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredRole: "admin" });
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const body = await req.json();
    const { name, mobile, email, role, password, status } = body;

    if (!name || !mobile) {
      return NextResponse.json(
        { status: "fail", message: "Staff name and mobile number are required!" },
        { status: 400 }
      );
    }

    if (typeof password !== "string" || !password.trim()) {
      return NextResponse.json(
        { status: "fail", message: "A non-empty password is required for new staff accounts." },
        { status: 400 }
      );
    }

    const targetRole = role ? String(role).trim().toLowerCase() : "staff";
    if (isSuperAdminRole(targetRole)) {
      return NextResponse.json(
        { status: "fail", message: `Super Admin role is reserved exclusively for ${SUPER_ADMIN_EMAIL}` },
        { status: 403 }
      );
    }
    if (!isValidSystemRole(targetRole)) {
      return NextResponse.json(
        { status: "fail", message: `Invalid role "${targetRole}". Allowed roles: admin, manager, staff.` },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(password.trim(), 10);

    const newStaff = await prisma.users.create({
      data: {
        name: name.trim(),
        mobile: mobile.trim(),
        email: email ? email.trim() : null,
        role: targetRole,
        password: hashedPassword,
        status: status || "approved",
        otp: "0",
      },
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "CREATE",
        module: "Staff & Employees",
        entityId: String(newStaff.id),
        description: `Created staff member "${newStaff.name}" (Role: ${newStaff.role}, Mobile: ${newStaff.mobile})`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "Staff member created successfully",
      data: {
        id: Number(newStaff.id),
        name: newStaff.name,
        mobile: newStaff.mobile,
        email: newStaff.email,
        role: newStaff.role,
        status: newStaff.status,
      },
    });
  } catch (error: unknown) {
    console.error("Staff Create Error:", error);
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to create staff") },
      { status: 500 }
    );
  }
}
