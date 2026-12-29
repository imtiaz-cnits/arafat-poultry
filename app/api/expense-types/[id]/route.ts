import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { recordActivity } from "@/lib/audit-service";
import { getErrorMessage } from "@/lib/error-utils";

export const dynamic = "force-dynamic";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "expenses" });
    if (authResult.errorResponse) return authResult.errorResponse;
    const userId = Number(authResult.user.id);
    const { id } = await params;
    const typeId = BigInt(id);
    const body = await req.json();

    const { type_name, status } = body;

    const updated = await prisma.expense_types.update({
      where: { id: typeId },
      data: {
        type_name: type_name !== undefined ? type_name.trim() : undefined,
        status: status !== undefined ? status : undefined,
      },
    });

    try {
      await recordActivity({
        req,
        userId,
        action: "UPDATE",
        module: "Expenses",
        entityId: String(updated.id),
        description: `Updated expense category "${updated.type_name}"`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "Expense type updated successfully",
      data: {
        ...updated,
        id: Number(updated.id),
        user_id: Number(updated.user_id),
      },
    });

  } catch (error: unknown) {
    return NextResponse.json({ status: "fail", message: getErrorMessage(error) }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth(req, {
      requiredRole: ["admin", "manager"],
      requiredPermission: "expenses",
    });
    if (authResult.errorResponse) return authResult.errorResponse;
    const userId = Number(authResult.user.id);
    const { id } = await params;
    const typeId = BigInt(id);

    const expenseCount = await prisma.expenses.count({
      where: { expense_type_id: typeId },
    });

    if (expenseCount > 0) {
      return NextResponse.json(
        {
          status: "fail",
          message: `Cannot delete expense type with ${expenseCount} existing expense records.`,
        },
        { status: 400 }
      );
    }

    const existingType = await prisma.expense_types.findUnique({
      where: { id: typeId },
      select: { id: true, type_name: true },
    });

    await prisma.expense_types.delete({
      where: { id: typeId },
    });

    try {
      await recordActivity({
        req,
        userId,
        action: "DELETE",
        module: "Expenses",
        entityId: String(typeId),
        description: `Deleted expense category "${existingType?.type_name || typeId}"`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "Expense type deleted successfully",
    });
  } catch (error: unknown) {
    return NextResponse.json({ status: "fail", message: getErrorMessage(error) }, { status: 500 });
  }
}
