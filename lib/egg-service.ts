import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { recordStockMovement, StockReferenceType } from "@/lib/stock-service";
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
import {
  convertEggUnits,
  calculateAgeInMonthsAndDays,
  calculateDailyFeedRequirementKg,
  DEFAULT_EGG_TRAY_CAPACITY,
  getConfiguredEggTrayCapacity,
  resolveEggTrayCapacityValue,
} from "@/lib/unit-service";

function makeEggDomainError(message: string, statusCode: number): Error {
  const err = new Error(message) as Error & { statusCode?: number };
  err.statusCode = statusCode;
  return err;
}

export interface GradeAllocation {
  productId?: bigint | number | null;
  gradeName: string;
  quantityPieces: number;
  trayCapacity?: number;
}

export interface RecordEggCollectionParams {
  flockId: bigint | number;
  totalCollected: number;
  rejectedBreakage: number;
  allocatedExpenses?: number; // total feed + medicine + labor cost for this collection batch
  date?: Date;
  grades: GradeAllocation[];
  note?: string | null;
  userId: bigint | number;
}

export interface RegradeEggsParams {
  sourceProductId: bigint | number;
  destinationProductId: bigint | number;
  quantityPieces: number;
  date?: Date;
  note?: string | null;
  userId: bigint | number;
}

export interface RecordEggSaleParams {
  customerId: bigint | number;
  productId: bigint | number;
  quantity: number;
  unit: "piece" | "dozen" | "tray";
  trayCapacity?: number;
  unitPrice: number; // price per selected unit (e.g. per piece or per tray)
  paidAmount?: number;
  paymentMethod?: string;
  date?: Date;
  note?: string | null;
  userId: bigint | number;
}

export interface RecordEggSaleReturnParams {
  customerId: bigint | number;
  productId: bigint | number;
  quantity: number;
  unit: "piece" | "dozen" | "tray";
  trayCapacity?: number;
  returnPrice: number;
  refundPaid?: number;
  paymentMethod?: string;
  date?: Date;
  note?: string | null;
  userId: bigint | number;
}

function generateCollectionNo(): string {
  const d = new Date();
  const dateStr = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `EGG-${dateStr}-${suffix}`;
}

function generateRegradeNo(): string {
  const d = new Date();
  const dateStr = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `REG-${dateStr}-${suffix}`;
}

/**
 * Classify an egg grade label into canonical bucket
 */
function classifyEggGradeBucket(gradeName: string): "LARGE" | "SMALL" | "GRADE_C" | "CUSTOM" {
  const raw = String(gradeName || "").trim();
  const lower = raw.toLowerCase();
  if (
    lower.includes("grade a") ||
    lower.includes("large") ||
    raw.includes("বড়") ||
    raw.includes("বড়") ||
    raw.includes("গ্রেড-এ") ||
    raw.includes("গ্রেড এ") ||
    raw.includes("লাল ডিম")
  ) {
    return "LARGE";
  }
  if (
    lower.includes("grade b") ||
    lower.includes("medium") ||
    lower.includes("small") ||
    raw.includes("ছোট") ||
    raw.includes("গ্রেড-বি") ||
    raw.includes("গ্রেড বি") ||
    raw.includes("সাদা ডিম")
  ) {
    return "SMALL";
  }
  if (
    lower.includes("grade c") ||
    raw.includes("গ্রেড-সি") ||
    raw.includes("গ্রেড সি") ||
    raw.includes("হাঁসের ডিম")
  ) {
    return "GRADE_C";
  }
  return "CUSTOM";
}

/**
 * Ensure default Brand, Egg Category, and Piece Unit exist so auto-created egg grade products
 * never fail Foreign Key constraints on a fresh database.
 */
async function ensureEggProductReferences(tx: Prisma.TransactionClient, userId: bigint) {
  let brand = await tx.brands.findFirst({ orderBy: { id: "asc" } });
  if (!brand) {
    brand = await tx.brands.create({
      data: {
        name: "General",
        status: "active",
        user_id: userId,
      },
    });
  }

  const allCategories = await tx.categories.findMany({ orderBy: { id: "asc" } });
  let category = allCategories.find((c) => {
    const n = (c.category_name || "").toLowerCase();
    return n.includes("egg") || n.includes("ডিম");
  });
  if (!category) {
    category = await tx.categories.create({
      data: {
        category_name: "ডিম (Poultry Eggs)",
        status: "active",
        user_id: userId,
      },
    });
  }

  const allUnits = await tx.units.findMany({ orderBy: { id: "asc" } });
  let unit = allUnits.find((u) => {
    const n = (u.unit_name || "").toLowerCase();
    return n.includes("piece") || n.includes("pcs") || n.includes("পিস");
  });
  if (!unit) {
    unit = await tx.units.create({
      data: {
        unit_name: "পিস (Piece)",
        status: "active",
        user_id: userId,
      },
    });
  }

  return {
    brandId: brand.id,
    categoryId: category.id,
    unitId: unit.id,
  };
}

/**
 * Resolve an existing egg grade product or auto-create it on the fly inside the transaction
 * so users never need to manually pre-create egg grade products before collecting eggs.
 */
async function ensureEggGradeProduct(
  tx: Prisma.TransactionClient,
  gradeName: string,
  userId: bigint,
  requestedProductId?: bigint | number | null
): Promise<bigint> {
  if (requestedProductId !== undefined && requestedProductId !== null && Number(requestedProductId) > 0) {
    const direct = await tx.products.findUnique({
      where: { id: BigInt(requestedProductId) },
      select: { id: true, status: true },
    });
    if (direct && direct.status !== "deleted") {
      return direct.id;
    }
  }

  const bucket = classifyEggGradeBucket(gradeName);
  const existingEggProducts = await tx.products.findMany({
    where: {
      status: "active",
      OR: [
        { surface_finish: { startsWith: "EGG_GRADE:" } },
        { product_name: { contains: "Grade" } },
        { product_name: { contains: "গ্রেড" } },
        { product_name: { contains: "Egg" } },
        { product_name: { contains: "ডিম" } },
      ],
    },
    orderBy: { id: "asc" },
    select: { id: true, product_name: true, surface_finish: true, grade: true },
  });

  if (bucket === "LARGE") {
    const matched =
      existingEggProducts.find((p) => p.surface_finish === "EGG_GRADE:LARGE") ||
      existingEggProducts.find((p) => classifyEggGradeBucket(p.product_name) === "LARGE");
    if (matched) return matched.id;
  } else if (bucket === "SMALL") {
    const matched =
      existingEggProducts.find((p) => p.surface_finish === "EGG_GRADE:SMALL") ||
      existingEggProducts.find((p) => classifyEggGradeBucket(p.product_name) === "SMALL");
    if (matched) return matched.id;
  } else if (bucket === "GRADE_C") {
    const matched =
      existingEggProducts.find((p) => p.surface_finish === "EGG_GRADE:GRADE_C") ||
      existingEggProducts.find((p) => classifyEggGradeBucket(p.product_name) === "GRADE_C");
    if (matched) return matched.id;
  } else {
    const clean = String(gradeName || "").trim().toLowerCase();
    const matched = existingEggProducts.find(
      (p) =>
        p.product_name.trim().toLowerCase() === clean ||
        p.product_name.trim().toLowerCase() === `${clean} (ডিম)`
    );
    if (matched) return matched.id;
  }

  // Auto-create the backing egg grade product (with initial quantity "0"; recordStockMovement adds pieces)
  const refs = await ensureEggProductReferences(tx, userId);

  let productName = `${String(gradeName || "ডিম").trim()} (ডিম)`;
  let productCode = `EGG-CUSTOM-${Date.now().toString().slice(-4)}`;
  let sellPrice = "10.00";
  let surfaceFinish = "EGG_GRADE:CUSTOM";
  let gradeTag: string | null = null;
  let imgUrl = "/images/products/egg-medium.svg";

  if (bucket === "LARGE") {
    productName = "বড় ডিম (Grade A)";
    productCode = "EGG-GRADE-A";
    sellPrice = "12.00";
    surfaceFinish = "EGG_GRADE:LARGE";
    gradeTag = "LARGE";
    imgUrl = "/images/products/egg-large.svg";
  } else if (bucket === "SMALL") {
    productName = "ছোট ডিম (Grade B)";
    productCode = "EGG-GRADE-B";
    sellPrice = "10.50";
    surfaceFinish = "EGG_GRADE:SMALL";
    gradeTag = "MEDIUM";
    imgUrl = "/images/products/egg-small.svg";
  } else if (bucket === "GRADE_C") {
    productName = "অন্যান্য ডিম (Grade C)";
    productCode = "EGG-GRADE-C";
    sellPrice = "9.00";
    surfaceFinish = "EGG_GRADE:GRADE_C";
    gradeTag = "SMALL";
    imgUrl = "/images/products/egg-medium.svg";
  }

  const created = await tx.products.create({
    data: {
      product_name: productName,
      product_code: [productCode],
      quantity: "0",
      cost_price: "0",
      sell_price: sellPrice,
      status: "active",
      brand_id: refs.brandId,
      category_id: refs.categoryId,
      unit_id: refs.unitId,
      user_id: userId,
      grade: gradeTag,
      surface_finish: surfaceFinish,
      img_url: imgUrl,
    },
    select: { id: true },
  });

  return created.id;
}

/**
 * Record Daily Egg Collection with Grade Categorization & Cost Allocation
 */
export async function recordEggCollection(params: RecordEggCollectionParams) {
  const totalCollected = Math.max(0, Math.floor(Number(params.totalCollected || 0)));
  const rejectedBreakage = Math.max(0, Math.floor(Number(params.rejectedBreakage || 0)));
  const allocatedExpenses = Math.max(0, Number(params.allocatedExpenses || 0));
  const collDate = params.date || new Date();

  if (totalCollected <= 0) {
    throw new Error("মোট সংগৃহীত ডিমের সংখ্যা অবশ্যই ০-এর বেশি হতে হবে (Total collected eggs must be greater than 0)");
  }
  if (rejectedBreakage < 0) {
    throw new Error("ভাঙা বা প্রত্যাখ্যাত ডিম ঋণাত্মক হতে পারে না (Rejected breakage cannot be negative)");
  }
  if (rejectedBreakage > totalCollected) {
    throw new Error("প্রত্যাখ্যাত ডিমের সংখ্যা মোট ডিমের চেয়ে বেশি হতে পারে না (Rejected eggs cannot exceed total collected)");
  }

  const acceptedQuantity = totalCollected - rejectedBreakage;
  const normalizedGrades = (Array.isArray(params.grades) ? params.grades : []).filter(
    (g) => Math.floor(Number(g.quantityPieces || 0)) > 0
  );

  if (acceptedQuantity > 0 && normalizedGrades.length === 0) {
    throw new Error("ন্যূনতম একটি গ্রেড নির্ধারণ করতে হবে (At least one egg grade must be specified)");
  }

  // Calculate sum of grade quantities
  let totalGradePieces = 0;
  for (const g of normalizedGrades) {
    const q = Math.max(0, Math.floor(Number(g.quantityPieces || 0)));
    totalGradePieces += q;
  }

  if (totalGradePieces !== acceptedQuantity) {
    throw new Error(
      `গ্রেডের মোট ডিমের সংখ্যা (${totalGradePieces}) গ্রহণযোগ্য ডিমের সংখ্যার (${acceptedQuantity}) সমান হতে হবে`
    );
  }

  // Cost per accepted egg
  const costPerAcceptedEgg = acceptedQuantity > 0 ? allocatedExpenses / acceptedQuantity : 0;
  const collectionCode = generateCollectionNo();

  return prisma.$transaction(async (tx) => {
    const flockId = BigInt(params.flockId);
    const userId = BigInt(params.userId);
    const flock = await tx.poultry_flocks.findUnique({ where: { id: flockId } });
    if (!flock) {
      throw new Error(`পোল্ট্রি ফ্লক পাওয়া যায়নি (Flock with ID ${flockId} not found)`);
    }

    // Get EGG (or fallback POULTRY) business unit
    const eggBu =
      (await tx.business_units.findUnique({ where: { code: "EGG" } })) ||
      (await tx.business_units.findUnique({ where: { code: "POULTRY" } }));

    // 1. Create egg_collections record
    const collection = await tx.egg_collections.create({
      data: {
        collection_no: collectionCode,
        flock_id: flockId,
        collection_date: collDate,
        total_collected: totalCollected,
        rejected_breakage: rejectedBreakage,
        accepted_quantity: acceptedQuantity,
        allocated_expenses: new Prisma.Decimal(allocatedExpenses.toFixed(2)),
        cost_per_accepted_egg: new Prisma.Decimal(costPerAcceptedEgg.toFixed(4)),
        status: "COMPLETED",
        note: params.note || null,
        user_id: userId,
      },
    });

    // 2. Process each grade allocation (auto-creating grade product if missing)
    const gradeResults = [];
    for (const g of normalizedGrades) {
      const pieces = Math.floor(Number(g.quantityPieces || 0));
      if (pieces <= 0) continue;

      const prodId = await ensureEggGradeProduct(tx, g.gradeName, userId, g.productId);
      const fallbackCap = g.trayCapacity ? resolveEggTrayCapacityValue(g.trayCapacity) : await getConfiguredEggTrayCapacity(tx);
      const trayCap = fallbackCap || DEFAULT_EGG_TRAY_CAPACITY;
      const trays = pieces / trayCap;
      const totalGradeCost = pieces * costPerAcceptedEgg;

      // Inward movement for grade product
      const stockRes = await recordStockMovement(
        {
          productId: prodId,
          businessUnitId: eggBu?.id,
          movementType: "HARVEST_INWARD",
          quantity: pieces, // stock stored in pieces
          unitPrice: costPerAcceptedEgg,
          referenceType: "EGG_COLLECTION",
          referenceId: collection.id,
          referenceNo: collectionCode,
          date: collDate,
          note: `Egg Collection ${collectionCode}: ${pieces} pcs (${trays.toFixed(2)} trays) [${g.gradeName}]`,
          userId: params.userId,
        },
        tx
      );

      // Create egg_collection_grades record
      await tx.egg_collection_grades.create({
        data: {
          collection_id: collection.id,
          product_id: prodId,
          grade_name: g.gradeName,
          quantity_pieces: pieces,
          tray_capacity: trayCap,
          trays_equivalent: new Prisma.Decimal(trays.toFixed(2)),
          unit_cost: new Prisma.Decimal(costPerAcceptedEgg.toFixed(4)),
          total_cost: new Prisma.Decimal(totalGradeCost.toFixed(2)),
        },
      });

      gradeResults.push({
        gradeName: g.gradeName,
        pieces,
        trays,
        newStock: stockRes.newStock,
      });
    }

    // 3. Update flock cumulative expenses
    if (allocatedExpenses > 0) {
      await tx.poultry_flocks.update({
        where: { id: flockId },
        data: {
          total_expenses: { increment: allocatedExpenses },
        },
      });
    }

    // 4. Audit Log
    await logAudit(
      {
        userId: params.userId,
        action: "CREATE",
        entityType: "EGG_COLLECTION",
        entityId: String(collection.id),
        newValues: {
          collection_no: collectionCode,
          total_collected: totalCollected,
          rejected: rejectedBreakage,
          accepted: acceptedQuantity,
          cost_per_egg: costPerAcceptedEgg,
        },
      },
      tx
    );

    return {
      success: true,
      collectionId: collection.id,
      collectionNo: collectionCode,
      totalCollected,
      rejectedBreakage,
      acceptedQuantity,
      costPerAcceptedEgg,
      grades: gradeResults,
    };
  });
}

/**
 * Regrading Engine: Reassigns egg inventory between grades.
 * Strictly guarantees that total eggs across all grades is conserved.
 */
export async function regradeEggs(params: RegradeEggsParams) {
  const sourceId = parsePositiveIntId(params.sourceProductId);
  const destId = parsePositiveIntId(params.destinationProductId);
  const rawPieces = parseFinitePositive(params.quantityPieces);
  if (!sourceId || !destId) {
    throw makeEggDomainError("সঠিক উৎস এবং গন্তব্য গ্রেড আইডি প্রদান করুন", 400);
  }
  if (rawPieces === null || Math.floor(rawPieces) <= 0) {
    throw makeEggDomainError("স্থানান্তরযোগ্য ডিমের সংখ্যা অবশ্যই ০-এর বেশি হতে হবে", 400);
  }
  const pieces = Math.floor(rawPieces);
  const regradeDateCol = toDhakaDateColumn(params.date);

  if (sourceId === destId) {
    throw makeEggDomainError("একই গ্রেডে রূপান্তর করা যাবে না (Source and destination grade cannot be identical)", 400);
  }

  const regradeCode = generateRegradeNo();

  return prisma.$transaction(async (tx) => {
    const eggBu = await tx.business_units.findUnique({ where: { code: "EGG" } });

    // Lock both grade products FOR UPDATE in ascending ID order to prevent deadlocks
    const [firstId, secondId] = sourceId < destId ? [sourceId, destId] : [destId, sourceId];
    const firstRows = await tx.$queryRaw<
      Array<{ id: bigint; product_name: string; quantity: string | null; cost_price: string | null }>
    >`SELECT id, product_name, quantity, cost_price FROM products WHERE id = ${firstId} FOR UPDATE`;
    const secondRows = await tx.$queryRaw<
      Array<{ id: bigint; product_name: string; quantity: string | null; cost_price: string | null }>
    >`SELECT id, product_name, quantity, cost_price FROM products WHERE id = ${secondId} FOR UPDATE`;

    const lockedMap = new Map<
      string,
      { id: bigint; product_name: string; quantity: string | null; cost_price: string | null }
    >();
    if (firstRows[0]) lockedMap.set(String(firstId), firstRows[0]);
    if (secondRows[0]) lockedMap.set(String(secondId), secondRows[0]);

    const sourceProd = lockedMap.get(String(sourceId));
    const destProd = lockedMap.get(String(destId));

    if (!sourceProd || !destProd) {
      throw makeEggDomainError("গ্রেড পণ্য পাওয়া যায়নি", 404);
    }

    const currentSourceStock = parseFloat(sourceProd.quantity || "0") || 0;
    if (pieces > currentSourceStock) {
      throw makeEggDomainError(
        `পর্যাপ্ত ডিম নেই। ${sourceProd.product_name}-এ বর্তমান মজুত: ${currentSourceStock}, চাওয়া হয়েছে: ${pieces}`,
        400
      );
    }

    const costPrice = round2(parseFloat(sourceProd.cost_price || "0") || 0);

    // 1. Deduct from source grade via ADJUSTMENT OUT
    const sourceMovement = await recordStockMovement(
      {
        productId: sourceId,
        businessUnitId: eggBu?.id,
        movementType: "ADJUSTMENT",
        adjustmentDirection: "OUT",
        quantity: pieces,
        unitPrice: costPrice,
        referenceType: "ADJUSTMENT",
        referenceNo: regradeCode,
        date: regradeDateCol,
        note: `Regrade Outward: Transfer ${pieces} eggs to ${destProd.product_name}`,
        userId: params.userId,
      },
      tx
    );

    // 2. Credit destination grade via ADJUSTMENT IN
    const destMovement = await recordStockMovement(
      {
        productId: destId,
        businessUnitId: eggBu?.id,
        movementType: "ADJUSTMENT",
        adjustmentDirection: "IN",
        quantity: pieces,
        unitPrice: costPrice,
        referenceType: "ADJUSTMENT",
        referenceNo: regradeCode,
        date: regradeDateCol,
        note: `Regrade Inward: Received ${pieces} eggs from ${sourceProd.product_name}`,
        userId: params.userId,
      },
      tx
    );

    // 3. Record in egg_regradings table
    await tx.egg_regradings.create({
      data: {
        regrade_no: regradeCode,
        source_product_id: sourceId,
        destination_product_id: destId,
        quantity_pieces: pieces,
        date: regradeDateCol,
        note: params.note || null,
        user_id: BigInt(params.userId),
      },
    });

    return {
      success: true,
      regradeNo: regradeCode,
      piecesRegraded: pieces,
      sourceProduct: sourceProd.product_name,
      destinationProduct: destProd.product_name,
      sourceRemainingStock: sourceMovement.newStock,
      destinationNewStock: destMovement.newStock,
    };
  });
}

/**
 * Record Commercial Egg Sale (Pieces, Dozens, or Trays)
 */
export async function recordEggSale(params: RecordEggSaleParams) {
  const prodId = BigInt(params.productId);
  const custId = BigInt(params.customerId);
  const qty = Number(params.quantity || 0);
  const unit = params.unit || "piece";
  const trayCap = params.trayCapacity
    ? resolveEggTrayCapacityValue(params.trayCapacity)
    : await getConfiguredEggTrayCapacity();
  const saleDate = params.date || new Date();
  const unitPrice = Number(params.unitPrice || 0);

  if (qty <= 0) {
    throw new Error("বিক্রয় পরিমাণ অবশ্যই ০-এর বেশি হতে হবে");
  }

  // Convert quantity to exact pieces to deduct from physical stock
  const conversion = convertEggUnits(qty, unit, trayCap);
  const piecesToDeduct = conversion.pieces;
  const totalSaleAmount = qty * unitPrice;
  const paidNum = Math.max(0, Number(params.paidAmount || 0));
  const dueNum = Math.max(0, totalSaleAmount - paidNum);

  return prisma.$transaction(async (tx) => {
    const eggBu = await tx.business_units.findUnique({ where: { code: "EGG" } });

    // 1. Deduct exact pieces from the specific grade product
    const stockRes = await recordStockMovement(
      {
        productId: prodId,
        businessUnitId: eggBu?.id,
        movementType: "SALE_OUTWARD",
        quantity: piecesToDeduct,
        unitPrice: piecesToDeduct > 0 ? totalSaleAmount / piecesToDeduct : unitPrice,
        referenceType: "ORDER",
        date: saleDate,
        note: `Egg Sale: ${qty} ${unit} (${piecesToDeduct} pcs, ${conversion.trays} trays) @ ৳${unitPrice}/${unit}`,
        userId: params.userId,
      },
      tx
    );

    // 2. Customer Ledger Entry
    await recordPartyTransaction(
      {
        partyType: "CUSTOMER",
        customerId: custId,
        businessUnitId: eggBu?.id,
        transactionType: "INVOICE",
        referenceType: "ORDER",
        debit: totalSaleAmount,
        credit: paidNum,
        date: saleDate,
        note: `Egg Sale: ${qty} ${unit} (${piecesToDeduct} pcs)`,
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
            businessUnitId: eggBu?.id,
            transactionType: "INFLOW",
            amount: paidNum,
            referenceType: "SALE_PAYMENT",
            date: saleDate,
            note: `Payment for Egg Sale (${params.paymentMethod || "Cash"})`,
            userId: params.userId,
          },
          tx
        );
      }
    }

    return {
      success: true,
      unit,
      quantitySold: qty,
      piecesDeducted: piecesToDeduct,
      totalSaleAmount,
      paidAmount: paidNum,
      dueAmount: dueNum,
      remainingStockPieces: stockRes.newStock,
    };
  });
}

/**
 * Record Egg Customer Return (Damaged or Wrong Grade)
 */
export async function recordEggSaleReturn(params: RecordEggSaleReturnParams) {
  const prodId = BigInt(params.productId);
  const custId = BigInt(params.customerId);
  const qty = Number(params.quantity || 0);
  const unit = params.unit || "piece";
  const trayCap = params.trayCapacity
    ? resolveEggTrayCapacityValue(params.trayCapacity)
    : await getConfiguredEggTrayCapacity();
  const returnDate = params.date || new Date();
  const returnPrice = Number(params.returnPrice || 0);

  const conversion = convertEggUnits(qty, unit, trayCap);
  const piecesToAdd = conversion.pieces;
  const totalReturnBill = qty * returnPrice;
  const refundPaid = Math.max(0, Number(params.refundPaid || 0));

  return prisma.$transaction(async (tx) => {
    const eggBu = await tx.business_units.findUnique({ where: { code: "EGG" } });

    // 1. Inward stock to grade product
    const stockRes = await recordStockMovement(
      {
        productId: prodId,
        businessUnitId: eggBu?.id,
        movementType: "SALE_RETURN_INWARD",
        quantity: piecesToAdd,
        unitPrice: piecesToAdd > 0 ? totalReturnBill / piecesToAdd : returnPrice,
        referenceType: "SALE_RETURN",
        date: returnDate,
        note: `Egg Return: ${qty} ${unit} (${piecesToAdd} pcs) returned by customer`,
        userId: params.userId,
      },
      tx
    );

    // 2. Customer Ledger
    await recordPartyTransaction(
      {
        partyType: "CUSTOMER",
        customerId: custId,
        businessUnitId: eggBu?.id,
        transactionType: "SALE_RETURN",
        referenceType: "SALE_RETURN",
        debit: refundPaid,
        credit: totalReturnBill,
        date: returnDate,
        note: `Egg Customer Return: ${qty} ${unit}`,
        userId: params.userId,
      },
      tx
    );

    // 3. Financial Outflow if cash refunded
    if (refundPaid > 0) {
      const financialAccount = await getAccountByPaymentMethod(params.paymentMethod, tx);
      if (financialAccount) {
        await recordFinancialTransaction(
          {
            accountId: financialAccount.id,
            businessUnitId: eggBu?.id,
            transactionType: "OUTFLOW",
            amount: refundPaid,
            referenceType: "REFUND_PAID",
            date: returnDate,
            note: `Refund paid for egg return (${params.paymentMethod || "Cash"})`,
            userId: params.userId,
          },
          tx
        );
      }
    }

    return {
      success: true,
      piecesReturned: piecesToAdd,
      totalReturnBill,
      refundPaid,
      remainingStockPieces: stockRes.newStock,
    };
  });
}

/**
 * Reverse an erroneous Egg Collection atomically under FOR UPDATE locks
 */
export async function reverseEggCollection(collectionId: bigint | number, userId: bigint | number, reason?: string) {
  const collId = parsePositiveIntId(collectionId);
  if (!collId) {
    throw makeEggDomainError("সঠিক ডিম সংগ্রহ আইডি প্রদান করুন", 400);
  }

  return prisma.$transaction(async (tx) => {
    const lockedCols = await tx.$queryRaw<
      Array<{
        id: bigint;
        collection_no: string;
        flock_id: bigint;
        allocated_expenses: Prisma.Decimal;
        status: string;
        note: string | null;
      }>
    >`SELECT id, collection_no, flock_id, allocated_expenses, status, note FROM egg_collections WHERE id = ${collId} FOR UPDATE`;
    const collection = lockedCols[0];

    if (!collection) {
      throw makeEggDomainError("ডিম সংগ্রহের রেকর্ড পাওয়া যায়নি", 404);
    }
    if (collection.status === "REVERSED") {
      throw makeEggDomainError("এই সংগ্রহ রেকর্ডটি আগেই রিভার্স করা হয়েছে", 400);
    }

    const grades = await tx.egg_collection_grades.findMany({
      where: { collection_id: collId },
      orderBy: { product_id: "asc" },
    });

    const eggBu =
      (await tx.business_units.findUnique({ where: { code: "EGG" } })) ||
      (await tx.business_units.findUnique({ where: { code: "POULTRY" } }));

    // Reverse stock for each grade atomically without allowing false negative stock
    if (grades.length > 0) {
      for (const g of grades) {
        const pieces = Math.floor(Number(g.quantity_pieces || 0));
        if (pieces <= 0) continue;
        await recordStockMovement(
          {
            productId: g.product_id,
            businessUnitId: eggBu?.id,
            movementType: "ADJUSTMENT",
            adjustmentDirection: "OUT",
            quantity: pieces,
            unitPrice: round2(Number(g.unit_cost || 0)),
            referenceType: "ADJUSTMENT",
            referenceNo: `REV-${collection.collection_no}`,
            date: toDhakaDateColumn(new Date()),
            note: `Reversal of Collection ${collection.collection_no}: deducted ${pieces} pcs [${g.grade_name}]`,
            userId,
          },
          tx
        );
      }
    } else {
      // Fallback: reverse linked stock_movements if collection predated egg_collection_grades
      const linkedMoves = await tx.stock_movements.findMany({
        where: { reference_type: "EGG_COLLECTION", reference_id: collId },
        orderBy: { product_id: "asc" },
      });
      for (const m of linkedMoves) {
        const pieces = Math.floor(Number(m.quantity || 0));
        if (pieces <= 0) continue;
        await recordStockMovement(
          {
            productId: m.product_id,
            businessUnitId: eggBu?.id,
            movementType: "ADJUSTMENT",
            adjustmentDirection: "OUT",
            quantity: pieces,
            unitPrice: round2(Number(m.unit_price || 0)),
            referenceType: "ADJUSTMENT",
            referenceNo: `REV-${collection.collection_no}`,
            date: toDhakaDateColumn(new Date()),
            note: `Reversal of Collection ${collection.collection_no}: deducted ${pieces} pcs`,
            userId,
          },
          tx
        );
      }
    }

    // Mark as REVERSED
    await tx.egg_collections.update({
      where: { id: collId },
      data: {
        status: "REVERSED",
        note: reason ? `${collection.note || ""} | REVERSED: ${reason}` : `${collection.note || ""} | REVERSED`,
      },
    });

    // Revert flock expenses cleanly (locked & clamped >= 0)
    const allocatedExp = round2(Number(collection.allocated_expenses || 0));
    if (allocatedExp > 0) {
      const lockedFlocks = await tx.$queryRaw<
        Array<{ id: bigint; total_expenses: Prisma.Decimal }>
      >`SELECT id, total_expenses FROM poultry_flocks WHERE id = ${collection.flock_id} FOR UPDATE`;
      if (lockedFlocks[0]) {
        const nextTotalExp = Math.max(0, round2(Number(lockedFlocks[0].total_expenses || 0) - allocatedExp));
        await tx.poultry_flocks.update({
          where: { id: collection.flock_id },
          data: { total_expenses: new Prisma.Decimal(nextTotalExp.toFixed(2)) },
        });
      }
    }

    // Audit Log
    await logAudit(
      {
        userId,
        action: "UPDATE",
        entityType: "EGG_COLLECTION",
        entityId: String(collId),
        newValues: { status: "REVERSED", reason },
      },
      tx
    );

    return {
      success: true,
      message: `Collection ${collection.collection_no} successfully reversed`,
    };
  });
}

/**
 * Egg Production Performance & Profitability Summary
 */
export async function getEggPerformanceAndProfitability() {
  const [flocks, collections, gradeProducts, recentMovements, mortalityLogs] = await Promise.all([
    prisma.poultry_flocks.findMany({
      where: { status: "ACTIVE" },
      orderBy: { id: "desc" },
    }),
    prisma.egg_collections.findMany({
      where: { status: "COMPLETED" },
      include: {
        poultry_flocks: { select: { shed_name: true, flock_code: true } },
        egg_collection_grades: true,
      },
      orderBy: { id: "desc" },
      take: 50,
    }),
    prisma.products.findMany({
      where: {
        status: "active",
        OR: [
          { surface_finish: "EGG_UNIFIED" },
          { surface_finish: { startsWith: "EGG_GRADE:" } },
          { product_name: { contains: "Egg" } },
          { product_name: { contains: "ডিম" } },
        ],
      },
      orderBy: { id: "asc" },
    }),
    prisma.stock_movements.findMany({
      where: {
        reference_type: "EGG_COLLECTION",
      },
      orderBy: { id: "desc" },
      take: 1,
    }),
    prisma.audit_logs.findMany({
      where: { entity_type: "POULTRY_MORTALITY" },
      select: { entity_id: true, new_values: true },
    }),
  ]);

  const mortalityByFlock = new Map<string, number>();
  for (const log of mortalityLogs) {
    if (!log.entity_id) continue;
    try {
      const parsed =
        typeof log.new_values === "string"
          ? JSON.parse(log.new_values)
          : (log.new_values as Record<string, unknown> | null);
      const count = Number(parsed?.mortality_count || 0);
      if (Number.isFinite(count) && count > 0) {
        mortalityByFlock.set(
          String(log.entity_id),
          (mortalityByFlock.get(String(log.entity_id)) || 0) + Math.floor(count)
        );
      }
    } catch {}
  }

  let totalCollected = 0;
  let totalAccepted = 0;
  let totalRejected = 0;
  let totalExpenses = 0;
  let totalBirds = 0;

  for (const f of flocks) {
    totalBirds += f.current_birds_count;
  }

  for (const c of collections) {
    totalCollected += c.total_collected;
    totalAccepted += c.accepted_quantity;
    totalRejected += c.rejected_breakage;
    totalExpenses += Number(c.allocated_expenses);
  }

  // Unified Egg Stock across all active egg products (no Large/Small/Broken split)
  const unifiedProd =
    gradeProducts.find((p) => p.surface_finish === "EGG_UNIFIED") ||
    gradeProducts.find((p) => p.surface_finish === "EGG_GRADE:LARGE") ||
    gradeProducts[0] ||
    null;

  const totalUnifiedPieces = Math.max(
    0,
    Math.round(
      gradeProducts.reduce((sum, p) => sum + Math.max(0, parseFloat(p.quantity || "0") || 0), 0)
    )
  );
  const unifiedSellPrice = unifiedProd ? parseFloat(unifiedProd.sell_price || "12") || 12 : 12;
  const lastCollectionDate =
    recentMovements[0]?.date
      ? toDhakaDateString(recentMovements[0].date)
      : collections[0]?.collection_date
      ? toDhakaDateString(collections[0].collection_date)
      : toDhakaDateString(new Date());
  const lastNote = recentMovements[0]?.note || collections[0]?.note || "";

  const configuredTrayCap = await getConfiguredEggTrayCapacity();
  const avgCostPerEgg = totalAccepted > 0 ? totalExpenses / totalAccepted : 0;
  const breakageRate = totalCollected > 0 ? round2((totalRejected / totalCollected) * 100) : 0;
  const layingRate = totalBirds > 0 ? (totalCollected / totalBirds) * 100 : 0;

  return {
    unified_stock: {
      product_id: unifiedProd ? Number(unifiedProd.id) : 0,
      name: "ডিম",
      product_name: unifiedProd?.product_name || "ডিম",
      total_pieces: totalUnifiedPieces,
      tray_capacity: configuredTrayCap,
      trays: Math.floor(totalUnifiedPieces / configuredTrayCap),
      remaining_pieces: totalUnifiedPieces % configuredTrayCap,
      halis: parseFloat((totalUnifiedPieces / 4).toFixed(2)),
      dozens: parseFloat((totalUnifiedPieces / 12).toFixed(2)),
      sell_price: unifiedSellPrice,
      cost_price: unifiedProd ? parseFloat(unifiedProd.cost_price || "0") || 0 : 0,
      last_collection_date: lastCollectionDate,
      last_note: lastNote,
    },
    summary: {
      total_flocks: flocks.length,
      total_birds: totalBirds,
      total_collected: totalUnifiedPieces,
      total_accepted: totalUnifiedPieces,
      total_rejected_breakage: totalRejected,
      breakage_rate_percent: breakageRate,
      total_expenses: round2(totalExpenses),
      avg_cost_per_accepted_egg: parseFloat(avgCostPerEgg.toFixed(4)),
      laying_rate_percent: parseFloat(layingRate.toFixed(2)),
    },
    flocks: flocks.map((f) => {
      const age = calculateAgeInMonthsAndDays(f.housing_date, new Date());
      const expectedDailyFeedKg = calculateDailyFeedRequirementKg(f.current_birds_count, 120).dailyKg;
      const mortalityCount = mortalityByFlock.get(String(f.id)) || 0;

      return {
        id: Number(f.id),
        flock_code: f.flock_code,
        shed_name: f.shed_name,
        breed: f.breed,
        housing_date: toDhakaDateString(f.housing_date),
        initial_chicks_count: f.initial_chicks_count,
        current_birds: f.current_birds_count,
        mortality_count: mortalityCount,
        age_display: age.display,
        age_months: age.months,
        age_days: age.days,
        age_total_days: age.totalDays,
        expected_daily_feed_kg: parseFloat(expectedDailyFeedKg.toFixed(2)),
        actual_feed_consumed_kg: Number(f.feed_consumed_kg),
        total_expenses: Number(f.total_expenses),
        status: f.status,
      };
    }),
    recent_collections: collections.map((c) => ({
      id: Number(c.id),
      collection_no: c.collection_no,
      flock_name: `${c.poultry_flocks.shed_name} (${c.poultry_flocks.flock_code})`,
      total_collected: c.total_collected,
      rejected_breakage: c.rejected_breakage,
      accepted_quantity: c.accepted_quantity,
      cost_per_accepted_egg: Number(c.cost_per_accepted_egg),
      allocated_expenses: Number(c.allocated_expenses),
      date: toDhakaDateString(c.collection_date),
      grades: c.egg_collection_grades.map((g) => ({
        grade_name: g.grade_name,
        quantity_pieces: g.quantity_pieces,
        trays_equivalent: Number(g.trays_equivalent),
      })),
    })),
    grade_products: gradeProducts.map((p) => {
      const pieces = parseFloat(p.quantity || "0");
      const trays = pieces / configuredTrayCap;
      return {
        id: Number(p.id),
        product_name: p.product_name,
        surface_finish: p.surface_finish || null,
        grade: p.grade || null,
        pieces,
        dozens: parseFloat((pieces / 12).toFixed(2)),
        trays: parseFloat(trays.toFixed(2)),
        cost_price: parseFloat(p.cost_price || "0"),
        sell_price: parseFloat(p.sell_price || "0"),
      };
    }),
  };
}

/**
 * Ensure a single unified egg product exists (with FOR UPDATE locking) and consolidate any legacy graded egg stock into it.
 */
export async function ensureUnifiedEggProduct(
  tx: Prisma.TransactionClient,
  userId: bigint
): Promise<{ id: bigint; quantity: number; sellPrice: number }> {
  const existingEggProducts = await tx.$queryRaw<
    Array<{
      id: bigint;
      product_name: string;
      surface_finish: string | null;
      quantity: string | null;
      sell_price: string | null;
    }>
  >`SELECT id, product_name, surface_finish, quantity, sell_price FROM products WHERE status = 'active' AND (surface_finish = 'EGG_UNIFIED' OR surface_finish LIKE 'EGG_GRADE:%' OR product_name LIKE '%Egg%' OR product_name LIKE '%ডিম%') ORDER BY id ASC FOR UPDATE`;

  let master = existingEggProducts.find((p) => p.surface_finish === "EGG_UNIFIED");

  if (!master) {
    if (existingEggProducts.length > 0) {
      // Promote first active egg product as master and merge all legacy egg quantities into it
      master = existingEggProducts[0];
      const totalExistingQty = existingEggProducts.reduce(
        (sum, p) => sum + Math.max(0, parseFloat(p.quantity || "0") || 0),
        0
      );
      await tx.products.update({
        where: { id: master.id },
        data: {
          product_name: "ডিম",
          surface_finish: "EGG_UNIFIED",
          grade: null,
          quantity: String(Math.round(totalExistingQty)),
        },
      });
      // Zero out legacy secondary egg grade rows so total stock is never double-counted
      for (let i = 1; i < existingEggProducts.length; i++) {
        await tx.products.update({
          where: { id: existingEggProducts[i].id },
          data: {
            quantity: "0",
            status: "inactive",
          },
        });
      }
      return {
        id: master.id,
        quantity: Math.round(totalExistingQty),
        sellPrice: parseFloat(master.sell_price || "12") || 12,
      };
    }

    const refs = await ensureEggProductReferences(tx, userId);
    const createdMaster = await tx.products.create({
      data: {
        product_name: "ডিম",
        product_code: ["EGG-UNIFIED"],
        quantity: "0",
        cost_price: "0",
        sell_price: "12.00",
        status: "active",
        brand_id: refs.brandId,
        category_id: refs.categoryId,
        unit_id: refs.unitId,
        user_id: userId,
        grade: null,
        surface_finish: "EGG_UNIFIED",
        img_url: "/images/products/egg-large.svg",
      },
    });
    return { id: createdMaster.id, quantity: 0, sellPrice: 12 };
  }

  // If master already exists, merge any stray active legacy egg product stock into it
  const strayOthers = existingEggProducts.filter((p) => p.id !== master!.id);
  let masterQty = Math.max(0, parseFloat(master.quantity || "0") || 0);
  if (strayOthers.length > 0) {
    let extra = 0;
    for (const o of strayOthers) {
      extra += Math.max(0, parseFloat(o.quantity || "0") || 0);
      await tx.products.update({
        where: { id: o.id },
        data: { quantity: "0", status: "inactive" },
      });
    }
    if (extra > 0) {
      masterQty = Math.round(masterQty + extra);
      await tx.products.update({
        where: { id: master.id },
        data: { quantity: String(masterQty) },
      });
    }
  }

  return {
    id: master.id,
    quantity: Math.round(masterQty),
    sellPrice: parseFloat(master.sell_price || "12") || 12,
  };
}

/**
 * Add collected eggs directly to the single unified egg stock row AND record matching
 * `egg_collections` + `egg_collection_grades` rows so collections appear in reports & can be reversed.
 */
export async function addUnifiedEggCollection(params: {
  quantityPieces: number;
  trayCapacity?: number;
  date?: Date;
  note?: string | null;
  flockId?: bigint | number | null;
  userId: bigint | number;
}) {
  const rawPieces = parseFinitePositive(params.quantityPieces);
  if (rawPieces === null || Math.floor(rawPieces) <= 0) {
    throw makeEggDomainError("সংগৃহীত ডিমের পরিমাণ অবশ্যই ০-এর বেশি হতে হবে", 400);
  }
  const pieces = Math.floor(rawPieces);
  const trayCap =
    params.trayCapacity !== undefined && params.trayCapacity !== null
      ? Math.max(1, Math.floor(parseFinitePositive(params.trayCapacity) ?? DEFAULT_EGG_TRAY_CAPACITY))
      : await getConfiguredEggTrayCapacity();
  const collDateCol = toDhakaDateColumn(params.date);
  const userId = BigInt(params.userId);
  const collectionCode = generateCollectionNo();

  return prisma.$transaction(async (tx) => {
    const eggBu =
      (await tx.business_units.findUnique({ where: { code: "EGG" } })) ||
      (await tx.business_units.findUnique({ where: { code: "POULTRY" } }));

    // Resolve & lock target flock (explicit flockId or latest active/existing flock)
    let resolvedFlockId: bigint | null = null;
    if (params.flockId !== undefined && params.flockId !== null) {
      const fId = parsePositiveIntId(params.flockId);
      if (!fId) {
        throw makeEggDomainError("সঠিক ফ্লক আইডি প্রদান করুন", 400);
      }
      const lockedFlock = await tx.$queryRaw<
        Array<{ id: bigint }>
      >`SELECT id FROM poultry_flocks WHERE id = ${fId} FOR UPDATE`;
      if (!lockedFlock[0]) {
        throw makeEggDomainError("নির্বাচিত মুরগির ফ্লক পাওয়া যায়নি", 404);
      }
      resolvedFlockId = lockedFlock[0].id;
    } else {
      const activeFlocks = await tx.$queryRaw<
        Array<{ id: bigint }>
      >`SELECT id FROM poultry_flocks WHERE status = 'ACTIVE' ORDER BY id DESC LIMIT 1 FOR UPDATE`;
      if (activeFlocks[0]) {
        resolvedFlockId = activeFlocks[0].id;
      } else {
        const anyFlocks = await tx.$queryRaw<
          Array<{ id: bigint }>
        >`SELECT id FROM poultry_flocks ORDER BY id DESC LIMIT 1 FOR UPDATE`;
        if (anyFlocks[0]) {
          resolvedFlockId = anyFlocks[0].id;
        }
      }
    }

    const master = await ensureUnifiedEggProduct(tx, userId);

    // Insert structured egg_collections + egg_collection_grades when flock exists
    let collectionId: bigint | null = null;
    if (resolvedFlockId !== null) {
      const colRec = await tx.egg_collections.create({
        data: {
          collection_no: collectionCode,
          flock_id: resolvedFlockId,
          collection_date: collDateCol,
          total_collected: pieces,
          rejected_breakage: 0,
          accepted_quantity: pieces,
          allocated_expenses: new Prisma.Decimal("0.00"),
          cost_per_accepted_egg: new Prisma.Decimal("0.0000"),
          status: "COMPLETED",
          note: params.note || null,
          user_id: userId,
        },
      });
      collectionId = colRec.id;

      await tx.egg_collection_grades.create({
        data: {
          collection_id: colRec.id,
          product_id: master.id,
          grade_name: "Unified Egg Stock",
          quantity_pieces: pieces,
          tray_capacity: trayCap,
          trays_equivalent: new Prisma.Decimal(round2(pieces / trayCap).toFixed(2)),
          unit_cost: new Prisma.Decimal("0.0000"),
          total_cost: new Prisma.Decimal("0.00"),
        },
      });
    }

    const stockRes = await recordStockMovement(
      {
        productId: master.id,
        businessUnitId: eggBu?.id,
        movementType: "HARVEST_INWARD",
        quantity: pieces,
        unitPrice: master.sellPrice,
        referenceType: "EGG_COLLECTION",
        referenceId: collectionId,
        referenceNo: collectionCode,
        date: collDateCol,
        note: params.note
          ? `${params.note} | সংগ্রহ: +${pieces} পিস`
          : `ডিম সংগ্রহ: +${pieces} পিস`,
        userId: params.userId,
      },
      tx
    );

    await logAudit(
      {
        userId: params.userId,
        action: "CREATE",
        entityType: "EGG_COLLECTION",
        entityId: String(collectionId ?? master.id),
        newValues: {
          collection_id: collectionId ? Number(collectionId) : null,
          collection_no: collectionCode,
          added_pieces: pieces,
          new_total_pieces: stockRes.newStock,
        },
      },
      tx
    );

    return {
      success: true,
      collectionId: collectionId ? Number(collectionId) : null,
      collectionNo: collectionCode,
      addedPieces: pieces,
      totalPieces: stockRes.newStock,
    };
  });
}

/**
 * Adjust the unified egg stock directly (optional pieces and/or sell price).
 * Omitting `totalPieces` updates ONLY `sellPrice` without zeroing egg inventory!
 */
export async function adjustUnifiedEggStock(params: {
  totalPieces?: number;
  sellPrice?: number;
  note?: string | null;
  userId: bigint | number;
}) {
  if (params.totalPieces !== undefined) {
    const validPieces = parseFiniteNonNegative(params.totalPieces);
    if (validPieces === null) {
      throw makeEggDomainError("ডিমের সঠিক পরিমাণ প্রদান করুন (০ বা তার বেশি)", 400);
    }
  }
  if (params.sellPrice !== undefined) {
    const validPrice = parseFiniteNonNegative(params.sellPrice);
    if (validPrice === null) {
      throw makeEggDomainError("ডিমের সঠিক বিক্রয় মূল্য প্রদান করুন (০ বা তার বেশি)", 400);
    }
  }
  const userId = BigInt(params.userId);

  return prisma.$transaction(async (tx) => {
    const eggBu =
      (await tx.business_units.findUnique({ where: { code: "EGG" } })) ||
      (await tx.business_units.findUnique({ where: { code: "POULTRY" } }));

    const master = await ensureUnifiedEggProduct(tx, userId);
    const nextPieces =
      params.totalPieces !== undefined ? Math.floor(Number(params.totalPieces)) : master.quantity;
    const nextSellPrice =
      params.sellPrice !== undefined ? round2(Number(params.sellPrice)) : master.sellPrice;
    const diff = nextPieces - master.quantity;

    if (diff !== 0) {
      await recordStockMovement(
        {
          productId: master.id,
          businessUnitId: eggBu?.id,
          movementType: "ADJUSTMENT",
          adjustmentDirection: diff > 0 ? "IN" : "OUT",
          quantity: Math.abs(diff),
          unitPrice: nextSellPrice,
          referenceType: "ADJUSTMENT",
          referenceNo: `ADJ-EGG-${Date.now().toString().slice(-6)}`,
          date: toDhakaDateColumn(new Date()),
          note: params.note || `ডিম স্টক সমন্বয় (${master.quantity} -> ${nextPieces} পিস)`,
          userId: params.userId,
        },
        tx
      );
    }

    if (params.sellPrice !== undefined) {
      await tx.products.update({
        where: { id: master.id },
        data: {
          sell_price: nextSellPrice.toFixed(2),
        },
      });
    }

    return {
      success: true,
      totalPieces: nextPieces,
      sellPrice: nextSellPrice,
    };
  });
}

/**
 * Deduct pieces from unified egg stock (used by Sales Portal & Feed-Egg Barter)
 */
export async function deductUnifiedEggStock(
  tx: Prisma.TransactionClient,
  params: {
    pieces: number;
    unitPrice?: number;
    referenceType: string;
    referenceId?: bigint | number | null;
    referenceNo?: string | null;
    date?: Date;
    note?: string | null;
    userId: bigint | number;
    allowNegativeStock?: boolean;
  }
): Promise<{ productId: bigint; remainingPieces: number; movementId: bigint }> {
  const reqPieces = Math.max(1, Math.round(Number(params.pieces || 0)));
  const userId = BigInt(params.userId);
  const master = await ensureUnifiedEggProduct(tx, userId);

  if (!params.allowNegativeStock && reqPieces > master.quantity) {
    throw new Error(
      `পর্যাপ্ত ডিমের মজুত নেই! বর্তমান মজুত: ${master.quantity} পিস, চাওয়া হয়েছে: ${reqPieces} পিস।`
    );
  }

  const eggBu =
    (await tx.business_units.findUnique({ where: { code: "EGG" } })) ||
    (await tx.business_units.findUnique({ where: { code: "POULTRY" } }));

  const stockRes = await recordStockMovement(
    {
      productId: master.id,
      businessUnitId: eggBu?.id,
      movementType: "SALE_OUTWARD",
      quantity: reqPieces,
      unitPrice: params.unitPrice ?? master.sellPrice,
      referenceType: params.referenceType as StockReferenceType,
      referenceId: params.referenceId,
      referenceNo: params.referenceNo,
      date: params.date || new Date(),
      note: params.note || `ডিম বিয়োগ: ${reqPieces} পিস`,
      userId: params.userId,
      allowNegativeStock: params.allowNegativeStock ?? false,
    },
    tx
  );

  return {
    productId: master.id,
    remainingPieces: stockRes.newStock,
    movementId: stockRes.movement.id,
  };
}
