import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { recordActivity } from "@/lib/audit-service";
import {
  parseFinitePositive,
  parsePositiveIntId,
  reverseAndDeleteFinancialTransactions,
  round2,
  toDhakaDateString,
} from "@/lib/financial-service";

export const dynamic = "force-dynamic";

function extractBatchTagId(details: string | null | undefined): bigint | null {
  if (!details) return null;
  const match = String(details).match(/\[BATCH:(\d+)\]/i);
  return match?.[1] ? parsePositiveIntId(match[1]) : null;
}

function extractFlockTagId(details: string | null | undefined): bigint | null {
  if (!details) return null;
  const match = String(details).match(/\[FLOCK:(\d+)\]/i);
  return match?.[1] ? parsePositiveIntId(match[1]) : null;
}

function extractPvTagNo(details: string | null | undefined): string | null {
  if (!details) return null;
  const match = String(details).match(/\[PV:([^\]]+)\]/);
  return match?.[1]?.trim() || null;
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "expenses" });
    if (authResult.errorResponse) return authResult.errorResponse;
    const userId = Number(authResult.user.id);
    const { id } = await params;
    const expenseId = parsePositiveIntId(id);
    if (!expenseId) {
      return NextResponse.json({ status: "fail", message: "Invalid expense ID" }, { status: 400 });
    }

    const body = await req.json();
    const { expense_type_id, staff_id, expense_amount, expense_details, date } = body;

    let parsedExpTypeId: bigint | undefined;
    if (expense_type_id !== undefined && expense_type_id !== null && expense_type_id !== "") {
      const parsed = parsePositiveIntId(expense_type_id);
      if (!parsed) {
        return NextResponse.json({ status: "fail", message: "Invalid expense type ID" }, { status: 400 });
      }
      parsedExpTypeId = parsed;
    }

    let parsedStaffId: bigint | null | undefined;
    if (staff_id !== undefined) {
      if (staff_id === null || staff_id === "") {
        parsedStaffId = null;
      } else {
        const parsed = parsePositiveIntId(staff_id);
        if (!parsed) {
          return NextResponse.json({ status: "fail", message: "Invalid staff ID" }, { status: 400 });
        }
        parsedStaffId = parsed;
      }
    }

    let parsedNewAmt: number | undefined;
    if (expense_amount !== undefined) {
      const amt = parseFinitePositive(expense_amount);
      if (amt === null) {
        return NextResponse.json(
          { status: "fail", message: "Expense amount must be a positive number (> 0)" },
          { status: 400 }
        );
      }
      parsedNewAmt = round2(amt);
    }

    let normalizedDate: string | undefined;
    if (date !== undefined) {
      if (!date || isNaN(new Date(date).getTime())) {
        return NextResponse.json({ status: "fail", message: "Invalid expense date" }, { status: 400 });
      }
      normalizedDate = toDhakaDateString(date);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const lockedExpenses = await tx.$queryRaw<
        Array<{
          id: bigint;
          expense_amount: Prisma.Decimal | string | number;
          expense_details: string | null;
        }>
      >`SELECT id, expense_amount, expense_details FROM expenses WHERE id = ${expenseId} FOR UPDATE`;
      const existing = lockedExpenses[0];
      if (!existing) {
        throw new Error("NOT_FOUND");
      }

      const oldAmt = round2(parseFloat(String(existing.expense_amount || 0)) || 0);
      const newAmt = parsedNewAmt !== undefined ? parsedNewAmt : oldAmt;
      const delta = round2(newAmt - oldAmt);

      const updatedExp = await tx.expenses.update({
        where: { id: expenseId },
        data: {
          expense_type_id: parsedExpTypeId,
          staff_id: parsedStaffId,
          expense_amount: parsedNewAmt !== undefined ? newAmt : undefined,
          expense_details: expense_details !== undefined ? String(expense_details).trim() : undefined,
          date: normalizedDate,
        },
      });

      if (Math.abs(delta) > 0.005) {
        const pvNo = extractPvTagNo(existing.expense_details);
        const linkedFinTxs = await tx.financial_transactions.findMany({
          where: {
            reference_type: "EXPENSE",
            OR: [
              { reference_no: `EXP-${expenseId}` },
              { reference_no: null, reference_id: expenseId },
              ...(pvNo ? [{ reference_no: pvNo }] : []),
            ],
          },
          orderBy: { id: "asc" },
        });

        const primaryFinTx = linkedFinTxs[0];
        if (primaryFinTx) {
          await tx.$queryRaw`SELECT id FROM financial_accounts WHERE id = ${primaryFinTx.account_id} FOR UPDATE`;
          const balShift = round2(-delta);

          await tx.financial_accounts.update({
            where: { id: primaryFinTx.account_id },
            data: { balance: { increment: new Prisma.Decimal(balShift.toFixed(2)) } },
          });

          await tx.financial_transactions.update({
            where: { id: primaryFinTx.id },
            data: { amount: new Prisma.Decimal(newAmt.toFixed(2)) },
          });

          await tx.financial_transactions.updateMany({
            where: {
              account_id: primaryFinTx.account_id,
              id: { gte: primaryFinTx.id },
            },
            data: { balance_after: { increment: new Prisma.Decimal(balShift.toFixed(2)) } },
          });
        }

        const batchId = extractBatchTagId(existing.expense_details);
        if (batchId) {
          const lockedBatches = await tx.$queryRaw<
            Array<{ id: bigint; accumulated_other_expenses: Prisma.Decimal | string | number }>
          >`SELECT id, accumulated_other_expenses FROM fish_batches WHERE id = ${batchId} FOR UPDATE`;
          const batch = lockedBatches[0];
          if (batch) {
            const curOtherExp = round2(Number(batch.accumulated_other_expenses || 0));
            const nextOtherExp = round2(Math.max(0, curOtherExp + delta));
            await tx.fish_batches.update({
              where: { id: batchId },
              data: { accumulated_other_expenses: new Prisma.Decimal(nextOtherExp.toFixed(2)) },
            });
          }
        }

        const flockId = extractFlockTagId(existing.expense_details);
        if (flockId) {
          const lockedFlocks = await tx.$queryRaw<
            Array<{ id: bigint; total_expenses: Prisma.Decimal | string | number }>
          >`SELECT id, total_expenses FROM poultry_flocks WHERE id = ${flockId} FOR UPDATE`;
          const flock = lockedFlocks[0];
          if (flock) {
            const curFlockExp = round2(Number(flock.total_expenses || 0));
            const nextFlockExp = round2(Math.max(0, curFlockExp + delta));
            await tx.poultry_flocks.update({
              where: { id: flockId },
              data: { total_expenses: new Prisma.Decimal(nextFlockExp.toFixed(2)) },
            });
          }
        }
      }

      return updatedExp;
    });

    try {
      await recordActivity({
        req,
        userId,
        action: "UPDATE",
        module: "Expenses",
        entityId: String(updated.id),
        description: `Updated expense #${updated.id}: ৳ ${parseFloat(String(updated.expense_amount)).toLocaleString()} (${updated.expense_details || "Expense"})`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "Expense updated successfully",
      data: {
        ...updated,
        id: Number(updated.id),
        expense_type_id: Number(updated.expense_type_id),
        staff_id: updated.staff_id ? Number(updated.staff_id) : null,
        user_id: Number(updated.user_id),
        expense_amount: round2(parseFloat(String(updated.expense_amount)) || 0),
      },
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "";
    if (msg === "NOT_FOUND") {
      return NextResponse.json({ status: "fail", message: "Expense not found" }, { status: 404 });
    }
    return NextResponse.json({ status: "fail", message: msg || "Failed to update expense" }, { status: 500 });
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
    const expenseId = parsePositiveIntId(id);
    if (!expenseId) {
      return NextResponse.json({ status: "fail", message: "Invalid expense ID" }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      const lockedExpenses = await tx.$queryRaw<
        Array<{
          id: bigint;
          expense_amount: Prisma.Decimal | string | number;
          expense_details: string | null;
        }>
      >`SELECT id, expense_amount, expense_details FROM expenses WHERE id = ${expenseId} FOR UPDATE`;
      const exp = lockedExpenses[0];
      if (!exp) {
        throw new Error("NOT_FOUND");
      }

      const expAmt = round2(parseFloat(String(exp.expense_amount || 0)) || 0);
      const pvNo = extractPvTagNo(exp.expense_details);

      // 1. Revert linked financial transaction(s), account balance, and subsequent balance_after snapshots
      await reverseAndDeleteFinancialTransactions(tx, {
        reference_type: "EXPENSE",
        OR: [
          { reference_no: `EXP-${expenseId}` },
          { reference_no: null, reference_id: expenseId },
          ...(pvNo ? [{ reference_no: pvNo }] : []),
        ],
      });

      // 2. If linked to a fish batch via [BATCH:<id>] or poultry flock via [FLOCK:<id>], decrement expenses safely
      const batchId = extractBatchTagId(exp.expense_details);
      if (batchId && expAmt > 0) {
        const lockedBatches = await tx.$queryRaw<
          Array<{ id: bigint; accumulated_other_expenses: Prisma.Decimal | string | number }>
        >`SELECT id, accumulated_other_expenses FROM fish_batches WHERE id = ${batchId} FOR UPDATE`;
        const batch = lockedBatches[0];
        if (batch) {
          const curOtherExp = round2(Number(batch.accumulated_other_expenses || 0));
          const nextOtherExp = round2(Math.max(0, curOtherExp - expAmt));
          await tx.fish_batches.update({
            where: { id: batchId },
            data: { accumulated_other_expenses: new Prisma.Decimal(nextOtherExp.toFixed(2)) },
          });
        }
      }

      const flockId = extractFlockTagId(exp.expense_details);
      if (flockId && expAmt > 0) {
        const lockedFlocks = await tx.$queryRaw<
          Array<{ id: bigint; total_expenses: Prisma.Decimal | string | number }>
        >`SELECT id, total_expenses FROM poultry_flocks WHERE id = ${flockId} FOR UPDATE`;
        const flock = lockedFlocks[0];
        if (flock) {
          const curFlockExp = round2(Number(flock.total_expenses || 0));
          const nextFlockExp = round2(Math.max(0, curFlockExp - expAmt));
          await tx.poultry_flocks.update({
            where: { id: flockId },
            data: { total_expenses: new Prisma.Decimal(nextFlockExp.toFixed(2)) },
          });
        }
      }

      await tx.expenses.delete({ where: { id: expenseId } });
    });

    try {
      await recordActivity({
        req,
        userId,
        action: "DELETE",
        module: "Expenses",
        entityId: String(expenseId),
        description: `Deleted expense record #${expenseId}`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "Expense deleted successfully",
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "";
    if (msg === "NOT_FOUND") {
      return NextResponse.json({ status: "fail", message: "Expense not found" }, { status: 404 });
    }
    return NextResponse.json({ status: "fail", message: msg || "Failed to delete expense" }, { status: 500 });
  }
}
