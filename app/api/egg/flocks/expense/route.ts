import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { recordFlockExpense } from "@/lib/poultry-service";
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
    const { flock_id, amount, expense_type, expense_details, date, payment_method } = body;

    const flockId = parsePositiveIntId(flock_id);
    const amtNum = parseFinitePositive(amount);
    if (!flockId || amtNum === null) {
      return NextResponse.json(
        { status: "fail", message: "সঠিক ফ্লক আইডি এবং ০-এর বেশি খরচের পরিমাণ প্রদান আবশ্যক" },
        { status: 400 }
      );
    }
    if (date && isNaN(new Date(date).getTime())) {
      return NextResponse.json({ status: "fail", message: "সঠিক তারিখ প্রদান করুন" }, { status: 400 });
    }

    const result = await recordFlockExpense({
      flockId,
      amount: amtNum,
      expenseType: expense_type || "Medicine/Vaccine",
      expenseDetails: expense_details,
      date: date ? new Date(date) : new Date(),
      paymentMethod: payment_method || "Cash",
      userId: authResult.user.id,
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "CREATE",
        module: "Poultry & Sheds",
        description: `Recorded flock expense of ৳ ${amtNum.toLocaleString()} (${expense_type || "Expense"}) for Flock #${flockId}`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      data: result,
      message: "ফ্লকের খরচ সফলভাবে যুক্ত ও মোট উৎপাদন ব্যয়ে অন্তর্ভুক্ত হয়েছে",
    });
  } catch (error: unknown) {
    const err = error as Error & { statusCode?: number };
    console.error("Flock Expense POST Error:", error);
    return NextResponse.json(
      { status: "fail", message: err?.message || "Failed to record flock expense" },
      { status: err?.statusCode || 500 }
    );
  }
}

