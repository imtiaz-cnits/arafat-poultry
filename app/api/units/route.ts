import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { recordActivity } from "@/lib/audit-service";
import { getErrorMessage } from "@/lib/error-utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) return authResult.errorResponse;
    const units = await prisma.units.findMany({
      orderBy: { id: "desc" },
    });

    const serialized = units.map((u) => ({
      ...u,
      id: Number(u.id),
      user_id: Number(u.user_id),
    }));

    return NextResponse.json({
      status: "success",
      data: serialized,
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to load units") },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "stock" });
    if (authResult.errorResponse) return authResult.errorResponse;
    const userId = Number(authResult.user.id);

    const body = await req.json();
    const { unit_name, status } = body;

    if (!unit_name || unit_name.trim() === "") {
      return NextResponse.json(
        { status: "fail", message: "Unit name is required" },
        { status: 400 }
      );
    }

    const unit = await prisma.units.create({
      data: {
        unit_name: unit_name.trim(),
        status: status || "active",
        user_id: BigInt(userId),
      },
    });

    try {
      await recordActivity({
        req,
        userId,
        action: "CREATE",
        module: "Units",
        entityId: String(unit.id),
        description: `Created measurement unit "${unit.unit_name}"`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "Unit created successfully",
      data: {
        ...unit,
        id: Number(unit.id),
        user_id: Number(unit.user_id),
      },
    });

  } catch (error: unknown) {
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to create unit") },
      { status: 500 }
    );
  }
}
