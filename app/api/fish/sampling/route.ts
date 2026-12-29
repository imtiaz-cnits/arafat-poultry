import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { recordGrowthSample } from "@/lib/fish-service";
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
    const { batch_id, sample_count, sample_weight_kg, date, note } = body;

    const batchId = parsePositiveIntId(batch_id);
    const sampleCountNum = parseFinitePositive(sample_count);
    const sampleWeightKgNum = parseFinitePositive(sample_weight_kg);

    if (
      !batchId ||
      sampleCountNum === null ||
      !Number.isInteger(sampleCountNum) ||
      sampleCountNum <= 0 ||
      sampleWeightKgNum === null
    ) {
      return NextResponse.json(
        {
          status: "fail",
          message: "ব্যাচ, পূর্ণ সংখ্যার স্যাম্পল এবং মোট ওজন (কেজি) প্রদান করা আবশ্যক",
        },
        { status: 400 }
      );
    }
    if (date && isNaN(new Date(date).getTime())) {
      return NextResponse.json({ status: "fail", message: "সঠিক তারিখ দিন" }, { status: 400 });
    }

    const result = await recordGrowthSample({
      batchId,
      sampleCount: sampleCountNum,
      sampleWeightKg: sampleWeightKgNum,
      date: date ? new Date(date) : new Date(),
      note,
      userId: authResult.user.id,
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "UPDATE",
        module: "Fish Farming",
        description: `Recorded fish growth sampling: ${sampleWeightKgNum} kg across ${sampleCountNum} fish in Batch #${batchId} (Avg: ${result.avgWeightG}g)`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      data: result,
      message: "মাছের বৃদ্ধি ও গড় ওজনের নমুনা সফলভাবে সংরক্ষিত হয়েছে",
    });
  } catch (error: unknown) {
    const err = error as Error & { statusCode?: number };
    console.error("Fish Sampling POST Error:", error);
    return NextResponse.json(
      { status: "fail", message: err?.message || "Failed to record growth sample" },
      { status: err?.statusCode || 500 }
    );
  }
}
