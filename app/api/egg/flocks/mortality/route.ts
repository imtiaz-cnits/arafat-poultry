import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { recordFlockMortality } from "@/lib/poultry-service";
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
    const { flock_id, mortality_count, reason, date } = body;

    const flockId = parsePositiveIntId(flock_id);
    const deadNum = parseFinitePositive(mortality_count);
    if (!flockId || deadNum === null || !Number.isInteger(deadNum) || deadNum <= 0) {
      return NextResponse.json(
        { status: "fail", message: "ফ্লক এবং সঠিক পূর্ণ সংখ্যার মৃত মুরগি প্রদান করা আবশ্যক" },
        { status: 400 }
      );
    }
    if (date && isNaN(new Date(date).getTime())) {
      return NextResponse.json({ status: "fail", message: "সঠিক তারিখ প্রদান করুন" }, { status: 400 });
    }

    const result = await recordFlockMortality({
      flockId,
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
        module: "Poultry & Sheds",
        description: `Recorded mortality of ${deadNum} birds in Flock #${flockId} (Reason: ${reason || "N/A"})`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      data: result,
      message: "মুরগির মৃত্যুর হিসাব সফলভাবে সংরক্ষিত ও লাইভ স্টক আপডেট হয়েছে",
    });
  } catch (error: unknown) {
    const err = error as Error & { statusCode?: number };
    console.error("Flock Mortality POST Error:", error);
    return NextResponse.json(
      { status: "fail", message: err?.message || "Failed to record flock mortality" },
      { status: err?.statusCode || 500 }
    );
  }
}

