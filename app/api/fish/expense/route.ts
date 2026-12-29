import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { recordBatchExpense } from "@/lib/fish-service";
import { parseFinitePositive, parsePositiveIntId } from "@/lib/financial-service";
import { recordActivity } from "@/lib/audit-service";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const body = await req.json();
    const { batch_id, amount, expense_category, payment_method, date, note } = body;

    const batchId = parsePositiveIntId(batch_id);
    const amtNum = parseFinitePositive(amount);
    if (!batchId || amtNum === null || !expense_category || !String(expense_category).trim()) {
      return NextResponse.json(
        {
          status: "fail",
          message: "ব্যাচ, খরচের খাত এবং সঠিক টাকার পরিমাণ প্রদান করা আবশ্যক",
        },
        { status: 400 }
      );
    }
    if (date && isNaN(new Date(date).getTime())) {
      return NextResponse.json({ status: "fail", message: "সঠিক তারিখ দিন" }, { status: 400 });
    }

    const result = await recordBatchExpense({
      batchId,
      amount: amtNum,
      expenseCategory: String(expense_category).trim(),
      paymentMethod: payment_method || "Cash",
      date: date ? new Date(date) : new Date(),
      note,
      userId: authResult.user.id,
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "CREATE",
        module: "Fish Farming",
        description: `Recorded pond/fish expense of ৳ ${amtNum.toLocaleString()} (${expense_category}) for Batch #${batchId}`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      data: {
        ...result,
        batchId: Number(result.batchId),
      },
      message: "ব্যাচের অন্যান্য খরচ সফলভাবে যুক্ত হয়েছে",
    });
  } catch (error: unknown) {
    const err = error as Error & { statusCode?: number };
    console.error("Fish Expense POST Error:", error);
    return NextResponse.json(
      { status: "fail", message: err?.message || "Failed to record batch expense" },
      { status: err?.statusCode || 500 }
    );
  }
}
