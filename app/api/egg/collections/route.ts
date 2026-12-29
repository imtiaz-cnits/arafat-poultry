import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import {
  getEggPerformanceAndProfitability,
  addUnifiedEggCollection,
  adjustUnifiedEggStock,
  reverseEggCollection,
} from "@/lib/egg-service";
import { getConfiguredEggTrayCapacity } from "@/lib/unit-service";
import {
  parseFiniteNonNegative,
  parseFinitePositive,
  parsePositiveIntId,
} from "@/lib/financial-service";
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
  } catch (error: unknown) {
    console.error("Egg Collections GET Error:", error);
    return NextResponse.json(
      { status: "fail", message: error instanceof Error ? error.message : "Failed to load egg records" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const body = await req.json();
    const {
      total_collected,
      quantity_pieces,
      unit = "piece",
      tray_capacity,
      date,
      note,
      flock_id,
    } = body;

    const rawQty = parseFinitePositive(quantity_pieces ?? total_collected);
    if (rawQty === null) {
      return NextResponse.json(
        { status: "fail", message: "সংগৃহীত ডিমের সঠিক পরিমাণ দিন" },
        { status: 400 }
      );
    }

    const trayCap =
      tray_capacity !== undefined && tray_capacity !== null && tray_capacity !== ""
        ? parseFinitePositive(tray_capacity)
        : await getConfiguredEggTrayCapacity();
    if (trayCap === null) {
      return NextResponse.json(
        { status: "fail", message: "সঠিক ট্রে ক্যাপাসিটি দিন" },
        { status: 400 }
      );
    }

    let parsedFlockId: bigint | null = null;
    if (flock_id !== undefined && flock_id !== null && flock_id !== "") {
      parsedFlockId = parsePositiveIntId(flock_id);
      if (!parsedFlockId) {
        return NextResponse.json(
          { status: "fail", message: "সঠিক ফ্লক আইডি দিন" },
          { status: 400 }
        );
      }
    }

    if (date && isNaN(new Date(date).getTime())) {
      return NextResponse.json(
        { status: "fail", message: "সঠিক তারিখ প্রদান করুন" },
        { status: 400 }
      );
    }

    const unitLower = String(unit || "piece").trim().toLowerCase();
    let totalPieces = Math.floor(rawQty);
    if (unitLower === "hali" || unitLower === "হালি") {
      totalPieces = Math.round(rawQty * 4);
    } else if (unitLower === "tray" || unitLower === "khacha" || unitLower === "খাঁচা") {
      totalPieces = Math.round(rawQty * trayCap);
    } else if (unitLower === "dozen" || unitLower === "ডজন") {
      totalPieces = Math.round(rawQty * 12);
    }

    if (!Number.isFinite(totalPieces) || totalPieces <= 0) {
      return NextResponse.json(
        { status: "fail", message: "সংগৃহীত ডিমের সঠিক পরিমাণ দিন" },
        { status: 400 }
      );
    }

    const result = await addUnifiedEggCollection({
      quantityPieces: totalPieces,
      trayCapacity: trayCap,
      flockId: parsedFlockId,
      date: date ? new Date(date) : new Date(),
      note: note || null,
      userId: authResult.user.id,
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "CREATE",
        module: "Poultry & Egg",
        description: `Collected ${totalPieces} eggs into unified egg stock (New Total: ${result.totalPieces} pcs)`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: `${totalPieces.toLocaleString("en-US")} টি ডিম মোট স্টকে সফলভাবে যোগ হয়েছে! (মোট মজুত: ${result.totalPieces.toLocaleString("en-US")} পিস)`,
      data: result,
    });
  } catch (error: unknown) {
    const err = error as Error & { statusCode?: number };
    console.error("Egg Collection POST Error:", error);
    return NextResponse.json(
      { status: "fail", message: err?.message || "ডিম সংগ্রহ সংরক্ষণ করা যায়নি" },
      { status: err?.statusCode || 400 }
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
    const { total_pieces, sell_price, note } = body;

    const hasPieces =
      total_pieces !== undefined && total_pieces !== null && total_pieces !== "";
    const hasSellPrice =
      sell_price !== undefined && sell_price !== null && sell_price !== "";

    if (!hasPieces && !hasSellPrice) {
      return NextResponse.json(
        { status: "fail", message: "সমন্বয়ের জন্য পরিমাণ অথবা বিক্রয় মূল্য প্রদান করুন" },
        { status: 400 }
      );
    }

    let piecesNum: number | undefined;
    if (hasPieces) {
      const parsedPieces = parseFiniteNonNegative(total_pieces);
      if (parsedPieces === null) {
        return NextResponse.json(
          { status: "fail", message: "ডিমের সঠিক পরিমাণ দিন (০ বা তার বেশি)" },
          { status: 400 }
        );
      }
      piecesNum = Math.floor(parsedPieces);
    }

    let priceNum: number | undefined;
    if (hasSellPrice) {
      const parsedPrice = parseFiniteNonNegative(sell_price);
      if (parsedPrice === null) {
        return NextResponse.json(
          { status: "fail", message: "সঠিক বিক্রয় মূল্য দিন (০ বা তার বেশি)" },
          { status: 400 }
        );
      }
      priceNum = parsedPrice;
    }

    const result = await adjustUnifiedEggStock({
      totalPieces: piecesNum,
      sellPrice: priceNum,
      note: note || null,
      userId: authResult.user.id,
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "UPDATE",
        module: "Poultry & Egg",
        description: `Adjusted unified egg stock (pieces: ${result.totalPieces} pcs${priceNum !== undefined ? `, Sell price: ৳${priceNum}` : ""})`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "ডিমের স্টক সফলভাবে সমন্বয় করা হয়েছে!",
      data: result,
    });
  } catch (error: unknown) {
    const err = error as Error & { statusCode?: number };
    console.error("Egg Collection PUT Error:", error);
    return NextResponse.json(
      { status: "fail", message: err?.message || "ডিমের স্টক সমন্বয় করা যায়নি" },
      { status: err?.statusCode || 400 }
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
    const collectionId = parsePositiveIntId(id);
    if (!collectionId) {
      return NextResponse.json(
        { status: "fail", message: "Valid Collection ID is required" },
        { status: 400 }
      );
    }

    const result = await reverseEggCollection(
      collectionId,
      authResult.user.id,
      "User requested collection voucher cancellation"
    );

    return NextResponse.json({
      status: "success",
      message: result.message || "ডিম সংগ্রহ রেকর্ড বাতিল করা হয়েছে",
      data: result,
    });
  } catch (error: unknown) {
    const err = error as Error & { statusCode?: number };
    console.error("Egg Collection DELETE Error:", error);
    return NextResponse.json(
      { status: "fail", message: err?.message || "Failed to reverse egg collection" },
      { status: err?.statusCode || 500 }
    );
  }
}
