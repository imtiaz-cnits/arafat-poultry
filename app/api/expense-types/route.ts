import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { recordActivity } from "@/lib/audit-service";
import { getErrorMessage } from "@/lib/error-utils";

export const dynamic = "force-dynamic";

// GET: All Expense Types (Rule 4.1: id desc)
export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) return authResult.errorResponse;
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim().toLowerCase();

    const types = await prisma.expense_types.findMany({
      orderBy: { id: "desc" },
      include: {
        expenses: {
          select: {
            id: true,
            expense_amount: true,
          },
        },
      },
    });

    let formatted = types.map((t) => {
      const totalAmount = t.expenses.reduce(
        (sum, e) => sum + parseFloat(String(e.expense_amount || 0)),
        0
      );

      return {
        id: Number(t.id),
        type_name: t.type_name,
        status: t.status,
        total_records: t.expenses.length,
        total_amount: totalAmount,
        created_at: t.created_at,
      };
    });

    if (search) {
      formatted = formatted.filter((t) => t.type_name.toLowerCase().includes(search));
    }

    return NextResponse.json({
      status: "success",
      data: formatted,
    });
  } catch (error: unknown) {
    console.error("Expense Types GET Error:", error);
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to load expense types") },
      { status: 500 }
    );
  }
}

// POST: Create Expense Type
export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "expenses" });
    if (authResult.errorResponse) return authResult.errorResponse;
    const userId = Number(authResult.user.id);

    const body = await req.json();
    const { type_name, status } = body;

    if (!type_name || !type_name.trim()) {
      return NextResponse.json(
        { status: "fail", message: "Expense type name is required!" },
        { status: 400 }
      );
    }

    const created = await prisma.expense_types.create({
      data: {
        type_name: type_name.trim(),
        status: status || "Active",
        user_id: BigInt(userId),
      },
    });

    try {
      await recordActivity({
        req,
        userId,
        action: "CREATE",
        module: "Expenses",
        entityId: String(created.id),
        description: `Created expense category "${created.type_name}"`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "Expense type created successfully",
      data: {
        ...created,
        id: Number(created.id),
        user_id: Number(created.user_id),
      },
    });

  } catch (error: unknown) {
    console.error("Expense Type Create Error:", error);
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to create expense type") },
      { status: 500 }
    );
  }
}
