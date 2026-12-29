import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { recordActivity } from "@/lib/audit-service";
import { getErrorMessage } from "@/lib/error-utils";

export const dynamic = "force-dynamic";

// GET: All Brands (Newest first, Rule 4.1)
export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) return authResult.errorResponse;
    const brands = await prisma.brands.findMany({
      orderBy: { id: "desc" },
    });

    const serialized = brands.map((b) => ({
      ...b,
      id: Number(b.id),
      user_id: Number(b.user_id),
    }));

    return NextResponse.json({
      status: "success",
      data: serialized,
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to load brands") },
      { status: 500 }
    );
  }
}

// POST: Create Brand
export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "stock" });
    if (authResult.errorResponse) return authResult.errorResponse;
    const userId = Number(authResult.user.id);

    const body = await req.json();
    const { name, logo, status } = body;

    if (!name || name.trim() === "") {
      return NextResponse.json(
        { status: "fail", message: "Brand name is required" },
        { status: 400 }
      );
    }

    const brand = await prisma.brands.create({
      data: {
        name: name.trim(),
        logo: logo || null,
        status: status || "active",
        user_id: BigInt(userId),
      },
    });

    try {
      await recordActivity({
        req,
        userId,
        action: "CREATE",
        module: "Brands",
        entityId: String(brand.id),
        description: `Created brand "${brand.name}"`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "Brand created successfully",
      data: {
        ...brand,
        id: Number(brand.id),
        user_id: Number(brand.user_id),
      },
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to create brand") },
      { status: 500 }
    );
  }
}
