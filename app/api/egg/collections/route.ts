import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import {
  recordEggCollection,
  getEggPerformanceAndProfitability,
  reverseEggCollection,
} from "@/lib/egg-service";
import { recordActivity } from "@/lib/audit-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const report = await getEggPerformanceAndProfitability();
    return NextResponse.json({
      status: "success",
      data: report,
    });
  } catch (error: any) {
    console.error("Egg Collections GET Error:", error);
    return NextResponse.json(
      { status: "fail", message: error?.message || "Failed to load egg records" },
      { status: 500 }
    );
  }
}

function normalizeIncomingGrades(body: any) {
  const rawGrades = Array.isArray(body?.grades) ? body.grades : [];
  const normalized = rawGrades
    .map((g: any) => ({
      productId: g?.product_id ? Number(g.product_id) : null,
      gradeName: String(g?.grade_name || "Grade A (Large)").trim(),
      quantityPieces: Math.max(0, Math.floor(Number(g?.quantity_pieces || 0))),
      trayCapacity: Number(g?.tray_capacity || 30),
    }))
    .filter((g: any) => g.quantityPieces > 0);

  if (normalized.length > 0) {
    return normalized;
  }

  // Fallback shorthand: support large_count / small_count directly from collection form
  const largeCount = Math.max(0, Math.floor(Number(body?.large_count || 0)));
  const smallCount = Math.max(0, Math.floor(Number(body?.small_count || 0)));
  const shorthand: Array<{
    productId: number | null;
    gradeName: string;
    quantityPieces: number;
    trayCapacity: number;
  }> = [];

  if (largeCount > 0) {
    shorthand.push({
      productId: null,
      gradeName: "Grade A (Large)",
      quantityPieces: largeCount,
      trayCapacity: 30,
    });
  }
  if (smallCount > 0) {
    shorthand.push({
      productId: null,
      gradeName: "Grade B (Medium)",
      quantityPieces: smallCount,
      trayCapacity: 30,
    });
  }
  return shorthand;
}

export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const body = await req.json();
    const {
      flock_id,
      total_collected,
      rejected_breakage,
      allocated_expenses,
      date,
      note,
    } = body;

    const totalNum = Math.floor(Number(total_collected || 0));
    const rejectedNum = Math.floor(Number(rejected_breakage || 0));
    const acceptedNum = Math.max(0, totalNum - rejectedNum);

    if (!flock_id || !total_collected || totalNum <= 0) {
      return NextResponse.json(
        { status: "fail", message: "ফ্লক এবং সংগৃহীত ডিমের সংখ্যা আবশ্যক" },
        { status: 400 }
      );
    }

    const resolvedGrades = normalizeIncomingGrades(body);

    if (acceptedNum > 0 && resolvedGrades.length === 0) {
      return NextResponse.json(
        { status: "fail", message: "ন্যূনতম একটি গ্রেডের জন্য ডিম বণ্টন করুন" },
        { status: 400 }
      );
    }

    const result = await recordEggCollection({
      flockId: flock_id,
      totalCollected: totalNum,
      rejectedBreakage: rejectedNum,
      allocatedExpenses: Number(allocated_expenses || 0),
      grades: resolvedGrades,
      date: date ? new Date(date) : new Date(),
      note,
      userId: authResult.user.id,
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "CREATE",
        module: "Poultry & Egg",
        description: `Recorded daily egg collection: ${total_collected} eggs (Breakage: ${rejected_breakage || 0}) for Flock #${flock_id}`,
      });
    } catch { }

    return NextResponse.json({
      status: "success",
      message: "দৈনিক ডিম সংগ্রহ ও গ্রেডিং সফলভাবে সংরক্ষিত হয়েছে",
      data: result,
    });
  } catch (error: any) {
    console.error("Egg Collection POST Error:", error);
    return NextResponse.json(
      { status: "fail", message: error?.message || "Failed to record egg collection" },
      { status: 400 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const body = await req.json();
    const {
      id,
      flock_id,
      total_collected,
      rejected_breakage,
      allocated_expenses,
      date,
      note,
    } = body;

    const totalNum = Math.floor(Number(total_collected || 0));
    const rejectedNum = Math.floor(Number(rejected_breakage || 0));
    const acceptedNum = Math.max(0, totalNum - rejectedNum);

    if (!id) {
      return NextResponse.json(
        { status: "fail", message: "Collection ID is required for editing" },
        { status: 400 }
      );
    }

    if (!flock_id || !total_collected || totalNum <= 0) {
      return NextResponse.json(
        { status: "fail", message: "ফ্লক এবং সংগৃহীত ডিমের সংখ্যা আবশ্যক" },
        { status: 400 }
      );
    }

    const resolvedGrades = normalizeIncomingGrades(body);

    if (acceptedNum > 0 && resolvedGrades.length === 0) {
      return NextResponse.json(
        { status: "fail", message: "ন্যূনতম একটি গ্রেডের জন্য ডিম বণ্টন করুন" },
        { status: 400 }
      );
    }

    // 1. Reverse previous collection stock and allocation
    await reverseEggCollection(BigInt(id), authResult.user.id, "Egg collection voucher update");

    // 2. Re-record updated egg collection
    const result = await recordEggCollection({
      flockId: flock_id,
      totalCollected: totalNum,
      rejectedBreakage: rejectedNum,
      allocatedExpenses: Number(allocated_expenses || 0),
      grades: resolvedGrades,
      date: date ? new Date(date) : new Date(),
      note: note ? `${note} (সম্পাদিত)` : "সম্পাদিত ডিম সংগ্রহ",
      userId: authResult.user.id,
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "UPDATE",
        module: "Poultry & Egg",
        description: `Updated egg collection voucher #${id}: ${total_collected} eggs for Flock #${flock_id}`,
      });
    } catch { }

    return NextResponse.json({
      status: "success",
      message: "ডিম সংগ্রহের তথ্য সফলভাবে আপডেট করা হয়েছে",
      data: result,
    });
  } catch (error: any) {
    console.error("Egg Collection PUT Error:", error);
    return NextResponse.json(
      { status: "fail", message: error?.message || "Failed to update egg collection" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json(
        { status: "fail", message: "Collection ID is required" },
        { status: 400 }
      );
    }

    const result = await reverseEggCollection(BigInt(id), authResult.user.id, "User requested collection voucher cancellation");

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "CANCEL",
        module: "Poultry & Egg",
        description: `Cancelled egg collection voucher #${id} and reversed graded egg inventory`,
      });
    } catch { }

    return NextResponse.json({
      status: "success",
      message: result.message || "ডিম সংগ্রহ রেকর্ড সফলভাবে বাতিল ও স্টক রিভার্স করা হয়েছে",
      data: result,
    });
  } catch (error: any) {
    console.error("Egg Collection DELETE Error:", error);
    return NextResponse.json(
      { status: "fail", message: error?.message || "Failed to reverse egg collection" },
      { status: 500 }
    );
  }
}

