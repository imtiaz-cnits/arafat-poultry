import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import {
  listPoultryFlocksWithMetrics,
  createPoultryFlock,
  recordFlockPurchase,
} from "@/lib/poultry-service";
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

    const flocks = await listPoultryFlocksWithMetrics();

    return NextResponse.json({
      status: "success",
      data: flocks,
    });
  } catch (error: unknown) {
    console.error("Flocks GET Error:", error);
    return NextResponse.json(
      { status: "fail", message: error instanceof Error ? error.message : "Failed to load flocks" },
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
      shed_name,
      breed,
      initial_chicks_count,
      housing_date,
      supplier_id,
      unit_price,
      paid_amount,
      payment_method,
      note,
    } = body;

    if (!shed_name || !String(shed_name).trim() || !breed || !String(breed).trim()) {
      return NextResponse.json(
        { status: "fail", message: "শেডের নাম এবং জাত (Breed) প্রদান আবশ্যক" },
        { status: 400 }
      );
    }

    const birdsCount = parseFiniteNonNegative(initial_chicks_count, 0);
    if (birdsCount === null || !Number.isInteger(birdsCount)) {
      return NextResponse.json(
        { status: "fail", message: "মুরগির সংখ্যা অবশ্যই ০ বা তার বেশি পূর্ণ সংখ্যা হতে হবে" },
        { status: 400 }
      );
    }
    if (housing_date && isNaN(new Date(housing_date).getTime())) {
      return NextResponse.json({ status: "fail", message: "সঠিক তারিখ প্রদান করুন" }, { status: 400 });
    }

    // If supplier_id is provided, execute full Flock Purchase flow
    if (supplier_id !== undefined && supplier_id !== null && supplier_id !== "") {
      const suppId = parsePositiveIntId(supplier_id);
      if (!suppId) {
        return NextResponse.json({ status: "fail", message: "সঠিক সরবরাহকারী আইডি প্রদান করুন" }, { status: 400 });
      }
      const unitPriceNum = parseFinitePositive(unit_price);
      const paidNum = parseFiniteNonNegative(paid_amount, 0);
      if (birdsCount <= 0 || unitPriceNum === null || paidNum === null) {
        return NextResponse.json(
          { status: "fail", message: "সঠিক মুরগির সংখ্যা, ক্রয়মূল্য এবং পরিশোধিত পরিমাণ দিন" },
          { status: 400 }
        );
      }

      const result = await recordFlockPurchase({
        supplierId: suppId,
        shedName: String(shed_name).trim(),
        breed: String(breed).trim(),
        birdCount: birdsCount,
        unitPrice: unitPriceNum,
        paidAmount: paidNum,
        paymentMethod: payment_method || "Cash",
        housingDate: housing_date ? new Date(housing_date) : new Date(),
        note,
        userId: authResult.user.id,
      });

      try {
        await recordActivity({
          req,
          userId: authResult.user.id,
          action: "CREATE",
          module: "Poultry & Sheds",
          description: `Created & purchased poultry flock for shed "${shed_name}" (${breed}, ${birdsCount} birds, Unit Price: ৳ ${unitPriceNum})`,
        });
      } catch {}

      return NextResponse.json({
        status: "success",
        message: "নতুন মুরগির ক্রয় ও শেড স্টক সফলভাবে সংরক্ষিত হয়েছে",
        data: result,
      });
    }

    // Otherwise, direct flock creation
    const result = await createPoultryFlock({
      shedName: String(shed_name).trim(),
      breed: String(breed).trim(),
      initialChicksCount: birdsCount,
      housingDate: housing_date ? new Date(housing_date) : new Date(),
      note,
      userId: authResult.user.id,
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "CREATE",
        module: "Poultry & Sheds",
        description: `Created poultry shed flock "${shed_name}" (${breed}, ${birdsCount} birds)`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "নতুন ফ্লক সফলভাবে তৈরি হয়েছে",
      data: result,
    });
  } catch (error: unknown) {
    const err = error as Error & { statusCode?: number };
    console.error("Flocks POST Error:", error);
    return NextResponse.json(
      { status: "fail", message: err?.message || "Failed to create flock" },
      { status: err?.statusCode || 500 }
    );
  }
}
