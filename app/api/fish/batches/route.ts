import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import {
  createFishBatch,
  parseFishBatchNoteMetadata,
  computeThreeStageFishMetrics,
} from "@/lib/fish-service";
import { calculateAgeInMonthsAndDays } from "@/lib/unit-service";
import { recordActivity } from "@/lib/audit-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const batches = await prisma.fish_batches.findMany({
      orderBy: { id: "desc" },
      include: {
        fish_ponds: true,
        fish_species: true,
        products: true,
      },
    });

    return NextResponse.json({
      status: "success",
      data: batches.map((b) => ({
        id: Number(b.id),
        batch_no: b.batch_no,
        pond_id: Number(b.pond_id),
        pond_name: b.fish_ponds.pond_name,
        species_id: Number(b.species_id),
        species_name: b.fish_species.species_name,
        product_id: b.product_id ? Number(b.product_id) : null,
        product_name: b.products?.product_name || null,
        stocking_date: b.stocking_date.toISOString().split("T")[0],
        fingerling_count: b.fingerling_count,
        fingerling_unit_cost: Number(b.fingerling_unit_cost),
        fingerling_total_cost: Number(b.fingerling_total_cost),
        current_fish_count: b.current_fish_count,
        total_mortality_count: b.total_mortality_count,
        latest_avg_weight_g: Number(b.latest_avg_weight_g),
        estimated_biomass_kg: Number(b.estimated_biomass_kg),
        accumulated_feed_cost: Number(b.accumulated_feed_cost),
        accumulated_other_expenses: Number(b.accumulated_other_expenses),
        total_production_cost:
          Number(b.fingerling_total_cost) +
          Number(b.accumulated_feed_cost) +
          Number(b.accumulated_other_expenses),
        total_harvested_count: b.total_harvested_count,
        total_harvested_kg: Number(b.total_harvested_kg),
        total_harvested_cost: Number(b.total_harvested_cost),
        status: b.status,
        note: b.note,
      })),
    });
  } catch (error: any) {
    console.error("Fish Batches GET Error:", error);
    return NextResponse.json(
      { status: "fail", message: error?.message || "Failed to load fish batches" },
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
      pond_id,
      species_id,
      product_id,
      supplier_id,
      fingerling_count,
      fingerling_unit_cost,
      paid_amount,
      payment_method,
      stocking_date,
      note,
    } = body;

    if (!pond_id || !species_id || !fingerling_count || Number(fingerling_count) <= 0) {
      return NextResponse.json(
        {
          status: "fail",
          message: "পুকুর, প্রজাতি এবং সঠিক পোনার সংখ্যা প্রদান করা আবশ্যক",
        },
        { status: 400 }
      );
    }

    const result = await createFishBatch({
      pondId: pond_id,
      speciesId: species_id,
      productId: product_id || null,
      supplierId: supplier_id || null,
      fingerlingCount: Number(fingerling_count),
      fingerlingUnitCost: Number(fingerling_unit_cost || 0),
      paidAmount: paid_amount ? Number(paid_amount) : 0,
      paymentMethod: payment_method || "Cash",
      stockingDate: stocking_date ? new Date(stocking_date) : new Date(),
      note,
      userId: authResult.user.id,
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "CREATE",
        module: "Fish Farming",
        entityId: String(result.batchId),
        description: `Created fish batch (${result.batchNo}): ${fingerling_count} fingerlings in Pond #${pond_id} (Unit Cost: ৳ ${fingerling_unit_cost || 0})`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      data: {
        ...result,
        batchId: Number(result.batchId),
      },
      message: "মাছের নতুন ব্যাচ সফলভাবে যুক্ত করা হয়েছে",
    });
  } catch (error: any) {
    console.error("Fish Batches POST Error:", error);
    return NextResponse.json(
      { status: "fail", message: error?.message || "Failed to create fish batch" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) return authResult.errorResponse;

    const body = await req.json();
    const {
      id,
      pond_id,
      species_id,
      current_fish_count,
      fingerling_count,
      fingerling_unit_cost,
      stocking_date,
      avg_weight_g,
      init_weight_g,
      harvested_kg,
      status,
      note,
    } = body;
    if (!id) {
      return NextResponse.json({ status: "fail", message: "ব্যাচ আইডি আবশ্যক" }, { status: 400 });
    }

    const batchId = BigInt(id);
    const existing = await prisma.fish_batches.findUnique({
      where: { id: batchId },
    });
    if (!existing) {
      return NextResponse.json({ status: "fail", message: "ব্যাচ পাওয়া যায়নি" }, { status: 404 });
    }

    const nextStockingDate = stocking_date ? new Date(stocking_date) : existing.stocking_date;
    const nextFingerlings =
      fingerling_count !== undefined ? Math.max(0, Number(fingerling_count)) : existing.fingerling_count;
    let nextCurrentFish = existing.current_fish_count;
    if (current_fish_count !== undefined) {
      nextCurrentFish = Math.max(0, Number(current_fish_count));
    } else if (fingerling_count !== undefined) {
      nextCurrentFish = Math.max(
        0,
        nextFingerlings - existing.total_mortality_count - existing.total_harvested_count
      );
    }

    const existingMeta = parseFishBatchNoteMetadata(existing.note);
    const baseCleanNote = note !== undefined ? String(note).trim() : existingMeta.cleanNote;
    const finalInitW =
      init_weight_g !== undefined
        ? String(init_weight_g).replace(/g$/i, "").trim()
        : existingMeta.initWeightStr;
    const finalManualW =
      avg_weight_g !== undefined
        ? String(avg_weight_g).replace(/g$/i, "").trim()
        : existingMeta.manualWeightStr;

    const composedNote = [
      baseCleanNote,
      finalInitW ? `ওজন: ${finalInitW}g` : "",
      finalManualW ? `সমন্বিত_ওজন: ${finalManualW}g` : "",
    ]
      .filter(Boolean)
      .join(" | ");

    const age = calculateAgeInMonthsAndDays(nextStockingDate, new Date());
    const parsedMeta = parseFishBatchNoteMetadata(composedNote);
    const stageMetrics = computeThreeStageFishMetrics(
      age.totalDays,
      nextCurrentFish,
      parsedMeta.initWeightNum,
      parsedMeta.manualWeightNum
    );

    const nextUnitCost =
      fingerling_unit_cost !== undefined
        ? Math.max(0, Number(fingerling_unit_cost))
        : Number(existing.fingerling_unit_cost);
    const nextTotalFingerlingCost = nextFingerlings * nextUnitCost;

    const updated = await prisma.$transaction(async (tx) => {
      const batchRec = await tx.fish_batches.update({
        where: { id: batchId },
        data: {
          pond_id: pond_id ? BigInt(pond_id) : existing.pond_id,
          species_id: species_id ? BigInt(species_id) : existing.species_id,
          stocking_date: nextStockingDate,
          current_fish_count: nextCurrentFish,
          fingerling_count: nextFingerlings,
          fingerling_unit_cost: new Prisma.Decimal(nextUnitCost.toFixed(2)),
          fingerling_total_cost: new Prisma.Decimal(nextTotalFingerlingCost.toFixed(2)),
          latest_avg_weight_g: new Prisma.Decimal(stageMetrics.avg_weight_g.toFixed(2)),
          estimated_biomass_kg: new Prisma.Decimal(stageMetrics.dynamic_biomass_kg.toFixed(3)),
          ...(harvested_kg !== undefined
            ? { total_harvested_kg: new Prisma.Decimal(Math.max(0, Number(harvested_kg)).toFixed(3)) }
            : {}),
          status: status ?? existing.status,
          note: composedNote || null,
        },
        include: { fish_ponds: true, fish_species: true },
      });

      // Sync any linked commercial fish product so Sales Portal & Inventory stay 100% consistent
      const fishTag = `FISH_BATCH:${batchId}`;
      const linkedProd = await tx.products.findFirst({
        where: {
          status: { not: "deleted" },
          OR: [
            { surface_finish: fishTag },
            ...(existing.product_id ? [{ id: existing.product_id }] : []),
          ],
        },
      });
      if (linkedProd) {
        await tx.products.update({
          where: { id: linkedProd.id },
          data: {
            quantity: String(stageMetrics.dynamic_biomass_kg),
            door_side: stageMetrics.avg_weight_display,
            product_name: `${batchRec.fish_species.species_name} (${batchRec.fish_ponds.pond_name})`,
          },
        });
      }

      return batchRec;
    });

    return NextResponse.json({
      status: "success",
      message: "মাছের ব্যাচ ও স্টক সফলভাবে সমন্বয় করা হয়েছে",
      data: {
        id: Number(updated.id),
      },
    });
  } catch (error: any) {
    return NextResponse.json({ status: "fail", message: error?.message || "আপডেট করা যায়নি" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) return authResult.errorResponse;

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ status: "fail", message: "ব্যাচ আইডি আবশ্যক" }, { status: 400 });
    }

    const batchId = BigInt(id);
    const batch = await prisma.fish_batches.findUnique({
      where: { id: batchId },
      include: { fish_harvests: true },
    });

    if (!batch) {
      return NextResponse.json({ status: "fail", message: "ব্যাচ পাওয়া যায়নি" }, { status: 404 });
    }

    if (batch.fish_harvests && batch.fish_harvests.length > 0) {
      return NextResponse.json({
        status: "fail",
        message: "এই ব্যাচে আহরণ (Harvest) বিদ্যমান থাকায় মুছে ফেলা সম্ভব নয়!",
      }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.fish_mortalities.deleteMany({ where: { batch_id: batchId } });
      await tx.fish_samplings.deleteMany({ where: { batch_id: batchId } });
      await tx.fish_batches.delete({ where: { id: batchId } });
    });

    return NextResponse.json({
      status: "success",
      message: "মাছের ব্যাচ সফলভাবে মুছে ফেলা হয়েছে",
    });
  } catch (err: any) {
    return NextResponse.json({ status: "fail", message: err?.message || "মুছে ফেলা যায়নি" }, { status: 500 });
  }
}
