import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { recordStockMovement } from "@/lib/stock-service";
import { recordPartyTransaction } from "@/lib/party-ledger-service";
import {
  recordFinancialTransaction,
  getAccountByPaymentMethod,
  round2,
  parsePositiveIntId,
  parseFinitePositive,
  parseFiniteNonNegative,
  toDhakaDateColumn,
  toDhakaDateString,
} from "@/lib/financial-service";
import { logAudit } from "@/lib/audit-service";
import { calculateAgeInMonthsAndDays } from "@/lib/unit-service";
import {
  getStageAgeConfig,
  DEFAULT_STAGE_AGE_CONFIG,
  StageAgeConfig,
} from "@/lib/age-stage-config";

function round3(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const sign = value < 0 ? -1 : 1;
  const rounded = sign * (Math.round((Math.abs(value) + Number.EPSILON) * 1000) / 1000);
  return Object.is(rounded, -0) ? 0 : rounded;
}

function makeFishDomainError(message: string, statusCode: number): Error {
  const err = new Error(message) as Error & { statusCode?: number };
  err.statusCode = statusCode;
  return err;
}

async function syncLinkedFishProductBiomass(
  tx: Prisma.TransactionClient,
  params: {
    batchId: bigint;
    linkedProductId: bigint | null;
    targetBiomassKg: number;
    avgWeightDisplay?: string;
    referenceNo: string;
    note: string;
    userId: bigint | number;
    dateCol: Date;
  }
) {
  const fishTag = `FISH_BATCH:${params.batchId}`;
  const lockedProds = await tx.$queryRaw<
    Array<{ id: bigint; quantity: string | null; cost_price: string | null }>
  >`SELECT id, quantity, cost_price FROM products WHERE status != 'deleted' AND (surface_finish = ${fishTag} OR (${params.linkedProductId} IS NOT NULL AND id = ${params.linkedProductId})) ORDER BY id ASC FOR UPDATE`;

  if (lockedProds.length === 0) return;

  const fishBu = await tx.business_units.findUnique({ where: { code: "FISH" } });
  const targetQty = round3(Math.max(0, params.targetBiomassKg));

  for (const prod of lockedProds) {
    const curQty = round3(parseFloat(prod.quantity || "0") || 0);
    const diff = round3(targetQty - curQty);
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
          referenceNo: params.referenceNo,
          date: params.dateCol,
          note: params.note,
          userId: params.userId,
        },
        tx
      );
    }
    if (params.avgWeightDisplay) {
      await tx.products.update({
        where: { id: prod.id },
        data: { door_side: params.avgWeightDisplay },
      });
    }
  }
}

export interface CreateFishBatchParams {
  pondId: bigint | number;
  speciesId: bigint | number;
  productId?: bigint | number | null;
  supplierId?: bigint | number | null;
  fingerlingCount: number;
  fingerlingUnitCost: number;
  paidAmount?: number;
  paymentMethod?: string;
  stockingDate?: Date;
  note?: string | null;
  userId: bigint | number;
}

export interface RecordMortalityParams {
  batchId: bigint | number;
  mortalityCount: number;
  date?: Date;
  reason?: string | null;
  userId: bigint | number;
}

export interface RecordGrowthSampleParams {
  batchId: bigint | number;
  sampleCount: number;
  sampleWeightKg: number;
  date?: Date;
  note?: string | null;
  userId: bigint | number;
}

export interface RecordHarvestParams {
  batchId: bigint | number;
  productId: bigint | number;
  harvestType: "PARTIAL" | "FINAL";
  fishCount: number;
  totalWeightKg: number;
  date?: Date;
  note?: string | null;
  userId: bigint | number;
}

export interface RecordFishSaleParams {
  customerId: bigint | number;
  productId: bigint | number;
  kg: number;
  sellingPricePerKg: number;
  paidAmount?: number;
  paymentMethod?: string;
  date?: Date;
  note?: string | null;
  userId: bigint | number;
}

function generateBatchNo(pondId: bigint | number): string {
  const d = new Date();
  const dateStr = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}`;
  const suffix = Math.floor(100 + Math.random() * 900);
  return `BATCH-P${pondId}-${dateStr}-${suffix}`;
}

function generateHarvestNo(): string {
  const d = new Date();
  const dateStr = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `HRV-${dateStr}-${suffix}`;
}

/**
 * 1. Fingerling Stocking & Batch Creation
 */
export async function createFishBatch(params: CreateFishBatchParams) {
  const pId = BigInt(params.pondId);
  const sId = BigInt(params.speciesId);
  const count = Math.max(0, Math.floor(Number(params.fingerlingCount || 0)));
  const unitCost = Math.max(0, Number(params.fingerlingUnitCost || 0));
  const totalCost = count * unitCost;
  const stockDate = params.stockingDate || new Date();

  if (count <= 0) {
    throw new Error("পোনা মাছের সংখ্যা অবশ্যই ০-এর বেশি হতে হবে (Fingerling count must be greater than 0)");
  }

  const batchCode = generateBatchNo(pId);

  return prisma.$transaction(async (tx) => {
    const pond = await tx.fish_ponds.findUnique({ where: { id: pId } });
    if (!pond) throw new Error("পুকুর পাওয়া যায়নি (Pond not found)");

    const species = await tx.fish_species.findUnique({ where: { id: sId } });
    if (!species) throw new Error("মাছের প্রজাতি পাওয়া যায়নি (Fish species not found)");

    const batch = await tx.fish_batches.create({
      data: {
        batch_no: batchCode,
        pond_id: pId,
        species_id: sId,
        product_id: params.productId ? BigInt(params.productId) : null,
        stocking_date: stockDate,
        fingerling_count: count,
        fingerling_unit_cost: new Prisma.Decimal(unitCost.toFixed(2)),
        fingerling_total_cost: new Prisma.Decimal(totalCost.toFixed(2)),
        current_fish_count: count,
        total_mortality_count: 0,
        latest_avg_weight_g: new Prisma.Decimal("0.00"),
        estimated_biomass_kg: new Prisma.Decimal("0.000"),
        accumulated_feed_cost: new Prisma.Decimal("0.00"),
        accumulated_other_expenses: new Prisma.Decimal("0.00"),
        total_harvested_count: 0,
        total_harvested_kg: new Prisma.Decimal("0.000"),
        total_harvested_cost: new Prisma.Decimal("0.00"),
        status: "ACTIVE",
        note: params.note || null,
        user_id: BigInt(params.userId),
      },
    });

    // Supplier Ledger Integration
    if (params.supplierId) {
      const suppId = BigInt(params.supplierId);
      const supplier = await tx.suppliers.findUnique({ where: { id: suppId } });
      if (supplier) {
        const fishBu = await tx.business_units.findUnique({ where: { code: "FISH" } });

        // 1. Credit supplier liability for total fingerling purchase
        await recordPartyTransaction(
          {
            partyType: "SUPPLIER",
            supplierId: suppId,
            businessUnitId: fishBu?.id || null,
            transactionType: "INVOICE",
            referenceType: "PURCHASE",
            referenceId: batch.id,
            referenceNo: batchCode,
            credit: totalCost,
            date: stockDate,
            note: `Fingerling Purchase: ${count} pcs @ ৳${unitCost} for ${pond.pond_name}`,
            userId: params.userId,
          },
          tx
        );

        // 2. If initial payment made, debit supplier and record financial outflow
        const paid = Math.max(0, Number(params.paidAmount || 0));
        if (paid > 0) {
          await recordPartyTransaction(
            {
              partyType: "SUPPLIER",
              supplierId: suppId,
              businessUnitId: fishBu?.id || null,
              transactionType: "PAYMENT",
              referenceType: "PURCHASE_PAYMENT",
              referenceId: batch.id,
              referenceNo: batchCode,
              debit: paid,
              date: stockDate,
              note: `Payment for fingerling batch ${batchCode} to ${supplier.name}`,
              userId: params.userId,
            },
            tx
          );

          const finAcc = await getAccountByPaymentMethod(params.paymentMethod, tx);
          if (finAcc) {
            await recordFinancialTransaction(
              {
                accountId: finAcc.id,
                businessUnitId: fishBu?.id || null,
                transactionType: "OUTFLOW",
                amount: paid,
                referenceType: "PURCHASE_PAYMENT",
                referenceNo: batchCode,
                date: stockDate,
                note: `Payment for fingerling batch ${batchCode} to ${supplier.name}`,
                userId: params.userId,
              },
              tx
            );
          }
        }
      }
    }

    await logAudit(
      {
        userId: params.userId,
        action: "CREATE",
        entityType: "FISH_BATCH",
        entityId: String(batch.id),
        newValues: { batch_no: batchCode, count, unit_cost: unitCost, total_cost: totalCost },
      },
      tx
    );

    return {
      success: true,
      batchId: batch.id,
      batchNo: batchCode,
      fingerlingCount: count,
      totalCost,
      currentFishCount: count,
    };
  });
}

/**
 * 2. Record Fish Mortality atomically with FOR UPDATE lock + linked FISH_BATCH product sync
 */
export async function recordMortality(params: RecordMortalityParams) {
  const bId = parsePositiveIntId(params.batchId);
  const rawDead = parseFinitePositive(params.mortalityCount);
  if (!bId) {
    throw makeFishDomainError("সঠিক মাছের ব্যাচ আইডি প্রদান করুন", 400);
  }
  if (rawDead === null || !Number.isInteger(rawDead) || rawDead <= 0) {
    throw makeFishDomainError("মৃত মাছের সংখ্যা অবশ্যই ০-এর বেশি পূর্ণ সংখ্যা হতে হবে", 400);
  }
  const deadCount = Math.floor(rawDead);
  const mortDateCol = toDhakaDateColumn(params.date);

  return prisma.$transaction(async (tx) => {
    const lockedBatches = await tx.$queryRaw<
      Array<{
        id: bigint;
        batch_no: string;
        product_id: bigint | null;
        current_fish_count: number;
        total_mortality_count: number;
        latest_avg_weight_g: Prisma.Decimal;
      }>
    >`SELECT id, batch_no, product_id, current_fish_count, total_mortality_count, latest_avg_weight_g FROM fish_batches WHERE id = ${bId} FOR UPDATE`;
    const batch = lockedBatches[0];
    if (!batch) {
      throw makeFishDomainError("ব্যাচ পাওয়া যায়নি (Batch not found)", 404);
    }

    if (deadCount > batch.current_fish_count) {
      throw makeFishDomainError(
        `মৃত মাছের সংখ্যা বর্তমান মাছের চেয়ে বেশি হতে পারে না। বর্তমান সংখ্যা: ${batch.current_fish_count}, প্রদানকৃত: ${deadCount}`,
        400
      );
    }

    const newCurrentCount = batch.current_fish_count - deadCount;
    const newTotalMortality = batch.total_mortality_count + deadCount;
    const avgWeightG = Number(batch.latest_avg_weight_g || 0);
    const newEstimatedBiomass = round3((newCurrentCount * avgWeightG) / 1000);

    await tx.fish_mortalities.create({
      data: {
        batch_id: bId,
        mortality_count: deadCount,
        date: mortDateCol,
        reason: params.reason || null,
        user_id: BigInt(params.userId),
      },
    });

    await tx.fish_batches.update({
      where: { id: bId },
      data: {
        current_fish_count: newCurrentCount,
        total_mortality_count: newTotalMortality,
        estimated_biomass_kg: new Prisma.Decimal(newEstimatedBiomass.toFixed(3)),
      },
    });

    await syncLinkedFishProductBiomass(tx, {
      batchId: bId,
      linkedProductId: batch.product_id,
      targetBiomassKg: newEstimatedBiomass,
      referenceNo: `FMORT-${batch.batch_no}`,
      note: `Fish mortality adjustment (-${deadCount} fish) on ${batch.batch_no}`,
      userId: params.userId,
      dateCol: mortDateCol,
    });

    return {
      success: true,
      mortalityCount: deadCount,
      remainingCount: newCurrentCount,
      estimatedBiomassKg: newEstimatedBiomass,
    };
  });
}

/**
 * 3. Growth Sampling & Estimated Live Biomass Calculation (with FOR UPDATE lock + product sync)
 */
export async function recordGrowthSample(params: RecordGrowthSampleParams) {
  const bId = parsePositiveIntId(params.batchId);
  const rawSampleCount = parseFinitePositive(params.sampleCount);
  const rawSampleWeightKg = parseFinitePositive(params.sampleWeightKg);
  if (!bId) {
    throw makeFishDomainError("সঠিক মাছের ব্যাচ আইডি প্রদান করুন", 400);
  }
  if (rawSampleCount === null || !Number.isInteger(rawSampleCount) || rawSampleCount <= 0) {
    throw makeFishDomainError("স্যাম্পল মাছের সংখ্যা অবশ্যই ০-এর বেশি পূর্ণ সংখ্যা হতে হবে", 400);
  }
  if (rawSampleWeightKg === null) {
    throw makeFishDomainError("স্যাম্পলের মোট ওজন (কেজি) অবশ্যই ০-এর বেশি হতে হবে", 400);
  }

  const sampleCount = Math.floor(rawSampleCount);
  const sampleWeightKg = round3(rawSampleWeightKg);
  const sampleDateCol = toDhakaDateColumn(params.date);

  return prisma.$transaction(async (tx) => {
    const lockedBatches = await tx.$queryRaw<
      Array<{
        id: bigint;
        batch_no: string;
        product_id: bigint | null;
        current_fish_count: number;
        note: string | null;
      }>
    >`SELECT id, batch_no, product_id, current_fish_count, note FROM fish_batches WHERE id = ${bId} FOR UPDATE`;
    const batch = lockedBatches[0];
    if (!batch) {
      throw makeFishDomainError("ব্যাচ পাওয়া যায়নি", 404);
    }

    const avgWeightG = round2((sampleWeightKg / sampleCount) * 1000);
    const estimatedBiomassKg = round3((batch.current_fish_count * avgWeightG) / 1000);
    const existingMeta = parseFishBatchNoteMetadata(batch.note);
    const updatedNote = [
      existingMeta.cleanNote,
      existingMeta.initWeightStr ? `ওজন: ${existingMeta.initWeightStr}g` : "",
      `সমন্বিত_ওজন: ${Math.round(avgWeightG)}g`,
    ]
      .filter(Boolean)
      .join(" | ");

    await tx.fish_samplings.create({
      data: {
        batch_id: bId,
        sample_date: sampleDateCol,
        sample_count: sampleCount,
        sample_weight_kg: new Prisma.Decimal(sampleWeightKg.toFixed(3)),
        avg_weight_g: new Prisma.Decimal(avgWeightG.toFixed(2)),
        estimated_biomass_kg: new Prisma.Decimal(estimatedBiomassKg.toFixed(3)),
        note: params.note || null,
        user_id: BigInt(params.userId),
      },
    });

    await tx.fish_batches.update({
      where: { id: bId },
      data: {
        latest_avg_weight_g: new Prisma.Decimal(avgWeightG.toFixed(2)),
        estimated_biomass_kg: new Prisma.Decimal(estimatedBiomassKg.toFixed(3)),
        note: updatedNote || null,
      },
    });

    const avgDisplay =
      avgWeightG >= 1000
        ? `${(avgWeightG / 1000).toFixed(2)} কেজি`
        : `${Math.round(avgWeightG)} গ্রাম`;

    await syncLinkedFishProductBiomass(tx, {
      batchId: bId,
      linkedProductId: batch.product_id,
      targetBiomassKg: estimatedBiomassKg,
      avgWeightDisplay: avgDisplay,
      referenceNo: `FSAMP-${batch.batch_no}`,
      note: `Growth sampling sync (avg ${Math.round(avgWeightG)}g) on ${batch.batch_no}`,
      userId: params.userId,
      dateCol: sampleDateCol,
    });

    return {
      success: true,
      sampleCount,
      sampleWeightKg,
      avgWeightG,
      currentFishCount: batch.current_fish_count,
      estimatedBiomassKg,
    };
  });
}

/**
 * 4. Partial & Final Harvesting Engine
 * Deducts fish from pond, allocates cost, and creates saleable inventory stock exactly once.
 */
export async function recordHarvest(params: RecordHarvestParams) {
  const bId = parsePositiveIntId(params.batchId);
  const prodId = parsePositiveIntId(params.productId);
  const rawFishCount = parseFinitePositive(params.fishCount);
  const rawWeightKg = parseFinitePositive(params.totalWeightKg);

  if (!bId || !prodId) {
    throw makeFishDomainError("সঠিক ব্যাচ ও বিক্রয়যোগ্য পণ্যের আইডি প্রদান করুন", 400);
  }
  if (rawFishCount === null || !Number.isInteger(rawFishCount) || rawFishCount <= 0) {
    throw makeFishDomainError("আহরণের মাছের সংখ্যা অবশ্যই ০-এর বেশি পূর্ণ সংখ্যা হতে হবে", 400);
  }
  if (rawWeightKg === null) {
    throw makeFishDomainError("আহরণের মোট ওজন (কেজি) অবশ্যই ০-এর বেশি হতে হবে", 400);
  }

  const fishCount = Math.floor(rawFishCount);
  const totalWeightKg = round3(rawWeightKg);
  const harvestType = params.harvestType || "PARTIAL";
  const hrvDateCol = toDhakaDateColumn(params.date);
  const harvestCode = generateHarvestNo();

  return prisma.$transaction(async (tx) => {
    const lockedBatches = await tx.$queryRaw<
      Array<{
        id: bigint;
        current_fish_count: number;
        total_harvested_count: number;
        total_harvested_kg: Prisma.Decimal;
        total_harvested_cost: Prisma.Decimal;
        fingerling_total_cost: Prisma.Decimal;
        accumulated_feed_cost: Prisma.Decimal;
        accumulated_other_expenses: Prisma.Decimal;
        latest_avg_weight_g: Prisma.Decimal;
      }>
    >`SELECT id, current_fish_count, total_harvested_count, total_harvested_kg, total_harvested_cost, fingerling_total_cost, accumulated_feed_cost, accumulated_other_expenses, latest_avg_weight_g FROM fish_batches WHERE id = ${bId} FOR UPDATE`;
    const batch = lockedBatches[0];
    if (!batch) {
      throw makeFishDomainError("ব্যাচ পাওয়া যায়নি", 404);
    }

    if (fishCount > batch.current_fish_count) {
      throw makeFishDomainError(
        `আহরণের সংখ্যা বর্তমান মাছের চেয়ে বেশি হতে পারে না। বর্তমান মাছ: ${batch.current_fish_count}, চাওয়া হয়েছে: ${fishCount}`,
        400
      );
    }

    const fishBu = await tx.business_units.findUnique({ where: { code: "FISH" } });

    // Cost Allocation Calculation
    const totalBatchCost = round2(
      Number(batch.fingerling_total_cost) +
        Number(batch.accumulated_feed_cost) +
        Number(batch.accumulated_other_expenses)
    );

    const remainingBatchCostBefore = round2(Math.max(0, totalBatchCost - Number(batch.total_harvested_cost)));

    const newCurrentCount = batch.current_fish_count - fishCount;
    const isCompleted = harvestType === "FINAL" || newCurrentCount === 0;

    let costAllocated: number;
    if (isCompleted) {
      costAllocated = remainingBatchCostBefore;
    } else {
      const proportion = batch.current_fish_count > 0 ? fishCount / batch.current_fish_count : 1;
      costAllocated = round2(remainingBatchCostBefore * proportion);
    }

    const costPerKg = totalWeightKg > 0 ? round2(costAllocated / totalWeightKg) : 0;
    const avgWeightKg = fishCount > 0 ? round3(totalWeightKg / fishCount) : 0;

    // 1. Record in fish_harvests table
    const harvestRecord = await tx.fish_harvests.create({
      data: {
        harvest_no: harvestCode,
        batch_id: bId,
        product_id: prodId,
        harvest_type: harvestType,
        fish_count: fishCount,
        total_weight_kg: new Prisma.Decimal(totalWeightKg.toFixed(3)),
        avg_weight_kg: new Prisma.Decimal(avgWeightKg.toFixed(3)),
        cost_allocated: new Prisma.Decimal(costAllocated.toFixed(2)),
        cost_per_kg: new Prisma.Decimal(costPerKg.toFixed(2)),
        date: hrvDateCol,
        note: params.note || null,
        user_id: BigInt(params.userId),
      },
    });

    // 2. Inward saleable fish stock EXACTLY ONCE
    const stockRes = await recordStockMovement(
      {
        productId: prodId,
        businessUnitId: fishBu?.id,
        movementType: "HARVEST_INWARD",
        quantity: totalWeightKg,
        unitPrice: costPerKg,
        referenceType: "HARVEST",
        referenceId: harvestRecord.id,
        referenceNo: harvestCode,
        date: hrvDateCol,
        note: `Fish Harvest ${harvestCode}: ${totalWeightKg} kg (${fishCount} pcs, avg ${avgWeightKg.toFixed(2)} kg/pc) @ ৳${costPerKg.toFixed(2)}/kg`,
        userId: params.userId,
      },
      tx
    );

    // Update product cost price
    await tx.products.update({
      where: { id: prodId },
      data: {
        cost_price: costPerKg.toFixed(2),
      },
    });

    // 3. Update fish batch
    const newTotalHarvestedCount = batch.total_harvested_count + fishCount;
    const newTotalHarvestedKg = round3(Number(batch.total_harvested_kg) + totalWeightKg);
    const newTotalHarvestedCost = round2(Number(batch.total_harvested_cost) + costAllocated);
    const avgWeightG = Number(batch.latest_avg_weight_g || 0);
    const newEstimatedBiomass = round3((newCurrentCount * avgWeightG) / 1000);
    const remainingBatchValuation = round2(totalBatchCost - newTotalHarvestedCost);

    await tx.fish_batches.update({
      where: { id: bId },
      data: {
        current_fish_count: newCurrentCount,
        total_harvested_count: newTotalHarvestedCount,
        total_harvested_kg: new Prisma.Decimal(newTotalHarvestedKg.toFixed(3)),
        total_harvested_cost: new Prisma.Decimal(newTotalHarvestedCost.toFixed(2)),
        estimated_biomass_kg: new Prisma.Decimal(newEstimatedBiomass.toFixed(3)),
        status: isCompleted ? "COMPLETED" : "PARTIALLY_HARVESTED",
      },
    });

    // Audit Log
    await logAudit(
      {
        userId: params.userId,
        action: "CREATE",
        entityType: "FISH_HARVEST",
        entityId: String(harvestRecord.id),
        newValues: {
          harvest_no: harvestCode,
          fish_count: fishCount,
          weight_kg: totalWeightKg,
          cost_allocated: costAllocated,
          cost_per_kg: costPerKg,
        },
      },
      tx
    );

    return {
      success: true,
      harvestId: harvestRecord.id,
      harvestNo: harvestCode,
      harvestType,
      fishCount,
      totalWeightKg,
      costAllocated,
      costPerKg,
      remainingFishCount: newCurrentCount,
      remainingBatchValuation,
      saleableStockKg: stockRes.newStock,
      isCompleted,
    };
  });
}

/**
 * 5. Commercial Fish Sale in KG
 */
export async function recordFishSale(params: RecordFishSaleParams) {
  const prodId = BigInt(params.productId);
  const custId = BigInt(params.customerId);
  const kg = Math.max(0, Number(params.kg || 0));
  const pricePerKg = Number(params.sellingPricePerKg || 0);
  const totalSaleAmount = kg * pricePerKg;
  const paidNum = Math.max(0, Number(params.paidAmount || 0));
  const dueNum = Math.max(0, totalSaleAmount - paidNum);
  const saleDate = params.date || new Date();

  if (kg <= 0 || pricePerKg <= 0) {
    throw new Error("মাছের ওজন এবং প্রতি কেজির বিক্রয় মূল্য উভয়ই ০-এর বেশি হতে হবে");
  }

  return prisma.$transaction(async (tx) => {
    const fishBu = await tx.business_units.findUnique({ where: { code: "FISH" } });

    // 1. Deduct exact KG from saleable fish product stock
    const stockRes = await recordStockMovement(
      {
        productId: prodId,
        businessUnitId: fishBu?.id,
        movementType: "SALE_OUTWARD",
        quantity: kg,
        unitPrice: pricePerKg,
        referenceType: "ORDER",
        date: saleDate,
        note: `Fish Sale: ${kg} kg @ ৳${pricePerKg}/kg`,
        userId: params.userId,
      },
      tx
    );

    // 2. Customer Ledger
    await recordPartyTransaction(
      {
        partyType: "CUSTOMER",
        customerId: custId,
        businessUnitId: fishBu?.id,
        transactionType: "INVOICE",
        referenceType: "ORDER",
        debit: totalSaleAmount,
        credit: paidNum,
        date: saleDate,
        note: `Fish Sale: ${kg} kg @ ৳${pricePerKg}`,
        userId: params.userId,
      },
      tx
    );

    // 3. Financial Inflow if paid
    if (paidNum > 0) {
      const financialAccount = await getAccountByPaymentMethod(params.paymentMethod, tx);
      if (financialAccount) {
        await recordFinancialTransaction(
          {
            accountId: financialAccount.id,
            businessUnitId: fishBu?.id,
            transactionType: "INFLOW",
            amount: paidNum,
            referenceType: "SALE_PAYMENT",
            date: saleDate,
            note: `Payment for Fish Sale (${params.paymentMethod || "Cash"})`,
            userId: params.userId,
          },
          tx
        );
      }
    }

    return {
      success: true,
      kgSold: kg,
      sellingPricePerKg: pricePerKg,
      totalSaleAmount,
      paidAmount: paidNum,
      dueAmount: dueNum,
      remainingStockKg: stockRes.newStock,
    };
  });
}

/**
 * 6. Fish Farming Dashboard & Profitability Summary
 */
function sanitizeFishPondName(name: string | null | undefined): string {
  if (!name) return "";
  if (name.includes("à¦") || name.includes("à§") || /[\u00C0-\u00FF]/.test(name)) {
    if (name.includes("১") || name.includes("উত্তর") || name.includes("1") || name.includes("à§§")) {
      return "পুকুর ১ (উত্তর বাণিজ্যিক লেক)";
    }
    if (name.includes("২") || name.includes("দক্ষিণ") || name.includes("2") || name.includes("à§¨")) {
      return "পুকুর ২ (দক্ষিণ তেলাপিয়া গ্রোথ পুকুর)";
    }
  }
  return name;
}

/**
 * Helper: Parse note metadata & compute 3-stage age + dynamic weight for Fish Batches
 * Stage 1 (< 45 days): পোনা মাছ (Fingerling)
 * Stage 2 (45 - 119 days): মাঝারি মাছ (Medium / Grower)
 * Stage 3 (>= 120 days): বড় মাছ (Large / Adult — Medium becomes 0)
 */
export function parseFishBatchNoteMetadata(note?: string | null) {
  const raw = note || "";
  let initWeightStr = "";
  let manualWeightStr = "";
  const cleanParts: string[] = [];

  raw.split("|").forEach((part) => {
    const trimmed = part.trim();
    if (!trimmed) return;
    if (trimmed.startsWith("ওজন:")) {
      initWeightStr = trimmed.replace("ওজন:", "").replace(/g$/i, "").trim();
    } else if (trimmed.startsWith("সমন্বিত_ওজন:")) {
      manualWeightStr = trimmed.replace("সমন্বিত_ওজন:", "").replace(/g$/i, "").trim();
    } else {
      cleanParts.push(trimmed);
    }
  });

  const initMatch = initWeightStr.match(/[\d.]+/);
  const initWeightNum = initMatch ? parseFloat(initMatch[0]) : 0;
  const manualMatch = manualWeightStr.match(/[\d.]+/);
  const manualWeightNum = manualMatch ? parseFloat(manualMatch[0]) : 0;

  return {
    initWeightStr,
    initWeightNum,
    manualWeightStr,
    manualWeightNum,
    cleanNote: cleanParts.filter(Boolean).join(" | "),
  };
}

export function computeThreeStageFishMetrics(
  totalDays: number,
  currentFishCount: number,
  initWeightNum?: number,
  manualWeightNum?: number,
  stageConfig?: StageAgeConfig
) {
  const safeDays = Math.max(0, totalDays);
  const fish = Math.max(0, currentFishCount);
  const s1Max = stageConfig?.stage1MaxDays ?? DEFAULT_STAGE_AGE_CONFIG.stage1MaxDays;
  const s2Max = stageConfig?.stage2MaxDays ?? DEFAULT_STAGE_AGE_CONFIG.stage2MaxDays;
  const stage2Span = Math.max(1, s2Max - s1Max);

  let age_stage: 1 | 2 | 3 = 1;
  let age_stage_label = "১ম ধাপ (পোনা)";
  let pona_fish = 0;
  let medium_fish = 0;
  let large_fish = 0;
  let estGrams = 20;

  if (safeDays <= s1Max) {
    age_stage = 1;
    age_stage_label = "১ম ধাপ (পোনা)";
    pona_fish = fish;
    const baseG = initWeightNum && initWeightNum > 0 && initWeightNum < 200 ? initWeightNum : 20;
    estGrams =
      stageConfig?.customWeightsEnabled && stageConfig.stage1WeightG > 0
        ? Math.round(stageConfig.stage1WeightG)
        : Math.round(baseG + safeDays * ((190 - baseG) / Math.max(1, s1Max + 1)));
  } else if (safeDays <= s2Max) {
    age_stage = 2;
    age_stage_label = "২য় ধাপ (মাঝারি)";
    medium_fish = fish;
    estGrams =
      stageConfig?.customWeightsEnabled && stageConfig.stage2WeightG > 0
        ? Math.round(stageConfig.stage2WeightG)
        : Math.round(250 + ((safeDays - (s1Max + 1)) / stage2Span) * 600);
  } else {
    age_stage = 3;
    age_stage_label = "৩য় ধাপ (বড় মাছ)";
    large_fish = fish;
    const estKg = Math.min(2.2, 1.05 + ((safeDays - (s2Max + 1)) / 150) * 1.15);
    estGrams =
      stageConfig?.customWeightsEnabled && stageConfig.stage3WeightG > 0
        ? Math.round(stageConfig.stage3WeightG)
        : Math.round(estKg * 1000);
  }

  if (manualWeightNum && manualWeightNum > 0) {
    estGrams = Math.round(manualWeightNum);
  }

  const avg_weight_display =
    estGrams >= 1000 ? `${(estGrams / 1000).toFixed(2)} কেজি` : `${estGrams} গ্রাম`;
  const dynamic_biomass_kg = parseFloat(((fish * estGrams) / 1000).toFixed(2));

  return {
    age_stage,
    age_stage_label,
    pona_fish,
    medium_fish,
    large_fish,
    avg_weight_g: estGrams,
    avg_weight_display,
    dynamic_biomass_kg,
  };
}

export async function getFishFarmingDashboardData() {
  const [ponds, species, batches, allFishHarvests, fishSaleMovements, saleableFishProducts, allPondExpenses, batchExpenseAuditLogs, fishStageConfig] = await Promise.all([
    prisma.fish_ponds.findMany({
      orderBy: { id: "desc" },
      include: {
        fish_batches: {
          include: { fish_species: true },
        },
      },
    }),
    prisma.fish_species.findMany({ orderBy: { species_name: "asc" } }),
    prisma.fish_batches.findMany({
      orderBy: { id: "desc" },
      include: {
        fish_ponds: true,
        fish_species: true,
        products: true,
      },
    }),
    prisma.fish_harvests.findMany({
      orderBy: { id: "desc" },
      include: {
        fish_batches: {
          include: { fish_ponds: true, fish_species: true },
        },
        products: true,
      },
    }),
    prisma.stock_movements.findMany({
      where: {
        movement_type: "SALE_OUTWARD",
        OR: [
          { note: { contains: "[FISH_BATCH:" } },
          { products: { surface_finish: { startsWith: "FISH_BATCH:" } } },
        ],
      },
      orderBy: { id: "desc" },
      include: {
        products: {
          select: {
            id: true,
            product_name: true,
            surface_finish: true,
            grade: true,
          },
        },
      },
    }),
    prisma.products.findMany({
      where: {
        status: "active",
        OR: [
          { surface_finish: { startsWith: "FISH_BATCH:" } },
          { product_name: { contains: "Fish" } },
          { product_name: { contains: "মাছ" } },
          { product_name: { contains: "পাঙ্গাশ" } },
          { product_name: { contains: "তেলাপিয়া" } },
          { product_name: { contains: "রুই" } },
          { product_name: { contains: "কাতলা" } },
        ],
      },
    }),
    prisma.expenses.findMany({
      where: {
        OR: [
          { expense_details: { contains: "[POND:" } },
          { expense_details: { contains: "পুকুর:" } },
        ],
      },
      orderBy: { id: "desc" },
      include: {
        expense_types: true,
        users_expenses_user_idTousers: { select: { name: true } },
      },
    }),
    prisma.audit_logs.findMany({
      where: {
        entity_type: "FISH_BATCH",
        action: "UPDATE",
      },
      orderBy: { id: "desc" },
    }),
    getStageAgeConfig("FISH"),
  ]);

  const batchById = new Map<number, (typeof batches)[number]>();
  const batchMetricsById = new Map<number, ReturnType<typeof computeThreeStageFishMetrics>>();
  for (const b of batches) {
    const bId = Number(b.id);
    batchById.set(bId, b);
    const age = calculateAgeInMonthsAndDays(b.stocking_date, new Date());
    const noteMeta = parseFishBatchNoteMetadata(b.note);
    batchMetricsById.set(
      bId,
      computeThreeStageFishMetrics(age.totalDays, b.current_fish_count, noteMeta.initWeightNum, noteMeta.manualWeightNum, fishStageConfig)
    );
  }

  const soldHarvests = allFishHarvests.filter(
    (h) =>
      h.harvest_no.startsWith("ORD-") ||
      (h.note || "").includes("বিক্রয় মেমো") ||
      (h.note || "").includes("[FISH_SALE_META:")
  );

  // Build structured fish_records for the simplified মাছের হিসাব ledger table
  const parseFishSaleMeta = (note?: string | null) => {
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
  };

  // Resolve linked orders & customers for fish_records (enables clickable memo, customer profile link & live due collect!)
  const candidateOrderNos = new Set<string>();
  const candidateOrderIds = new Set<bigint>();
  for (const h of allFishHarvests) {
    const meta = parseFishSaleMeta(h.note);
    if (meta?.order_id && !isNaN(Number(meta.order_id))) {
      candidateOrderIds.add(BigInt(meta.order_id));
    }
    if (h.harvest_no) {
      candidateOrderNos.add(h.harvest_no);
      const baseNo = h.harvest_no.replace(/-\d+$/, "");
      if (baseNo && baseNo !== h.harvest_no) candidateOrderNos.add(baseNo);
    }
  }

  const linkedOrders =
    candidateOrderNos.size > 0 || candidateOrderIds.size > 0
      ? await prisma.orders.findMany({
          where: {
            OR: [
              ...(candidateOrderNos.size > 0 ? [{ order_no: { in: Array.from(candidateOrderNos) } }] : []),
              ...(candidateOrderIds.size > 0 ? [{ id: { in: Array.from(candidateOrderIds) } }] : []),
            ],
          },
          select: {
            id: true,
            order_no: true,
            customer_id: true,
            paid_amount: true,
            due_amount: true,
            customers: {
              select: {
                id: true,
                customer_name: true,
                mobile: true,
                previous_due_amount: true,
              },
            },
          },
        })
      : [];

  const orderByNo = new Map<string, (typeof linkedOrders)[number]>();
  const orderById = new Map<number, (typeof linkedOrders)[number]>();
  for (const o of linkedOrders) {
    if (o.order_no) orderByNo.set(o.order_no, o);
    orderById.set(Number(o.id), o);
  }

  const fishRecords = allFishHarvests.map((h) => {
    const meta = parseFishSaleMeta(h.note);
    const totalWeightKg = Number(meta?.kg_equivalent ?? h.total_weight_kg ?? 0);
    const monEquivalent = Number(
      meta?.mon_equivalent ?? (totalWeightKg > 0 ? Number((totalWeightKg / 40).toFixed(3)) : 0)
    );
    const unit = String(meta?.unit || (totalWeightKg > 0 ? "Kg" : "Piece"));
    const qty = Number(
      meta?.qty ?? (totalWeightKg > 0 ? totalWeightKg : h.fish_count || 0)
    );
    const rate = Number(meta?.rate ?? h.cost_per_kg ?? 0);
    const totalAmount = Number(
      meta?.total_amount ?? (Number(h.cost_allocated || 0) || Number((qty * rate).toFixed(2)))
    );

    const rawNote = h.note || "";
    const cleanFallbackNote = rawNote.replace(/\[FISH_SALE_META:[\s\S]*\]/, "").trim();

    const baseNo = h.harvest_no ? h.harvest_no.replace(/-\d+$/, "") : "";
    const matchedOrder =
      (meta?.order_id ? orderById.get(Number(meta.order_id)) : undefined) ||
      orderByNo.get(h.harvest_no) ||
      (baseNo ? orderByNo.get(baseNo) : undefined);

    const orderDue = matchedOrder ? Number(Number(matchedOrder.due_amount || 0).toFixed(2)) : 0;
    const customerTotalDue = matchedOrder?.customers
      ? Number((parseFloat(matchedOrder.customers.previous_due_amount || "0") || 0).toFixed(2))
      : 0;

    return {
      id: Number(h.id),
      harvest_no: h.harvest_no,
      order_id: matchedOrder ? Number(matchedOrder.id) : null,
      order_no: matchedOrder?.order_no || null,
      customer_id: matchedOrder?.customers ? Number(matchedOrder.customers.id) : null,
      customer_name: String(
        matchedOrder?.customers?.customer_name || meta?.customer_name || "নগদ কাস্টমার"
      ),
      customer_mobile: String(matchedOrder?.customers?.mobile || ""),
      due_amount: orderDue,
      customer_total_due: customerTotalDue,
      date: toDhakaDateString(h.date),
      fish_name: String(
        meta?.fish_name || h.fish_batches?.fish_species?.species_name || h.products?.product_name || "মাছ"
      ),
      pond_name: sanitizeFishPondName(
        String(meta?.pond_name || h.fish_batches?.fish_ponds?.pond_name || "সাধারণ পুকুর")
      ),
      age: String(meta?.age || "—"),
      weight: String(
        meta?.weight ||
          (Number(h.avg_weight_kg || 0) > 0 ? `${Number(h.avg_weight_kg).toFixed(2)} কেজি` : "—")
      ),
      qty,
      unit,
      kg_equivalent: Number(totalWeightKg.toFixed(3)),
      mon_equivalent: Number(monEquivalent.toFixed(3)),
      fish_count: Number(h.fish_count || 0),
      rate: Number(rate.toFixed(2)),
      total_amount: Number(totalAmount.toFixed(2)),
      note: String(meta?.note ?? cleanFallbackNote),
      is_manual_sale: Boolean(meta),
    };
  });

  // Build unified sold-fish & standalone harvest list across full history
  const recordedHarvestOrderKeys = new Set<string>();
  const unifiedSoldHarvests: Array<{
    id: number;
    batch_id: number;
    harvest_no: string;
    pond_name: string;
    species_name: string;
    product_name: string;
    harvest_type: string;
    fish_count: number;
    total_weight_kg: number;
    avg_weight_kg: number;
    cost_per_kg: number;
    cost_allocated: number;
    date: string;
    stage: "MEDIUM" | "LARGE";
    note: string | null;
    is_legacy_sale?: boolean;
    is_manual_sale?: boolean;
  }> = [];

  for (const h of allFishHarvests) {
    const baseOrderNo = h.harvest_no.replace(/-\d+$/, "");
    recordedHarvestOrderKeys.add(`${h.harvest_no}:${Number(h.batch_id)}`);
    recordedHarvestOrderKeys.add(`${baseOrderNo}:${Number(h.batch_id)}`);

    const noteStr = h.note || "";
    const isManualSale = Boolean(parseFishSaleMeta(noteStr));
    const isSoldOrder =
      h.harvest_no.startsWith("ORD-") ||
      noteStr.includes("বিক্রয় মেমো") ||
      isManualSale;
    const isStandaloneHarvest = !isSoldOrder;

    // Preserve previous behavior for harvest listing (standalone HRV-* + batch sales) while excluding manual sales revenue from cost KPIs
    if (!isSoldOrder && !isStandaloneHarvest) continue;

    const stageMatch = noteStr.match(/\[STAGE:(MEDIUM|LARGE)\]/);
    const stage: "MEDIUM" | "LARGE" = stageMatch
      ? (stageMatch[1] as "MEDIUM" | "LARGE")
      : (h.products?.product_name || "").includes("মাঝারি")
      ? "MEDIUM"
      : "LARGE";

    unifiedSoldHarvests.push({
      id: Number(h.id),
      batch_id: Number(h.batch_id),
      harvest_no: h.harvest_no,
      pond_name: sanitizeFishPondName(h.fish_batches.fish_ponds.pond_name),
      species_name: h.fish_batches.fish_species.species_name,
      product_name: h.products.product_name,
      harvest_type: h.harvest_type,
      fish_count: h.fish_count,
      total_weight_kg: Number(h.total_weight_kg),
      avg_weight_kg: Number(h.avg_weight_kg),
      cost_per_kg: isManualSale ? 0 : Number(h.cost_per_kg),
      cost_allocated: isManualSale ? 0 : Number(h.cost_allocated),
      date: toDhakaDateString(h.date),
      stage,
      note: h.note || null,
      is_manual_sale: isManualSale,
    });
  }

  // Include prior POS fish sales (e.g. made before auto-harvest insertion) without duplicating
  for (const m of fishSaleMovements) {
    const noteStr = m.note || "";
    const sf = m.products?.surface_finish || "";
    const batchMatch = noteStr.match(/\[FISH_BATCH:(\d+)\]/) || sf.match(/^FISH_BATCH:(\d+)/);
    if (!batchMatch) continue;
    const bId = parseInt(batchMatch[1], 10);
    const refNo = m.reference_no || `ORD-${m.reference_id || m.id}`;
    if (recordedHarvestOrderKeys.has(`${refNo}:${bId}`)) continue;

    const batch = batchById.get(bId);
    if (!batch) continue;
    recordedHarvestOrderKeys.add(`${refNo}:${bId}`);

    const stageMetrics = batchMetricsById.get(bId);
    const avgFishG = Math.max(15, stageMetrics?.avg_weight_g || Number(batch.latest_avg_weight_g || 500));

    const kgMatch = noteStr.match(/\[SOLD_KG:([\d.]+)\]/);
    const pcsMatch = noteStr.match(/\[SOLD_PCS:(\d+)\]/);
    const isGramUnit = /\(([\d.]+)\s*(gram|গ্রাম)/i.test(noteStr);
    const isPcsUnit = /\(([\d.]+)\s*(piece|pcs|পিস|টি)/i.test(noteStr);

    let totalWeightKg = kgMatch ? parseFloat(kgMatch[1]) : Number(m.quantity || 0);
    let fishCount = pcsMatch ? parseInt(pcsMatch[1], 10) : 0;

    if (!kgMatch && isGramUnit) {
      totalWeightKg = parseFloat((Number(m.quantity || 0) / 1000).toFixed(3));
    } else if (!kgMatch && isPcsUnit) {
      fishCount = Math.max(1, Math.round(Number(m.quantity || 0)));
      totalWeightKg = parseFloat(((fishCount * avgFishG) / 1000).toFixed(3));
    }
    if (!fishCount || fishCount <= 0) {
      fishCount = Math.max(1, Math.round((totalWeightKg * 1000) / avgFishG));
    }

    const avgWeightKg = fishCount > 0 ? parseFloat((totalWeightKg / fishCount).toFixed(3)) : 0;
    const totalBatchCost =
      Number(batch.fingerling_total_cost) +
      Number(batch.accumulated_feed_cost) +
      Number(batch.accumulated_other_expenses);
    const denom = Math.max(1, batch.fingerling_count);
    const costAllocated = parseFloat(((totalBatchCost / denom) * fishCount).toFixed(2));
    const costPerKg = totalWeightKg > 0 ? parseFloat((costAllocated / totalWeightKg).toFixed(2)) : 0;

    const stageMatch = noteStr.match(/\[STAGE:(MEDIUM|LARGE)\]/);
    const stage: "MEDIUM" | "LARGE" = stageMatch
      ? (stageMatch[1] as "MEDIUM" | "LARGE")
      : (m.products?.product_name || "").includes("মাঝারি")
      ? "MEDIUM"
      : "LARGE";

    unifiedSoldHarvests.push({
      id: -Number(m.id),
      batch_id: bId,
      harvest_no: refNo,
      pond_name: sanitizeFishPondName(batch.fish_ponds.pond_name),
      species_name: batch.fish_species.species_name,
      product_name: m.products?.product_name || `${batch.fish_species.species_name} (${batch.fish_ponds.pond_name})`,
      harvest_type: batch.current_fish_count === 0 ? "FINAL" : "PARTIAL",
      fish_count: fishCount,
      total_weight_kg: parseFloat(totalWeightKg.toFixed(3)),
      avg_weight_kg: avgWeightKg,
      cost_per_kg: costPerKg,
      cost_allocated: costAllocated,
      date: toDhakaDateString(m.date),
      stage,
      note: `বিক্রয় মেমো #${refNo} | বিক্রয় দর: ৳${Number(m.unit_price || 0)}`,
      is_legacy_sale: true,
    });
  }

  unifiedSoldHarvests.sort((a, b) => {
    if (b.date !== a.date) return b.date.localeCompare(a.date);
    return b.harvest_no.localeCompare(a.harvest_no);
  });

  // Aggregate production harvests & batch sales cost cleanly (excluding FISH_MANUAL sales revenue)
  const soldByBatch = new Map<
    number,
    { medium: number; large: number; total: number; totalKg: number; totalCost: number }
  >();
  for (const h of unifiedSoldHarvests) {
    const cur = soldByBatch.get(h.batch_id) || {
      medium: 0,
      large: 0,
      total: 0,
      totalKg: 0,
      totalCost: 0,
    };
    if (!h.is_manual_sale) {
      if (h.stage === "MEDIUM") cur.medium += h.fish_count;
      else cur.large += h.fish_count;
      cur.total += h.fish_count;
      cur.totalCost = round2(cur.totalCost + h.cost_allocated);
    }
    cur.totalKg = round3(cur.totalKg + h.total_weight_kg);
    soldByBatch.set(h.batch_id, cur);
  }

  let totalManualSalesRevenue = 0;
  for (const h of soldHarvests) {
    const meta = parseFishSaleMeta(h.note);
    if (meta) {
      totalManualSalesRevenue = round2(
        totalManualSalesRevenue + Number(meta.total_amount ?? h.cost_allocated ?? 0)
      );
    }
  }

  let totalFingerlingsStocked = 0;
  let totalCurrentLiveFish = 0;
  let totalMortality = 0;
  let totalEstimatedBiomassKg = 0;
  let totalHarvestedKg = 0;
  let totalHarvestedCost = 0;
  let totalBatchExpenses = 0;

  const enrichedBatches = batches.map((b) => {
    const bId = Number(b.id);
    const age = calculateAgeInMonthsAndDays(b.stocking_date, new Date());
    const noteMeta = parseFishBatchNoteMetadata(b.note);
    const stageMetrics =
      batchMetricsById.get(bId) ||
      computeThreeStageFishMetrics(
        age.totalDays,
        b.current_fish_count,
        noteMeta.initWeightNum,
        noteMeta.manualWeightNum,
        fishStageConfig
      );

    const soldStats = soldByBatch.get(bId) || {
      medium: 0,
      large: 0,
      total: 0,
      totalKg: 0,
      totalCost: 0,
    };

    const effectiveBiomassKg = stageMetrics.dynamic_biomass_kg;
    const mortalityPercent =
      b.fingerling_count > 0 ? (b.total_mortality_count / b.fingerling_count) * 100 : 0;

    totalFingerlingsStocked += b.fingerling_count;
    totalCurrentLiveFish += b.current_fish_count;
    totalMortality += b.total_mortality_count;
    totalEstimatedBiomassKg = round2(totalEstimatedBiomassKg + effectiveBiomassKg);
    totalHarvestedKg = round3(totalHarvestedKg + soldStats.totalKg);
    totalHarvestedCost = round2(totalHarvestedCost + soldStats.totalCost);
    totalBatchExpenses = round2(
      totalBatchExpenses +
        Number(b.fingerling_total_cost) +
        Number(b.accumulated_feed_cost) +
        Number(b.accumulated_other_expenses)
    );

    return {
      id: bId,
      batch_no: b.batch_no,
      pond_id: Number(b.pond_id),
      pond_name: sanitizeFishPondName(b.fish_ponds.pond_name),
      species_id: Number(b.species_id),
      species_name: b.fish_species.species_name,
      stocking_date: toDhakaDateString(b.stocking_date),
      fingerling_count: b.fingerling_count,
      fingerling_unit_cost: Number(b.fingerling_unit_cost),
      current_fish_count: b.current_fish_count,
      pona_fish: stageMetrics.pona_fish,
      medium_fish: stageMetrics.medium_fish,
      large_fish: stageMetrics.large_fish,
      sold_medium_fish: soldStats.medium,
      sold_large_fish: soldStats.large,
      sold_total_fish: soldStats.total,
      sold_total_kg: soldStats.totalKg,
      age_stage: stageMetrics.age_stage,
      age_stage_label: stageMetrics.age_stage_label,
      age_display: age.display,
      age_total_days: age.totalDays,
      mortality_count: b.total_mortality_count,
      mortality_rate_percent: parseFloat(mortalityPercent.toFixed(1)),
      latest_avg_weight_g: stageMetrics.avg_weight_g,
      avg_weight_display: stageMetrics.avg_weight_display,
      estimated_biomass_kg: effectiveBiomassKg,
      harvested_count: soldStats.total,
      harvested_kg: soldStats.totalKg,
      status: b.status,
      note: b.note,
      clean_note: noteMeta.cleanNote,
      init_weight_input: noteMeta.initWeightStr,
      manual_weight_input: noteMeta.manualWeightStr,
      total_cost: round2(
        Number(b.fingerling_total_cost) +
          Number(b.accumulated_feed_cost) +
          Number(b.accumulated_other_expenses)
      ),
    };
  });

  // Group pond expenses from `expenses` table + fallback legacy `audit_logs`
  const pondExpensesMap = new Map<
    number,
    Array<{
      id: string;
      date: string;
      category: string;
      batch_no: string;
      amount: number;
      payment_method: string;
      details: string;
      creator: string;
    }>
  >();

  const recordedExpKeys = new Set<string>();
  for (const exp of allPondExpenses) {
    const rawDetails = exp.expense_details || "";
    const pondTagMatch = rawDetails.match(/\[POND:(\d+)\]/);
    const batchTagMatch = rawDetails.match(/\[BATCH:(\d+)\]/);
    let pondId = pondTagMatch ? parseInt(pondTagMatch[1], 10) : 0;
    const batchId = batchTagMatch ? parseInt(batchTagMatch[1], 10) : 0;
    const linkedBatch = batchId ? batchById.get(batchId) : undefined;
    if (!pondId && linkedBatch) pondId = Number(linkedBatch.pond_id);
    if (!pondId) {
      const matchedPond = ponds.find(
        (p) => rawDetails.includes(p.pond_name) || rawDetails.includes(sanitizeFishPondName(p.pond_name))
      );
      if (matchedPond) pondId = Number(matchedPond.id);
    }
    if (!pondId) continue;

    const cleanDetails = rawDetails
      .replace(/\s*\[POND:\d+\]/g, "")
      .replace(/\s*\[BATCH:\d+\]/g, "")
      .trim();
    const methodMatch = cleanDetails.match(/মাধ্যম:\s*([^|]+)/);
    const batchNoMatch = cleanDetails.match(/ব্যাচ:\s*([^|]+)/);

    const list = pondExpensesMap.get(pondId) || [];
    list.push({
      id: `EXP-${Number(exp.id)}`,
      date: exp.date,
      category: exp.expense_types?.type_name || "অন্যান্য খরচ",
      batch_no: linkedBatch?.batch_no || (batchNoMatch ? batchNoMatch[1].trim() : "—"),
      amount: Number(exp.expense_amount || 0),
      payment_method: methodMatch ? methodMatch[1].trim() : "Cash",
      details: cleanDetails,
      creator: exp.users_expenses_user_idTousers?.name || "Admin",
    });
    pondExpensesMap.set(pondId, list);
    recordedExpKeys.add(`${pondId}:${exp.date}:${Number(exp.expense_amount || 0)}:${exp.expense_types?.type_name || ""}`);
  }

  for (const log of batchExpenseAuditLogs) {
    if (!log.entity_id || !log.new_values) continue;
    try {
      const parsed =
        typeof log.new_values === "string"
          ? (JSON.parse(log.new_values) as Record<string, unknown>)
          : (log.new_values as Record<string, unknown>);
      if (!parsed?.expenseCategory || !parsed?.amount) continue;
      const bId = parseInt(log.entity_id, 10);
      const batch = batchById.get(bId);
      if (!batch) continue;
      const pondId = Number(batch.pond_id);
      const logDate = toDhakaDateString(log.created_at);
      const key = `${pondId}:${logDate}:${Number(parsed.amount)}:${parsed.expenseCategory}`;
      if (recordedExpKeys.has(key)) continue;

      const list = pondExpensesMap.get(pondId) || [];
      list.push({
        id: `LOG-${Number(log.id)}`,
        date: logDate,
        category: String(parsed.expenseCategory),
        batch_no: batch.batch_no,
        amount: Number(parsed.amount),
        payment_method: "Cash",
        details: `পুকুর: ${sanitizeFishPondName(batch.fish_ponds.pond_name)} | ব্যাচ: ${batch.batch_no} (${batch.fish_species.species_name}) | খাত: ${parsed.expenseCategory}`,
        creator: "Admin",
      });
      pondExpensesMap.set(pondId, list);
    } catch {}
  }

  const mortalityRate =
    totalFingerlingsStocked > 0 ? (totalMortality / totalFingerlingsStocked) * 100 : 0;

  return {
    summary: {
      total_ponds: ponds.length,
      total_batches: batches.length,
      active_batches: batches.filter((b) => b.status === "ACTIVE" || b.status === "PARTIALLY_HARVESTED").length,
      total_fingerlings_stocked: totalFingerlingsStocked,
      total_current_live_fish: totalCurrentLiveFish,
      total_mortality: totalMortality,
      mortality_rate_percent: parseFloat(mortalityRate.toFixed(2)),
      total_estimated_biomass_kg: parseFloat(totalEstimatedBiomassKg.toFixed(2)),
      total_harvested_kg: parseFloat(totalHarvestedKg.toFixed(2)),
      total_harvested_cost: parseFloat(totalHarvestedCost.toFixed(2)),
      total_manual_sales_revenue: totalManualSalesRevenue,
      total_batch_expenses: parseFloat(totalBatchExpenses.toFixed(2)),
    },
    ponds: ponds.map((p) => {
      const pId = Number(p.id);
      const activeBatches = p.fish_batches.filter(
        (b) => b.status === "ACTIVE" || b.status === "PARTIALLY_HARVESTED"
      );
      const totalOtherExp = p.fish_batches.reduce(
        (sum, b) => sum + Number(b.accumulated_other_expenses || 0),
        0
      );
      const expList = pondExpensesMap.get(pId) || [];
      return {
        id: pId,
        pond_code: p.pond_code,
        pond_name: sanitizeFishPondName(p.pond_name),
        location: p.location || "",
        area_decimal: Number(p.area_decimal),
        water_depth_feet: Number(p.water_depth_feet),
        status: p.status,
        note: p.note || "",
        active_batches_count: activeBatches.length,
        total_other_expenses: parseFloat(totalOtherExp.toFixed(2)),
        expenses_list: expList,
      };
    }),
    species: species.map((s) => ({
      id: Number(s.id),
      species_name: s.species_name,
      default_culture_days: s.default_culture_days,
    })),
    batches: enrichedBatches,
    recent_harvests: unifiedSoldHarvests.slice(0, 100),
    fish_records: fishRecords,
    saleable_fish_products: saleableFishProducts.map((p) => ({
      id: Number(p.id),
      product_name: p.product_name,
      stock_kg: parseFloat(p.quantity || "0"),
      cost_price: parseFloat(p.cost_price || "0"),
      sell_price: parseFloat(p.sell_price || "0"),
    })),
  };
}

export interface CreatePondParams {
  pondCode: string;
  pondName: string;
  location?: string | null;
  areaDecimal?: number;
  waterDepthFeet?: number;
  note?: string | null;
  userId: bigint | number;
}

export async function createPond(params: CreatePondParams) {
  const normalizedCode = params.pondCode.trim().toUpperCase();
  const normalizedName = params.pondName.trim();
  const area = parseFiniteNonNegative(params.areaDecimal, 0);
  const depth = parseFiniteNonNegative(params.waterDepthFeet, 0);
  if (!normalizedCode || !normalizedName) {
    throw makeFishDomainError("পুকুর কোড ও নাম প্রদান করা আবশ্যক", 400);
  }
  if (area === null || depth === null) {
    throw makeFishDomainError("পুকুরের আয়তন ও গভীরতা ০ বা তার বেশি সঠিক সংখ্যা হতে হবে", 400);
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.fish_ponds.findUnique({
      where: { pond_code: normalizedCode },
    });
    if (existing) {
      throw makeFishDomainError(`পুকুর কোড '${normalizedCode}' ইতিমধ্যে বিদ্যমান রয়েছে`, 409);
    }

    const pond = await tx.fish_ponds.create({
      data: {
        pond_code: normalizedCode,
        pond_name: normalizedName,
        location: params.location || null,
        area_decimal: new Prisma.Decimal(round2(area).toFixed(2)),
        water_depth_feet: new Prisma.Decimal(round2(depth).toFixed(2)),
        status: "ACTIVE",
        note: params.note || null,
        user_id: BigInt(params.userId),
      },
    });

    await logAudit(
      {
        userId: params.userId,
        action: "CREATE",
        entityType: "FISH_POND",
        entityId: String(pond.id),
        newValues: { pond_code: pond.pond_code, pond_name: pond.pond_name },
      },
      tx
    );

    return pond;
  });
}

export interface UpdatePondParams {
  id: bigint | number;
  pondCode: string;
  pondName: string;
  location?: string | null;
  areaDecimal?: number;
  waterDepthFeet?: number;
  status?: string;
  note?: string | null;
  userId: bigint | number;
}

export async function updatePond(params: UpdatePondParams) {
  const pondId = parsePositiveIntId(params.id);
  const normalizedCode = params.pondCode.trim().toUpperCase();
  const normalizedName = params.pondName.trim();
  if (!pondId || !normalizedCode || !normalizedName) {
    throw makeFishDomainError("পুকুর আইডি, কোড এবং নাম প্রদান করা আবশ্যক", 400);
  }
  const area =
    params.areaDecimal !== undefined ? parseFiniteNonNegative(params.areaDecimal) : undefined;
  const depth =
    params.waterDepthFeet !== undefined
      ? parseFiniteNonNegative(params.waterDepthFeet)
      : undefined;
  if (area === null || depth === null) {
    throw makeFishDomainError("পুকুরের আয়তন ও গভীরতা ০ বা তার বেশি সঠিক সংখ্যা হতে হবে", 400);
  }

  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<
      Array<{
        id: bigint;
        pond_code: string;
        pond_name: string;
        location: string | null;
        area_decimal: Prisma.Decimal;
        water_depth_feet: Prisma.Decimal;
        status: string;
        note: string | null;
      }>
    >`SELECT id, pond_code, pond_name, location, area_decimal, water_depth_feet, status, note FROM fish_ponds WHERE id = ${pondId} FOR UPDATE`;
    const existing = locked[0];
    if (!existing) {
      throw makeFishDomainError("পুকুর পাওয়া যায়নি (Pond not found)", 404);
    }

    if (normalizedCode !== existing.pond_code) {
      const dup = await tx.fish_ponds.findUnique({ where: { pond_code: normalizedCode } });
      if (dup) {
        throw makeFishDomainError(
          `পুকুর কোড '${normalizedCode}' ইতিমধ্যে অন্য পুকুরে ব্যবহৃত হয়েছে`,
          409
        );
      }
    }

    const updated = await tx.fish_ponds.update({
      where: { id: pondId },
      data: {
        pond_code: normalizedCode,
        pond_name: normalizedName,
        location: params.location !== undefined ? params.location || null : existing.location,
        area_decimal: new Prisma.Decimal(round2(area ?? Number(existing.area_decimal)).toFixed(2)),
        water_depth_feet: new Prisma.Decimal(
          round2(depth ?? Number(existing.water_depth_feet)).toFixed(2)
        ),
        status: params.status || existing.status,
        note: params.note !== undefined ? params.note || null : existing.note,
        updated_at: new Date(),
      },
    });

    await logAudit(
      {
        userId: params.userId,
        action: "UPDATE",
        entityType: "FISH_POND",
        entityId: String(pondId),
        oldValues: {
          pond_code: existing.pond_code,
          pond_name: existing.pond_name,
          area_decimal: Number(existing.area_decimal),
          water_depth_feet: Number(existing.water_depth_feet),
        },
        newValues: {
          pond_code: updated.pond_code,
          pond_name: updated.pond_name,
          area_decimal: Number(updated.area_decimal),
          water_depth_feet: Number(updated.water_depth_feet),
          status: updated.status,
        },
      },
      tx
    );

    return updated;
  });
}

export interface RecordBatchExpenseParams {
  batchId: bigint | number;
  amount: number;
  expenseCategory: string;
  paymentMethod?: string;
  date?: Date;
  note?: string | null;
  userId: bigint | number;
}

export async function recordBatchExpense(params: RecordBatchExpenseParams) {
  const bId = parsePositiveIntId(params.batchId);
  const rawAmt = parseFinitePositive(params.amount);
  if (!bId) {
    throw makeFishDomainError("সঠিক ব্যাচ আইডি প্রদান করুন", 400);
  }
  if (rawAmt === null) {
    throw makeFishDomainError("খরচের পরিমাণ ০-এর বেশি হতে হবে", 400);
  }
  const amt = round2(rawAmt);
  const expDateCol = toDhakaDateColumn(params.date);
  const dateStr = toDhakaDateString(params.date || new Date());
  const categoryName = (params.expenseCategory || "পুকুর ও মাছ চাষ ব্যয়").trim();

  return prisma.$transaction(async (tx) => {
    const lockedBatches = await tx.$queryRaw<
      Array<{ id: bigint; batch_no: string; pond_id: bigint; species_id: bigint; accumulated_other_expenses: Prisma.Decimal }>
    >`SELECT id, batch_no, pond_id, species_id, accumulated_other_expenses FROM fish_batches WHERE id = ${bId} FOR UPDATE`;
    const batchRow = lockedBatches[0];
    if (!batchRow) {
      throw makeFishDomainError("ব্যাচ পাওয়া যায়নি", 404);
    }
    const [pond, species] = await Promise.all([
      tx.fish_ponds.findUnique({ where: { id: batchRow.pond_id } }),
      tx.fish_species.findUnique({ where: { id: batchRow.species_id } }),
    ]);

    const fishBu = await tx.business_units.findUnique({ where: { code: "FISH" } });
    const pondDisplayName = sanitizeFishPondName(pond?.pond_name || "");

    const prevOtherExp = round2(Number(batchRow.accumulated_other_expenses || 0));
    const nextOtherExp = round2(prevOtherExp + amt);

    await tx.fish_batches.update({
      where: { id: bId },
      data: {
        accumulated_other_expenses: new Prisma.Decimal(nextOtherExp.toFixed(2)),
      },
    });

    // Sync into main `expenses` table so it appears on খরচসমূহ page & Pond Quick View
    let expenseType = await tx.expense_types.findFirst({
      where: { type_name: categoryName },
    });
    if (!expenseType) {
      expenseType = await tx.expense_types.create({
        data: {
          type_name: categoryName,
          status: "active",
          user_id: BigInt(params.userId),
        },
      });
    }

    const detailParts = [
      `পুকুর: ${pondDisplayName}`,
      `ব্যাচ: ${batchRow.batch_no} (${species?.species_name || "মাছ"})`,
      `খাত: ${categoryName}`,
      `মাধ্যম: ${params.paymentMethod || "Cash"}`,
      params.note && params.note.trim() ? `বিবরণ: ${params.note.trim()}` : "",
    ].filter(Boolean);

    const createdExpense = await tx.expenses.create({
      data: {
        expense_type_id: expenseType.id,
        expense_amount: new Prisma.Decimal(amt.toFixed(2)),
        expense_details: `${detailParts.join(" | ")} [POND:${batchRow.pond_id}][BATCH:${batchRow.id}]`,
        date: dateStr,
        user_id: BigInt(params.userId),
      },
    });

    if (params.paymentMethod) {
      const financialAccount = await getAccountByPaymentMethod(params.paymentMethod, tx);
      if (financialAccount) {
        await recordFinancialTransaction(
          {
            accountId: financialAccount.id,
            businessUnitId: fishBu?.id,
            transactionType: "OUTFLOW",
            amount: amt,
            referenceType: "EXPENSE",
            referenceId: createdExpense.id,
            referenceNo: `EXP-${createdExpense.id}`,
            date: expDateCol,
            note: `Fish Batch Expense (${categoryName}) - ${pondDisplayName} [${batchRow.batch_no}]: ${params.note || ""}`,
            userId: params.userId,
            allowOverdraft: true,
          },
          tx
        );
      }
    }

    await logAudit(
      {
        userId: params.userId,
        action: "UPDATE",
        entityType: "FISH_BATCH",
        entityId: String(bId),
        newValues: {
          expenseId: Number(createdExpense.id),
          expenseCategory: categoryName,
          amount: amt,
          note: params.note || null,
          new_accumulated_other_expenses: nextOtherExp,
        },
      },
      tx
    );

    return {
      success: true,
      batchId: bId,
      expenseId: Number(createdExpense.id),
      amount: amt,
      totalOtherExpenses: nextOtherExp,
    };
  });
}
