import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifyPassword, signToken } from "@/lib/auth";
import { recordActivity } from "@/lib/audit-service";
import { getErrorMessage } from "@/lib/error-utils";

export async function POST(req: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { status: "fail", message: "Invalid JSON request body" },
        { status: 400 }
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { status: "fail", message: "Email and password are required" },
        { status: 400 }
      );
    }

    const { email, password } = body as { email?: unknown; password?: unknown };

    if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
      return NextResponse.json(
        { status: "fail", message: "Email and password are required" },
        { status: 400 }
      );
    }

    const identifier = email.trim();

    const user = await prisma.users.findFirst({
      where: {
        OR: [{ email: identifier }, { mobile: identifier }],
      },
    });

    if (!user) {
      return NextResponse.json(
        { status: "fail", message: "Invalid user credentials" },
        { status: 401 }
      );
    }

    if (user.status !== "approved") {
      return NextResponse.json(
        { status: "fail", message: "Your account is pending or disabled" },
        { status: 403 }
      );
    }

    const isValid = await verifyPassword(password, user.password);
    if (!isValid) {
      return NextResponse.json(
        { status: "fail", message: "Incorrect password" },
        { status: 401 }
      );
    }

    const token = signToken({
      userId: Number(user.id),
      email: user.email,
      name: user.name,
      role: user.role,
    });

    let permissions: Record<string, boolean> | null = null;
    if (user.permissions) {
      try {
        const parsed = JSON.parse(user.permissions);
        permissions = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
      } catch {
        permissions = null;
      }
    }

    // Record login activity in audit logs
    try {
      await recordActivity({
        req,
        userId: user.id,
        action: "LOGIN",
        module: "Auth & Sessions",
        description: `User "${user.name}" (${user.email || user.mobile}) logged in successfully with role "${user.role}"`,
      });
    } catch {}

    const response = NextResponse.json({
      status: "success",
      message: "Login Successful",
      token,
      role: user.role,
      user: {
        id: Number(user.id),
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        role: user.role,
        img_url: user.img_url,
        permissions,
      },
      permissions,
    });

    // Set HTTP-only Cookie for security (24 hours expiry)
    response.cookies.set({
      name: "token",
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 24 * 60 * 60, // 24 hours
    });

    return response;
  } catch (error: unknown) {
    console.error("Login Error:", error);
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Internal server error") },
      { status: 500 }
    );
  }
}
