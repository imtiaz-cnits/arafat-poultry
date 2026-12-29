import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { recordHarvest } from "@/lib/fish-service";
import { recordStockMovement } from "@/lib/stock-service";
import { recordActivity } from "@/lib/audit-service";
import {
  parseFiniteNonNegative,
  parseFinitePositive,
  parsePositiveIntId,
  round2,
  toDhakaDateColumn,
} from "@/lib/financial-service";

export const dynamic = "force-dynamic";

function round3(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const sign = value < 0 ? -1 : 1;
  const rounded = sign * (Math.round((Math.abs(value) + Number.EPSILON) * 1000) / 1000);
  return Object.is(rounded, -0) ? 0 : rounded;
}

function makeHarvestError(message: string, statusCode: number): Error {
  const err = new Error(message) as Error & { statusCode?: number };
  err.statusCode = statusCode;
  return err;
}

function parseFishSaleMeta(note?: string | null) {
  if (!note) return null;
  const marker = "[FISH_SALE_META:";
  const idx = note.indexOf(marker);
  if (idx === -1) return null;
  const start = idx + marker.length;
  const end = note.lastIndexOf("]");
  if (end <= start) return null;
  try {
    return JSON.parse(note.slice(start, end));
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const body = await req.json();
    const { batch_id, product_id, harvest_type, fish_count, total_weight_kg, date, note } = body;

    const batchId = parsePositiveIntId(batch_id);
    const productId = parsePositiveIntId(product_id);
    const fishCountNum = parseFinitePositive(fish_count);
    const weightKgNum = parseFinitePositive(total_weight_kg);

    if (
      !batchId ||
      !productId ||
      fishCountNum === null ||
      !Number.isInteger(fishCountNum) ||
      fishCountNum <= 0 ||
      weightKgNum === null
    ) {
      return NextResponse.json(
        {
          status: "fail",
          message: "সঠিক ব্যাচ, বিক্রয়যোগ্য পণ্য, পূর্ণ সংখ্যার মাছ ও মোট ওজন (কেজি) প্রদান করা আবশ্যক",
        },
        { status: 400 }
      );
    }

    if (date && isNaN(new Date(date).getTime())) {
      return NextResponse.json({ status: "fail", message: "সঠিক তারিখ দিন" }, { status: 400 });
    }

    const result = await recordHarvest({
      batchId,
      productId,
      harvestType: harvest_type === "FINAL" ? "FINAL" : "PARTIAL",
      fishCount: fishCountNum,
      totalWeightKg: weightKgNum,
      date: date ? new Date(date) : new Date(),
      note,
      userId: authResult.user.id,
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "HARVEST",
        module: "Fish Farming",
        description: `Recorded fish harvest: ${weightKgNum} kg (${fishCountNum} fish) from Batch #${batchId} into inventory`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      data: {
        ...result,
        harvestId: Number(result.harvestId),
      },
      message: `${harvest_type === "FINAL" ? "চূড়ান্ত" : "আংশিক"} মাছ আহরণ সফলভাবে সম্পন্ন ও ইনভেন্টরিতে যুক্ত হয়েছে`,
    });
  } catch (error: unknown) {
    const err = error as Error & { statusCode?: number };
    console.error("Fish Harvest POST Error:", error);
    return NextResponse.json(
      { status: "fail", message: err?.message || "Failed to record fish harvest" },
      { status: err?.statusCode || 500 }
    );
  }
}

/**
 * PUT: Edit a standalone Fish Harvest Record atomically inside `$transaction` with FOR UPDATE locks.
 * Rejects edits on order-linked harvests with 409 Conflict so POS orders are never orphaned/desynced.
 */
export async function PUT(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const body = await req.json();
    const {
      id,
      fish_name,
      pond_name,
      age,
      weight,
      qty,
      fish_count,
      total_weight_kg,
      unit = "Kg",
      rate,
      date,
      note,
    } = body;

    const harvestId = parsePositiveIntId(id);
    if (!harvestId) {
      return NextResponse.json({ status: "fail", message: "সঠিক রেকর্ড আইডি আবশ্যক" }, { status: 400 });
    }

    if (qty !== undefined && parseFinitePositive(qty) === null) {
      return NextResponse.json({ status: "fail", message: "সঠিক ধনাত্মক পরিমাণ দিন" }, { status: 400 });
    }
    if (total_weight_kg !== undefined && parseFinitePositive(total_weight_kg) === null) {
      return NextResponse.json({ status: "fail", message: "মোট ওজন (কেজি) অবশ্যই ০-এর বেশি হতে হবে" }, { status: 400 });
    }
    if (fish_count !== undefined) {
      const fc = parseFinitePositive(fish_count);
      if (fc === null || !Number.isInteger(fc)) {
        return NextResponse.json({ status: "fail", message: "মাছের সংখ্যা অবশ্যই ০-এর বেশি পূর্ণ সংখ্যা হতে হবে" }, { status: 400 });
      }
    }
    if (rate !== undefined && parseFiniteNonNegative(rate) === null) {
      return NextResponse.json({ status: "fail", message: "দর ০ বা তার বেশি সঠিক সংখ্যা হতে হবে" }, { status: 400 });
    }
    if (date && isNaN(new Date(date).getTime())) {
      return NextResponse.json({ status: "fail", message: "সঠিক তারিখ দিন" }, { status: 400 });
    }

    const editSummary = await prisma.$transaction(async (tx) => {
      const lockedHarvests = await tx.$queryRaw<
        Array<{
          id: bigint;
          harvest_no: string;
          batch_id: bigint;
          product_id: bigint;
          harvest_type: string;
          fish_count: number;
          total_weight_kg: Prisma.Decimal;
          avg_weight_kg: Prisma.Decimal;
          cost_allocated: Prisma.Decimal;
          cost_per_kg: Prisma.Decimal;
          date: Date;
          note: string | null;
        }>
      >`SELECT id, harvest_no, batch_id, product_id, harvest_type, fish_count, total_weight_kg, avg_weight_kg, cost_allocated, cost_per_kg, date, note FROM fish_harvests WHERE id = ${harvestId} FOR UPDATE`;
      const harvest = lockedHarvests[0];
      if (!harvest) {
        throw makeHarvestError("মাছের হিসাব রেকর্ড পাওয়া যায়নি", 404);
      }

      const existingMeta = parseFishSaleMeta(harvest.note);
      const isManualSale = Boolean(existingMeta);
      const baseOrderNo = harvest.harvest_no ? harvest.harvest_no.replace(/-\d+$/, "") : "";
      const metaOrderId = existingMeta?.order_id ? parsePositiveIntId(existingMeta.order_id) : null;

      // Protect order-linked harvests from diverging out of sync with POS orders/invoices
      const linkedOrder = await tx.orders.findFirst({
        where: {
          OR: [
            { order_no: harvest.harvest_no },
            ...(baseOrderNo && baseOrderNo !== harvest.harvest_no ? [{ order_no: baseOrderNo }] : []),
            ...(metaOrderId ? [{ id: metaOrderId }] : []),
          ],
        },
        select: { id: true, order_no: true },
      });
      if (linkedOrder) {
        throw makeHarvestError(
          `এই রেকর্ডটি বিক্রয় ইনভয়েস (${linkedOrder.order_no}) এর সাথে যুক্ত — অনুগ্রহ করে ইনভয়েস পেজ থেকে সমন্বয় বা বাতিল করুন!`,
          409
        );
      }

      const lockedBatches = await tx.$queryRaw<
        Array<{
          id: bigint;
          pond_id: bigint;
          species_id: bigint;
          current_fish_count: number;
          total_harvested_count: number;
          total_harvested_kg: Prisma.Decimal;
          total_harvested_cost: Prisma.Decimal;
          latest_avg_weight_g: Prisma.Decimal;
          fingerling_total_cost: Prisma.Decimal;
          accumulated_feed_cost: Prisma.Decimal;
          accumulated_other_expenses: Prisma.Decimal;
        }>
      >`SELECT id, pond_id, species_id, current_fish_count, total_harvested_count, total_harvested_kg, total_harvested_cost, latest_avg_weight_g, fingerling_total_cost, accumulated_feed_cost, accumulated_other_expenses FROM fish_batches WHERE id = ${harvest.batch_id} FOR UPDATE`;
      const batch = lockedBatches[0];
      if (!batch) {
        throw makeHarvestError("সংশ্লিষ্ট মাছের ব্যাচ পাওয়া যায়নি", 404);
      }

      const [pond, species] = await Promise.all([
        tx.fish_ponds.findUnique({ where: { id: batch.pond_id }, select: { pond_name: true } }),
        tx.fish_species.findUnique({ where: { id: batch.species_id }, select: { species_name: true } }),
      ]);

      const nextDateCol = date ? toDhakaDateColumn(date) : harvest.date;
      const stageMatch = (harvest.note || "").match(/\[STAGE:(MEDIUM|LARGE)\]/);
      const preservedStageTag = stageMatch ? `[STAGE:${stageMatch[1]}]` : "";

      if (isManualSale) {
        const nextFishName = String(
          fish_name ?? existingMeta.fish_name ?? species?.species_name ?? "মাছ"
        ).trim();
        const nextPondName = String(
          pond_name ?? existingMeta.pond_name ?? pond?.pond_name ?? "সাধারণ পুকুর"
        ).trim();
        const nextAge = String(age ?? existingMeta.age ?? "—").trim();
        const nextWeight = String(weight ?? existingMeta.weight ?? "—").trim();
        const nextQty = Number(qty ?? existingMeta.qty ?? Number(harvest.total_weight_kg));
        const nextUnit = String(unit ?? existingMeta.unit ?? "Kg");
        const nextRate = Number(rate ?? existingMeta.rate ?? Number(harvest.cost_per_kg));
        const uLower = nextUnit.toLowerCase();

        let kgEquivalent = 0;
        let nextFishCount = harvest.fish_count;
        if (uLower === "mon" || uLower === "মণ") {
          kgEquivalent = round3(nextQty * 40);
        } else if (uLower === "kg" || uLower === "কেজি") {
          kgEquivalent = round3(nextQty);
        } else if (uLower === "gram" || uLower === "গ্রাম") {
          kgEquivalent = round3(nextQty / 1000);
        } else {
          nextFishCount = Math.max(1, Math.round(nextQty));
        }
        const monEquivalent = round3(kgEquivalent / 40);
        const totalAmount = round2(nextQty * nextRate);

        const updatedMeta = {
          ...existingMeta,
          fish_name: nextFishName,
          pond_name: nextPondName,
          age: nextAge,
          weight: nextWeight,
          qty: nextQty,
          unit: nextUnit,
          rate: nextRate,
          total_amount: totalAmount,
          kg_equivalent: kgEquivalent,
          mon_equivalent: monEquivalent,
          note: note !== undefined ? String(note).trim() : existingMeta.note || "",
        };

        const noteParts = [
          `বিক্রয় মেমো #${harvest.harvest_no}`,
          preservedStageTag,
          `[FISH_SALE_META:${JSON.stringify(updatedMeta)}]`,
        ].filter(Boolean);

        await tx.fish_harvests.update({
          where: { id: harvestId },
          data: {
            fish_count: nextFishCount,
            total_weight_kg: new Prisma.Decimal(kgEquivalent.toFixed(3)),
            cost_allocated: new Prisma.Decimal(totalAmount.toFixed(2)),
            cost_per_kg: new Prisma.Decimal(
              round2(kgEquivalent > 0 ? totalAmount / kgEquivalent : nextRate).toFixed(2)
            ),
            date: nextDateCol,
            note: noteParts.join(" | "),
          },
        });

        return {
          fishName: nextFishName,
          pondName: nextPondName,
          summaryQty: `${nextQty} ${nextUnit}`,
          totalAmount,
        };
      }

      // Standalone pond harvest update (HRV-*)
      const lockedProds = await tx.$queryRaw<
        Array<{ id: bigint; quantity: string | null }>
      >`SELECT id, quantity FROM products WHERE id = ${harvest.product_id} FOR UPDATE`;
      if (!lockedProds[0]) {
        throw makeHarvestError("সংশ্লিষ্ট মাছের পণ্য পাওয়া যায়নি", 404);
      }

      let nextWeightKg = round3(Number(harvest.total_weight_kg));
      let nextFishCount = harvest.fish_count;
      const uLower = String(unit || "Kg").toLowerCase();

      if (total_weight_kg !== undefined) {
        nextWeightKg = round3(Number(total_weight_kg));
      } else if (qty !== undefined) {
        const qVal = Number(qty);
        if (uLower === "mon" || uLower === "মণ") nextWeightKg = round3(qVal * 40);
        else if (uLower === "gram" || uLower === "গ্রাম") nextWeightKg = round3(qVal / 1000);
        else if (uLower === "kg" || uLower === "কেজি") nextWeightKg = round3(qVal);
        else nextFishCount = Math.max(1, Math.round(qVal));
      }
      if (fish_count !== undefined) {
        nextFishCount = Math.floor(Number(fish_count));
      }
      if (nextWeightKg <= 0 || nextFishCount <= 0) {
        throw makeHarvestError("আহরণের ওজন এবং মাছের সংখ্যা অবশ্যই ০-এর বেশি হতে হবে", 400);
      }

      const diffFishCount = nextFishCount - harvest.fish_count;
      const diffWeightKg = round3(nextWeightKg - Number(harvest.total_weight_kg));
      if (batch.current_fish_count - diffFishCount < 0) {
        throw makeHarvestError(
          `পুকুরে বর্তমান মাছ আছে ${batch.current_fish_count} টি, এর বেশি আহরণ করা যাবে না!`,
          400
        );
      }

      const newCurrentFish = batch.current_fish_count - diffFishCount;
      const newHarvestedCount = Math.max(0, batch.total_harvested_count + diffFishCount);
      const newHarvestedKg = round3(Math.max(0, Number(batch.total_harvested_kg) + diffWeightKg));
      const newAvgWeightKg = nextFishCount > 0 ? round3(nextWeightKg / nextFishCount) : 0;

      // Recalculate allocated cost cleanly based on count delta
      const totalBatchCost = round2(
        Number(batch.fingerling_total_cost) +
          Number(batch.accumulated_feed_cost) +
          Number(batch.accumulated_other_expenses)
      );
      const oldCostAllocated = round2(Number(harvest.cost_allocated));
      const costBeforeThisHarvest = round2(
        Math.max(0, totalBatchCost - (Number(batch.total_harvested_cost) - oldCostAllocated))
      );
      const fishCountBeforeThisHarvest = batch.current_fish_count + harvest.fish_count;
      const nextCostAllocated =
        newCurrentFish === 0
          ? costBeforeThisHarvest
          : fishCountBeforeThisHarvest > 0
          ? round2(costBeforeThisHarvest * (nextFishCount / fishCountBeforeThisHarvest))
          : oldCostAllocated;
      const nextCostPerKg = nextWeightKg > 0 ? round2(nextCostAllocated / nextWeightKg) : 0;
      const newTotalHarvestedCost = round2(
        Math.max(0, Number(batch.total_harvested_cost) - oldCostAllocated + nextCostAllocated)
      );
      const avgWeightG = Number(batch.latest_avg_weight_g || 0);
      const nextEstimatedBiomass = round3((newCurrentFish * avgWeightG) / 1000);

      // Sync product inventory atomically via recordStockMovement
      const fishBu = await tx.business_units.findUnique({ where: { code: "FISH" } });
      if (Math.abs(diffWeightKg) > 0.0005) {
        await recordStockMovement(
          {
            productId: harvest.product_id,
            businessUnitId: fishBu?.id || null,
            movementType: "ADJUSTMENT",
            adjustmentDirection: diffWeightKg > 0 ? "IN" : "OUT",
            quantity: Math.abs(diffWeightKg),
            unitPrice: nextCostPerKg,
            referenceType: "HARVEST",
            referenceId: harvest.id,
            referenceNo: harvest.harvest_no,
            date: nextDateCol,
            note: `Harvest edit (${harvest.harvest_no}): ${diffWeightKg > 0 ? "+" : ""}${diffWeightKg} kg`,
            userId: authResult.user.id,
          },
          tx
        );
      }

      await tx.products.update({
        where: { id: harvest.product_id },
        data: { cost_price: nextCostPerKg.toFixed(2) },
      });

      await tx.fish_batches.update({
        where: { id: batch.id },
        data: {
          current_fish_count: newCurrentFish,
          total_harvested_count: newHarvestedCount,
          total_harvested_kg: new Prisma.Decimal(newHarvestedKg.toFixed(3)),
          total_harvested_cost: new Prisma.Decimal(newTotalHarvestedCost.toFixed(2)),
          estimated_biomass_kg: new Prisma.Decimal(nextEstimatedBiomass.toFixed(3)),
          status:
            newCurrentFish === 0
              ? "COMPLETED"
              : newHarvestedCount > 0
              ? "PARTIALLY_HARVESTED"
              : "ACTIVE",
        },
      });

      // Preserve existing [STAGE:...] and [SOLD_PCS:...] tags if present when updating note
      const existingCleanNote = (harvest.note || "")
        .replace(/\[STAGE:(?:MEDIUM|LARGE)\]/g, "")
        .replace(/\[SOLD_PCS:\d+\]/g, "")
        .replace(/\s*\|\s*$/g, "")
        .trim();
      const baseNoteText = note !== undefined ? String(note).trim() : existingCleanNote;
      const composedNote = [baseNoteText, preservedStageTag].filter(Boolean).join(" | ");

      await tx.fish_harvests.update({
        where: { id: harvestId },
        data: {
          fish_count: nextFishCount,
          total_weight_kg: new Prisma.Decimal(nextWeightKg.toFixed(3)),
          avg_weight_kg: new Prisma.Decimal(newAvgWeightKg.toFixed(3)),
          cost_allocated: new Prisma.Decimal(nextCostAllocated.toFixed(2)),
          cost_per_kg: new Prisma.Decimal(nextCostPerKg.toFixed(2)),
          date: nextDateCol,
          note: composedNote || null,
        },
      });

      return {
        fishName: species?.species_name || "মাছ",
        pondName: pond?.pond_name || "পুকুর",
        summaryQty: `${nextWeightKg} Kg`,
        totalAmount: nextCostAllocated,
      };
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "UPDATE",
        module: "Fish Farming",
        entityId: String(harvestId),
        description: `Updated fish record #${harvestId}: ${editSummary.fishName} (${editSummary.pondName}) - ${editSummary.summaryQty} = ৳${editSummary.totalAmount}`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "মাছের হিসাব সফলভাবে হালনাগাদ করা হয়েছে!",
    });
  } catch (error: unknown) {
    const err = error as Error & { statusCode?: number };
    console.error("Fish Harvest PUT Error:", error);
    return NextResponse.json(
      { status: "fail", message: err?.message || "আপডেট করা যায়নি" },
      { status: err?.statusCode || 500 }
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
    const harvestId = parsePositiveIntId(id);
    if (!harvestId) {
      return NextResponse.json({ status: "fail", message: "Valid Harvest ID is required" }, { status: 400 });
    }

    const deletedInfo = await prisma.$transaction(async (tx) => {
      const lockedHarvests = await tx.$queryRaw<
        Array<{
          id: bigint;
          harvest_no: string;
          batch_id: bigint;
          product_id: bigint;
          fish_count: number;
          total_weight_kg: Prisma.Decimal;
          cost_allocated: Prisma.Decimal;
          cost_per_kg: Prisma.Decimal;
          note: string | null;
        }>
      >`SELECT id, harvest_no, batch_id, product_id, fish_count, total_weight_kg, cost_allocated, cost_per_kg, note FROM fish_harvests WHERE id = ${harvestId} FOR UPDATE`;
      const harvest = lockedHarvests[0];
      if (!harvest) {
        throw makeHarvestError("রেকর্ড পাওয়া যায়নি", 404);
      }

      const existingMeta = parseFishSaleMeta(harvest.note);
      const isManualSale = Boolean(existingMeta);
      const baseOrderNo = harvest.harvest_no ? harvest.harvest_no.replace(/-\d+$/, "") : "";
      const metaOrderId = existingMeta?.order_id ? parsePositiveIntId(existingMeta.order_id) : null;

      const linkedOrder = await tx.orders.findFirst({
        where: {
          OR: [
            { order_no: harvest.harvest_no },
            ...(baseOrderNo && baseOrderNo !== harvest.harvest_no ? [{ order_no: baseOrderNo }] : []),
            ...(metaOrderId ? [{ id: metaOrderId }] : []),
          ],
        },
        select: { id: true, order_no: true },
      });
      if (linkedOrder) {
        throw makeHarvestError(
          `এই রেকর্ডটি বিক্রয় ইনভয়েস (${linkedOrder.order_no}) এর সাথে যুক্ত — অনুগ্রহ করে ইনভয়েস পেজ থেকে বাতিল করুন!`,
          409
        );
      }

      if (!isManualSale) {
        const fishBu = await tx.business_units.findUnique({ where: { code: "FISH" } });
        const harvestWeight = round3(Number(harvest.total_weight_kg || 0));

        await tx.$queryRaw`SELECT id FROM products WHERE id = ${harvest.product_id} FOR UPDATE`;
        if (harvestWeight > 0) {
          await recordStockMovement(
            {
              productId: harvest.product_id,
              businessUnitId: fishBu?.id || null,
              movementType: "ADJUSTMENT",
              adjustmentDirection: "OUT",
              quantity: harvestWeight,
              unitPrice: round2(Number(harvest.cost_per_kg || 0)),
              referenceType: "HARVEST",
              referenceId: harvest.id,
              referenceNo: `REV-${harvest.harvest_no}`,
              date: toDhakaDateColumn(new Date()),
              note: `Reversal of standalone fish harvest ${harvest.harvest_no}`,
              userId: authResult.user.id,
            },
            tx
          );
        }

        const lockedBatches = await tx.$queryRaw<
          Array<{
            id: bigint;
            current_fish_count: number;
            total_harvested_count: number;
            total_harvested_kg: Prisma.Decimal;
            total_harvested_cost: Prisma.Decimal;
            latest_avg_weight_g: Prisma.Decimal;
          }>
        >`SELECT id, current_fish_count, total_harvested_count, total_harvested_kg, total_harvested_cost, latest_avg_weight_g FROM fish_batches WHERE id = ${harvest.batch_id} FOR UPDATE`;
        const batch = lockedBatches[0];
        if (batch) {
          const restoredCount = batch.current_fish_count + harvest.fish_count;
          const restoredHarvestedCount = Math.max(0, batch.total_harvested_count - harvest.fish_count);
          const restoredHarvestedKg = round3(
            Math.max(0, Number(batch.total_harvested_kg) - harvestWeight)
          );
          const restoredHarvestedCost = round2(
            Math.max(0, Number(batch.total_harvested_cost) - Number(harvest.cost_allocated))
          );
          const avgWeightG = Number(batch.latest_avg_weight_g || 0);
          const restoredBiomass = round3((restoredCount * avgWeightG) / 1000);

          await tx.fish_batches.update({
            where: { id: harvest.batch_id },
            data: {
              current_fish_count: restoredCount,
              estimated_biomass_kg: new Prisma.Decimal(restoredBiomass.toFixed(3)),
              total_harvested_count: restoredHarvestedCount,
              total_harvested_kg: new Prisma.Decimal(restoredHarvestedKg.toFixed(3)),
              total_harvested_cost: new Prisma.Decimal(restoredHarvestedCost.toFixed(2)),
              status: restoredHarvestedCount > 0 ? "PARTIALLY_HARVESTED" : "ACTIVE",
            },
          });
        }
      }

      await tx.fish_harvests.delete({
        where: { id: harvestId },
      });

      return { harvestNo: harvest.harvest_no };
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "DELETE",
        module: "Fish Farming",
        entityId: String(harvestId),
        description: `Deleted standalone fish harvest ${deletedInfo.harvestNo}`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "মাছের হিসাব রেকর্ড সফলভাবে মুছে ফেলা হয়েছে!",
    });
  } catch (error: unknown) {
    const err = error as Error & { statusCode?: number };
    console.error("Fish Harvest DELETE Error:", error);
    return NextResponse.json(
      { status: "fail", message: err?.message || "মুছে ফেলা যায়নি" },
      { status: err?.statusCode || 500 }
    );
  }
}
