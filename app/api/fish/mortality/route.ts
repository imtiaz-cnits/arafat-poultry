import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { recordMortality } from "@/lib/fish-service";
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
    const { batch_id, mortality_count, reason, date } = body;

    const batchId = parsePositiveIntId(batch_id);
    const deadNum = parseFinitePositive(mortality_count);
    if (!batchId || deadNum === null || !Number.isInteger(deadNum) || deadNum <= 0) {
      return NextResponse.json(
        { status: "fail", message: "ব্যাচ এবং সঠিক পূর্ণ সংখ্যার মৃত মাছ প্রদান করা আবশ্যক" },
        { status: 400 }
      );
    }
    if (date && isNaN(new Date(date).getTime())) {
      return NextResponse.json({ status: "fail", message: "সঠিক তারিখ দিন" }, { status: 400 });
    }

    const result = await recordMortality({
      batchId,
      mortalityCount: deadNum,
      reason,
      date: date ? new Date(date) : new Date(),
      userId: authResult.user.id,
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "ADJUST",
        module: "Fish Farming",
        description: `Recorded fish mortality of ${deadNum} fish in Batch #${batchId} (Reason: ${reason || "N/A"})`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      data: result,
      message: "মাছের মৃত্যুর হিসাব সফলভাবে সংরক্ষিত হয়েছে",
    });
  } catch (error: unknown) {
    const err = error as Error & { statusCode?: number };
    console.error("Fish Mortality POST Error:", error);
    return NextResponse.json(
      { status: "fail", message: err?.message || "Failed to record mortality" },
      { status: err?.statusCode || 500 }
    );
  }
}
