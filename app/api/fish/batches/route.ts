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
import { getStageAgeConfig } from "@/lib/age-stage-config";
import { recordStockMovement } from "@/lib/stock-service";
import {
  parseFiniteNonNegative,
  parseFinitePositive,
  parsePositiveIntId,
  round2,
  toDhakaDateColumn,
  toDhakaDateString,
} from "@/lib/financial-service";
import { recordActivity } from "@/lib/audit-service";

function round3(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const sign = value < 0 ? -1 : 1;
  const rounded = sign * (Math.round((Math.abs(value) + Number.EPSILON) * 1000) / 1000);
  return Object.is(rounded, -0) ? 0 : rounded;
}

function makeBatchError(message: string, statusCode: number): Error {
  const err = new Error(message) as Error & { statusCode?: number };
  err.statusCode = statusCode;
  return err;
}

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
  } catch (error: unknown) {
    console.error("Fish Batches GET Error:", error);
    return NextResponse.json(
      { status: "fail", message: error instanceof Error ? error.message : "Failed to load fish batches" },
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

    const pondId = parsePositiveIntId(pond_id);
    const speciesId = parsePositiveIntId(species_id);
    const fingerlingsNum = parseFinitePositive(fingerling_count);
    const unitCostNum = parseFiniteNonNegative(fingerling_unit_cost, 0);
    const paidNum = parseFiniteNonNegative(paid_amount, 0);

    if (
      !pondId ||
      !speciesId ||
      fingerlingsNum === null ||
      !Number.isInteger(fingerlingsNum) ||
      fingerlingsNum <= 0
    ) {
      return NextResponse.json(
        {
          status: "fail",
          message: "পুকুর, প্রজাতি এবং সঠিক পূর্ণ সংখ্যার পোনা প্রদান করা আবশ্যক",
        },
        { status: 400 }
      );
    }
    if (unitCostNum === null || paidNum === null) {
      return NextResponse.json(
        { status: "fail", message: "পোনার দর ও পরিশোধিত টাকা ০ বা তার বেশি হতে হবে" },
        { status: 400 }
      );
    }
    if (stocking_date && isNaN(new Date(stocking_date).getTime())) {
      return NextResponse.json({ status: "fail", message: "সঠিক তারিখ দিন" }, { status: 400 });
    }

    let parsedProductId: bigint | null = null;
    if (product_id !== undefined && product_id !== null && product_id !== "") {
      parsedProductId = parsePositiveIntId(product_id);
      if (!parsedProductId) {
        return NextResponse.json({ status: "fail", message: "সঠিক পণ্য আইডি দিন" }, { status: 400 });
      }
    }
    let parsedSupplierId: bigint | null = null;
    if (supplier_id !== undefined && supplier_id !== null && supplier_id !== "") {
      parsedSupplierId = parsePositiveIntId(supplier_id);
      if (!parsedSupplierId) {
        return NextResponse.json({ status: "fail", message: "সঠিক সরবরাহকারী আইডি দিন" }, { status: 400 });
      }
    }

    const result = await createFishBatch({
      pondId,
      speciesId,
      productId: parsedProductId,
      supplierId: parsedSupplierId,
      fingerlingCount: fingerlingsNum,
      fingerlingUnitCost: unitCostNum,
      paidAmount: paidNum,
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
        description: `Created fish batch (${result.batchNo}): ${fingerlingsNum} fingerlings in Pond #${pondId} (Unit Cost: ৳ ${unitCostNum})`,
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
  } catch (error: unknown) {
    const err = error as Error & { statusCode?: number };
    console.error("Fish Batches POST Error:", error);
    return NextResponse.json(
      { status: "fail", message: err?.message || "Failed to create fish batch" },
      { status: err?.statusCode || 500 }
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

    const batchId = parsePositiveIntId(id);
    if (!batchId) {
      return NextResponse.json({ status: "fail", message: "সঠিক ব্যাচ আইডি আবশ্যক" }, { status: 400 });
    }

    let parsedPondId: bigint | undefined;
    if (pond_id !== undefined && pond_id !== null && pond_id !== "") {
      const pId = parsePositiveIntId(pond_id);
      if (!pId) return NextResponse.json({ status: "fail", message: "সঠিক পুকুর আইডি দিন" }, { status: 400 });
      parsedPondId = pId;
    }
    let parsedSpeciesId: bigint | undefined;
    if (species_id !== undefined && species_id !== null && species_id !== "") {
      const sId = parsePositiveIntId(species_id);
      if (!sId) return NextResponse.json({ status: "fail", message: "সঠিক প্রজাতি আইডি দিন" }, { status: 400 });
      parsedSpeciesId = sId;
    }

    const parsedCurrentFish =
      current_fish_count !== undefined
        ? parseFiniteNonNegative(current_fish_count)
        : undefined;
    const parsedFingerlings =
      fingerling_count !== undefined
        ? parseFiniteNonNegative(fingerling_count)
        : undefined;
    const parsedUnitCost =
      fingerling_unit_cost !== undefined
        ? parseFiniteNonNegative(fingerling_unit_cost)
        : undefined;
    const parsedHarvestedKg =
      harvested_kg !== undefined
        ? parseFiniteNonNegative(harvested_kg)
        : undefined;

    if (
      parsedCurrentFish === null ||
      parsedFingerlings === null ||
      parsedUnitCost === null ||
      parsedHarvestedKg === null
    ) {
      return NextResponse.json(
        { status: "fail", message: "সংখ্যা ও মূল্য ০ বা তার বেশি সঠিক সংখ্যা হতে হবে" },
        { status: 400 }
      );
    }
    if (stocking_date && isNaN(new Date(stocking_date).getTime())) {
      return NextResponse.json({ status: "fail", message: "সঠিক তারিখ দিন" }, { status: 400 });
    }

    const fishStageConfig = await getStageAgeConfig("FISH");

    const updated = await prisma.$transaction(async (tx) => {
      const lockedBatches = await tx.$queryRaw<
        Array<{
          id: bigint;
          batch_no: string;
          pond_id: bigint;
          species_id: bigint;
          product_id: bigint | null;
          stocking_date: Date;
          fingerling_count: number;
          fingerling_unit_cost: Prisma.Decimal;
          current_fish_count: number;
          total_mortality_count: number;
          total_harvested_count: number;
          status: string;
          note: string | null;
        }>
      >`SELECT id, batch_no, pond_id, species_id, product_id, stocking_date, fingerling_count, fingerling_unit_cost, current_fish_count, total_mortality_count, total_harvested_count, status, note FROM fish_batches WHERE id = ${batchId} FOR UPDATE`;
      const existing = lockedBatches[0];
      if (!existing) {
        throw makeBatchError("ব্যাচ পাওয়া যায়নি", 404);
      }

      const nextStockingDateCol = stocking_date
        ? toDhakaDateColumn(stocking_date)
        : existing.stocking_date;
      const nextFingerlings =
        parsedFingerlings !== undefined
          ? Math.floor(parsedFingerlings)
          : existing.fingerling_count;
      let nextCurrentFish = existing.current_fish_count;
      if (parsedCurrentFish !== undefined) {
        nextCurrentFish = Math.floor(parsedCurrentFish);
      } else if (parsedFingerlings !== undefined) {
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

      if (finalInitW && (!Number.isFinite(Number(finalInitW)) || Number(finalInitW) < 0)) {
        throw makeBatchError("প্রাথমিক ওজন সঠিক সংখ্যা হতে হবে", 400);
      }
      if (finalManualW && (!Number.isFinite(Number(finalManualW)) || Number(finalManualW) < 0)) {
        throw makeBatchError("গড় ওজন সঠিক সংখ্যা হতে হবে", 400);
      }

      const composedNote = [
        baseCleanNote,
        finalInitW ? `ওজন: ${finalInitW}g` : "",
        finalManualW ? `সমন্বিত_ওজন: ${finalManualW}g` : "",
      ]
        .filter(Boolean)
        .join(" | ");

      const age = calculateAgeInMonthsAndDays(nextStockingDateCol, new Date());
      const parsedMeta = parseFishBatchNoteMetadata(composedNote);
      const stageMetrics = computeThreeStageFishMetrics(
        age.totalDays,
        nextCurrentFish,
        parsedMeta.initWeightNum,
        parsedMeta.manualWeightNum,
        fishStageConfig
      );

      const nextUnitCost =
        parsedUnitCost !== undefined
          ? round2(parsedUnitCost)
          : round2(Number(existing.fingerling_unit_cost));
      const nextTotalFingerlingCost = round2(nextFingerlings * nextUnitCost);

      const batchRec = await tx.fish_batches.update({
        where: { id: batchId },
        data: {
          pond_id: parsedPondId ?? existing.pond_id,
          species_id: parsedSpeciesId ?? existing.species_id,
          stocking_date: nextStockingDateCol,
          current_fish_count: nextCurrentFish,
          fingerling_count: nextFingerlings,
          fingerling_unit_cost: new Prisma.Decimal(nextUnitCost.toFixed(2)),
          fingerling_total_cost: new Prisma.Decimal(nextTotalFingerlingCost.toFixed(2)),
          latest_avg_weight_g: new Prisma.Decimal(stageMetrics.avg_weight_g.toFixed(2)),
          estimated_biomass_kg: new Prisma.Decimal(stageMetrics.dynamic_biomass_kg.toFixed(3)),
          ...(parsedHarvestedKg !== undefined
            ? { total_harvested_kg: new Prisma.Decimal(round3(parsedHarvestedKg).toFixed(3)) }
            : {}),
          status: status ?? existing.status,
          note: composedNote || null,
        },
        include: { fish_ponds: true, fish_species: true },
      });

      // Lock & sync any linked commercial fish product atomically via recordStockMovement
      const fishTag = `FISH_BATCH:${batchId}`;
      const lockedProds = await tx.$queryRaw<
        Array<{ id: bigint; quantity: string | null; cost_price: string | null }>
      >`SELECT id, quantity, cost_price FROM products WHERE status != 'deleted' AND (surface_finish = ${fishTag} OR (${existing.product_id} IS NOT NULL AND id = ${existing.product_id})) ORDER BY id ASC FOR UPDATE`;

      if (lockedProds.length > 0) {
        const fishBu = await tx.business_units.findUnique({ where: { code: "FISH" } });
        const todayCol = toDhakaDateColumn(toDhakaDateString(new Date()));
        const targetBiomass = round3(stageMetrics.dynamic_biomass_kg);

        for (const prod of lockedProds) {
          const curQty = round3(parseFloat(prod.quantity || "0") || 0);
          const diff = round3(targetBiomass - curQty);
          if (Math.abs(diff) > 0.0005) {
            await recordStockMovement(
              {
                productId: prod.id,
                businessUnitId: fishBu?.id || null,
                movementType: "ADJUSTMENT",
                adjustmentDirection: diff > 0 ? "IN" : "OUT",
                quantity: Math.abs(diff),
                unitPrice: round2(parseFloat(prod.cost_price || "0") || 0),
                referenceType: "ADJUSTMENT",
                referenceNo: `FBATCH-${existing.batch_no}`,
                date: todayCol,
                note: `Fish batch ${existing.batch_no} update sync`,
                userId: authResult.user.id,
              },
              tx
            );
          }

          await tx.products.update({
            where: { id: prod.id },
            data: {
              door_side: stageMetrics.avg_weight_display,
              product_name: `${batchRec.fish_species.species_name} (${batchRec.fish_ponds.pond_name})`,
            },
          });
        }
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
  } catch (error: unknown) {
    const err = error as Error & { statusCode?: number };
    return NextResponse.json(
      { status: "fail", message: err?.message || "আপডেট করা যায়নি" },
      { status: err?.statusCode || 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) return authResult.errorResponse;

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const batchId = parsePositiveIntId(id);
    if (!batchId) {
      return NextResponse.json({ status: "fail", message: "সঠিক ব্যাচ আইডি আবশ্যক" }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      const lockedBatches = await tx.$queryRaw<
        Array<{ id: bigint }>
      >`SELECT id FROM fish_batches WHERE id = ${batchId} FOR UPDATE`;
      if (!lockedBatches[0]) {
        throw makeBatchError("ব্যাচ পাওয়া যায়নি", 404);
      }

      const harvestCount = await tx.fish_harvests.count({ where: { batch_id: batchId } });
      if (harvestCount > 0) {
        throw makeBatchError("এই ব্যাচে আহরণ (Harvest) বিদ্যমান থাকায় মুছে ফেলা সম্ভব নয়!", 400);
      }

      await tx.fish_mortalities.deleteMany({ where: { batch_id: batchId } });
      await tx.fish_samplings.deleteMany({ where: { batch_id: batchId } });
      await tx.fish_batches.delete({ where: { id: batchId } });
    });

    return NextResponse.json({
      status: "success",
      message: "মাছের ব্যাচ সফলভাবে মুছে ফেলা হয়েছে",
    });
  } catch (err: unknown) {
    const error = err as Error & { statusCode?: number };
    return NextResponse.json(
      { status: "fail", message: error?.message || "মুছে ফেলা যায়নি" },
      { status: error?.statusCode || 500 }
    );
  }
}
