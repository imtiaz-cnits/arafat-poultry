import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { regradeEggs } from "@/lib/egg-service";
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
    const { source_product_id, destination_product_id, quantity_pieces, date, note } = body;

    const sourceId = parsePositiveIntId(source_product_id);
    const destId = parsePositiveIntId(destination_product_id);
    if (!sourceId || !destId) {
      return NextResponse.json(
        { status: "fail", message: "উৎস এবং গন্তব্য গ্রেড নির্বাচন আবশ্যক" },
        { status: 400 }
      );
    }

    const parsedQty = parseFinitePositive(quantity_pieces);
    if (parsedQty === null || !Number.isInteger(parsedQty) || parsedQty <= 0) {
      return NextResponse.json(
        { status: "fail", message: "স্থানান্তরযোগ্য ডিমের সংখ্যা ০-এর বেশি পূর্ণ সংখ্যা হতে হবে" },
        { status: 400 }
      );
    }

    if (date && isNaN(new Date(date).getTime())) {
      return NextResponse.json(
        { status: "fail", message: "সঠিক তারিখ প্রদান করুন" },
        { status: 400 }
      );
    }

    const result = await regradeEggs({
      sourceProductId: sourceId,
      destinationProductId: destId,
      quantityPieces: parsedQty,
      date: date ? new Date(date) : new Date(),
      note,
      userId: authResult.user.id,
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "ADJUST",
        module: "Poultry & Egg",
        description: `Regraded ${parsedQty} eggs from product #${sourceId} to #${destId}`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: `${parsedQty}টি ডিম সফলভাবে রিগ্রেড করা হয়েছে`,
      data: result,
    });
  } catch (error: unknown) {
    const err = error as Error & { statusCode?: number };
    console.error("Regrade POST Error:", error);
    return NextResponse.json(
      { status: "fail", message: err?.message || "Failed to regrade eggs" },
      { status: err?.statusCode || 400 }
    );
  }
}
