import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import {
  getCashbookPeriodData,
  getDhakaTodayString,
  round2,
} from "@/lib/financial-service";

export const dynamic = "force-dynamic";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "reports_income_expense" });
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const { searchParams } = new URL(req.url);
    const todayStr = getDhakaTodayString();
    const rawStart = searchParams.get("start_date");
    const rawEnd = searchParams.get("end_date");
    const startDateStr = rawStart && DATE_RE.test(rawStart) ? rawStart : todayStr;
    const endDateStr = rawEnd && DATE_RE.test(rawEnd) ? rawEnd : startDateStr;

    const cashbook = await getCashbookPeriodData(startDateStr, endDateStr);

    return NextResponse.json({
      status: "success",
      date_range: {
        start: startDateStr,
        end: endDateStr,
      },
      summary: {
        opening_balance: cashbook.openingBalance,
        sales_collection: cashbook.salesCollection,
        due_collection: round2(cashbook.dueCollection + cashbook.otherInflows),
        total_inflow: cashbook.totalInflow,
        supplier_payments: cashbook.supplierPayments,
        total_expenses: round2(cashbook.totalExpenses + cashbook.otherOutflows),
        total_outflow: cashbook.totalOutflow,
        net_cash_flow: cashbook.netCashFlow,
        closing_balance: cashbook.closingBalance,
      },
      supplier_payments_breakdown: cashbook.supplierPaymentsBreakdown,
      expenses_breakdown: cashbook.expensesBreakdown,
    });
  } catch (error: unknown) {
    console.error("Income & Expense API Error:", error);
    return NextResponse.json(
      {
        status: "fail",
        message: error instanceof Error ? error.message : "Failed to generate statement",
      },
      { status: 500 }
    );
  }
}
