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
    const authResult = await requireAuth(req, { requiredPermission: "reports_ledger" });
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

    let runningBalance = cashbook.openingBalance;
    let totalInflow = 0;
    let totalOutflow = 0;

    const ledgerData = cashbook.transactions.map((tx) => {
      totalInflow = round2(totalInflow + tx.inflow);
      totalOutflow = round2(totalOutflow + tx.outflow);
      runningBalance = round2(runningBalance + tx.inflow - tx.outflow);

      return {
        ...tx,
        running_balance: runningBalance,
      };
    });

    return NextResponse.json({
      status: "success",
      summary: {
        opening_balance: cashbook.openingBalance,
        total_inflow: totalInflow,
        total_outflow: totalOutflow,
        net_balance: runningBalance,
        total_count: ledgerData.length,
        start_date: startDateStr,
        end_date: endDateStr,
      },
      data: ledgerData,
    });
  } catch (error: unknown) {
    console.error("Daily Ledger API Error:", error);
    return NextResponse.json(
      {
        status: "fail",
        message: error instanceof Error ? error.message : "Failed to generate daily ledger",
      },
      { status: 500 }
    );
  }
}
