import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { isAdminRole, isSuperAdminRole } from "@/lib/roles";

function parsePermissions(raw: string | null | undefined): Record<string, boolean> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function getJwtSecret(): string | null {
  const secret = process.env.JWT_SECRET?.trim();
  return secret && secret.length > 0 ? secret : null;
}

export interface TokenPayload {
  userId: number;
  email: string | null;
  name: string;
  role: string;
}

/**
 * Hash password with bcrypt
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

/**
 * Compare password with hash (supports both standard $2a$ and Laravel $2y$ hashes)
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  if (!password || !hash) return false;
  const normalizedHash = hash.startsWith("$2y$") ? "$2a$" + hash.slice(4) : hash;
  return bcrypt.compare(password, normalizedHash);
}

/**
 * Sign JWT token - 24 Hours expiry
 */
export function signToken(payload: TokenPayload): string {
  const secret = getJwtSecret();
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is not configured.");
  }
  return jwt.sign(payload, secret, { algorithm: "HS256", expiresIn: "24h" });
}

/**
 * Verify JWT token strictly using configured JWT_SECRET (no unverified decode fallback)
 */
export function verifyToken(token: string): TokenPayload | null {
  if (!token || typeof token !== "string") return null;
  const secret = getJwtSecret();
  if (!secret) return null;

  try {
    const decoded = jwt.verify(token, secret, { algorithms: ["HS256"] }) as jwt.JwtPayload;
    if (!decoded || typeof decoded !== "object") return null;
    const rawUserId = decoded.userId ?? (decoded as Record<string, unknown>).id;
    const userId = Number(rawUserId);
    if (!Number.isInteger(userId) || userId <= 0) return null;

    return {
      userId,
      email: typeof decoded.email === "string" ? decoded.email : null,
      name: typeof decoded.name === "string" ? decoded.name : "",
      role: typeof decoded.role === "string" ? decoded.role : "",
    };
  } catch {
    return null;
  }
}

/**
 * Get authenticated user from request (fail-closed: returns null when unauthenticated or invalid)
 */
export async function getAuthUser(req?: NextRequest) {
  try {
    let token: string | undefined;

    if (req) {
      const authHeader = req.headers?.get?.("authorization");
      if (authHeader && authHeader.startsWith("Bearer ")) {
        token = authHeader.substring(7).trim();
      } else if (req.cookies && typeof req.cookies.get === "function") {
        token = req.cookies.get("token")?.value;
      }
    } else {
      try {
        const cookieStore = await cookies();
        token = cookieStore.get("token")?.value;
      } catch {
        return null;
      }
    }

    if (!token) {
      return null;
    }

    const payload = verifyToken(token);
    if (!payload?.userId) {
      return null;
    }

    const user = await prisma.users.findUnique({
      where: { id: BigInt(payload.userId) },
      select: {
        id: true,
        name: true,
        email: true,
        mobile: true,
        role: true,
        status: true,
        permissions: true,
        img_url: true,
      },
    });

    if (!user || user.status !== "approved") {
      return null;
    }

    return {
      ...user,
      id: Number(user.id),
      permissions: parsePermissions(user.permissions),
    };
  } catch (error) {
    console.error("Auth check failed:", error);
    return null;
  }
}

export type AuthUser = NonNullable<Awaited<ReturnType<typeof getAuthUser>>>;

export type RequireAuthResult =
  | { user: AuthUser; errorResponse?: undefined }
  | { user: AuthUser | null; errorResponse: NextResponse };

export interface RequireAuthOptions {
  requiredRole?: string | string[];
  requiredPermission?: string;
}

/**
 * Enforce authentication and role/permission checks server-side.
 * Rejects unauthenticated requests with 401 or forbidden with 403.
 */
export async function requireAuth(
  req?: NextRequest,
  options?: RequireAuthOptions
): Promise<RequireAuthResult> {
  const user = await getAuthUser(req);
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { status: "fail", message: "Unauthorized. Please log in to continue." },
        { status: 401 }
      ),
    };
  }

  if (options?.requiredRole) {
    const roles = Array.isArray(options.requiredRole)
      ? options.requiredRole
      : [options.requiredRole];
    const isSuperOnly = roles.length > 0 && roles.every((r) => isSuperAdminRole(r));
    const allowed =
      roles.includes(user.role) ||
      (isSuperOnly ? isSuperAdminRole(user.role) : isAdminRole(user.role));
    if (!allowed) {
      return {
        user,
        errorResponse: NextResponse.json(
          { status: "fail", message: "Forbidden. Insufficient role permissions." },
          { status: 403 }
        ),
      };
    }
  }

  if (options?.requiredPermission && !isAdminRole(user.role)) {
    if (!user.permissions || !user.permissions[options.requiredPermission]) {
      return {
        user,
        errorResponse: NextResponse.json(
          { status: "fail", message: `Forbidden. Missing permission: ${options.requiredPermission}` },
          { status: 403 }
        ),
      };
    }
  }

  return { user };
}
