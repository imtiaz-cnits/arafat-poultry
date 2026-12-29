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
  toDhakaDateColumn,
  toDhakaDateString,
} from "@/lib/financial-service";
import { logAudit } from "@/lib/audit-service";
import { convertFeedBagsToKg } from "@/lib/unit-service";

function round3(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const sign = value < 0 ? -1 : 1;
  const rounded = sign * (Math.round((Math.abs(value) + Number.EPSILON) * 1000) / 1000);
  return Object.is(rounded, -0) ? 0 : rounded;
}

function makeDomainError(message: string, statusCode: number): Error {
  const err = new Error(message) as Error & { statusCode?: number };
  err.statusCode = statusCode;
  return err;
}


async function getOrCreateFeedBusinessUnit(txOrPrisma: typeof prisma | Prisma.TransactionClient, userId?: bigint | number) {
  let feedBu = await txOrPrisma.business_units.findUnique({ where: { code: "FEED" } });
  if (!feedBu) {
    feedBu = await txOrPrisma.business_units.create({
      data: {
        code: "FEED",
        name: "পোল্ট্রি ও মাছের খাদ্য ব্যবসা",
        status: "active",
        user_id: userId ? BigInt(userId) : BigInt(1),
      },
    });
  }
  return feedBu;
}
export interface RecordFeedPurchaseParams {
  supplierId: bigint | number;
  productId: bigint | number;
  bags: number;
  bagWeightKg?: number; // default 50kg
  costPricePerBag: number;
  paidAmount?: number;
  paymentMethod?: string;
  batchNo?: string;
  expiryDate?: Date;
  date?: Date;
  referenceNo?: string;
  note?: string | null;
  userId: bigint | number;
}

export interface RecordFeedSaleParams {
  customerId: bigint | number;
  productId: bigint | number;
  bags?: number;
  kg?: number;
  sellingPrice: number; // price per bag if bags sold, or per kg if kg sold
  isPerBagSale?: boolean; // true if price is per bag, false if per kg
  paidAmount?: number;
  paymentMethod?: string;
  date?: Date;
  note?: string | null;
  userId: bigint | number;
}

export interface RecordFeedPurchaseReturnParams {
  supplierId: bigint | number;
  productId: bigint | number;
  bags: number;
  bagWeightKg?: number;
  returnPricePerBag: number;
  refundReceived?: number;
  paymentMethod?: string;
  date?: Date;
  referenceNo?: string;
  note?: string | null;
  userId: bigint | number;
}

export interface RecordFeedCustomerReturnParams {
  customerId: bigint | number;
  productId: bigint | number;
  bags: number;
  bagWeightKg?: number;
  returnPricePerBag: number;
  refundPaid?: number;
  paymentMethod?: string;
  date?: Date;
  referenceNo?: string;
  note?: string | null;
  userId: bigint | number;
}

export interface RecordInternalFeedIssueParams {
  productId: bigint | number;
  destinationType: "POULTRY_FARM" | "FISH_POND" | "FISH_BATCH";
  destinationId?: bigint | number | null;
  batchId?: bigint | number | null;
  destinationName: string;
  bags: number;
  bagWeightKg?: number; // default 50kg
  date?: Date;
  note?: string | null;
  userId: bigint | number;
}

export interface UpdateInternalFeedIssueParams {
  id: bigint | number;
  productId?: bigint | number | null;
  destinationType?: "POULTRY_FARM" | "FISH_POND" | "FISH_BATCH";
  destinationId?: bigint | number | null;
  batchId?: bigint | number | null;
  destinationName?: string | null;
  bags?: number;
  bagWeightKg?: number;
  date?: Date;
  note?: string | null;
  userId: bigint | number;
}

/**
 * Generate unique Issue Number for internal transfers
 */
function generateIssueNumber(): string {
  const d = new Date();
  const dateStr = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `ISS-${dateStr}-${randomSuffix}`;
}

/**
 * Poultry & Fish Feed Procurement (Purchase Inward)
 */
export async function recordFeedPurchase(params: RecordFeedPurchaseParams) {
  return prisma.$transaction(async (tx) => {
    const prodId = BigInt(params.productId);
    const suppId = BigInt(params.supplierId);
    const bags = Math.max(0, Number(params.bags || 0));
    const bagWeight = Number(params.bagWeightKg || 50);
    const costPerBag = Number(params.costPricePerBag || 0);
    const totalKg = convertFeedBagsToKg(bags, bagWeight);
    const totalBill = bags * costPerBag;
    const paidNum = Math.max(0, Number(params.paidAmount || 0));
    const dueNum = Math.max(0, totalBill - paidNum);
    const purDate = params.date || new Date();
    const costPerKg = bagWeight > 0 ? costPerBag / bagWeight : costPerBag;

    // Get FEED business unit
    const feedBu = await getOrCreateFeedBusinessUnit(tx, params.userId);

    // Fetch existing product for weighted average cost update
    const product = await tx.products.findUnique({ where: { id: prodId } });
    if (!product) throw new Error("Product not found");

    const currentStock = Math.max(0, parseFloat(product.quantity || "0"));
    const currentCost = parseFloat(product.cost_price || "0");
    const newTotalStock = currentStock + bags;
    const weightedAvgCost = newTotalStock > 0
      ? (currentStock * currentCost + bags * costPerBag) / newTotalStock
      : costPerBag;

    // 1. Record stock movement (in bags)
    const stockRes = await recordStockMovement(
      {
        productId: prodId,
        businessUnitId: feedBu?.id,
        movementType: "PURCHASE_INWARD",
        quantity: bags, // stock stored in bags
        unitPrice: costPerBag,
        referenceType: "PURCHASE",
        referenceNo: params.referenceNo || `PUR-FEED-${Date.now()}`,
        date: purDate,
        note: `Purchased ${bags} bags (${totalKg} kg) @ ৳${costPerBag}/bag`,
        userId: params.userId,
      },
      tx
    );

    // Update product cost_price with weighted average
    await tx.products.update({
      where: { id: prodId },
      data: {
        cost_price: weightedAvgCost.toFixed(2),
      },
    });

    // 2. Update Feed Product metadata (including batch & expiry)
    await tx.feed_products.upsert({
      where: { product_id: prodId },
      update: {
        bag_weight_kg: new Prisma.Decimal(bagWeight.toFixed(2)),
        batch_no: params.batchNo || undefined,
        expiry_date: params.expiryDate || undefined,
      },
      create: {
        product_id: prodId,
        feed_type: "Poultry/Fish Commercial Feed",
        target_type: "POULTRY",
        bag_weight_kg: new Prisma.Decimal(bagWeight.toFixed(2)),
        batch_no: params.batchNo || null,
        expiry_date: params.expiryDate || null,
        user_id: BigInt(params.userId),
      },
    });

    // 3. Update Supplier Ledger
    await recordPartyTransaction(
      {
        partyType: "SUPPLIER",
        supplierId: suppId,
        businessUnitId: feedBu?.id,
        transactionType: "INVOICE",
        referenceType: "PURCHASE",
        referenceNo: params.referenceNo,
        credit: totalBill,
        debit: paidNum,
        date: purDate,
        note: `Feed Purchase: ${bags} bags @ ৳${costPerBag}`,
        userId: params.userId,
      },
      tx
    );

    // 4. Financial Account Outflow if payment made
    if (paidNum > 0) {
      const financialAccount = await getAccountByPaymentMethod(params.paymentMethod, tx);
      if (financialAccount) {
        await recordFinancialTransaction(
          {
            accountId: financialAccount.id,
            businessUnitId: feedBu?.id,
            transactionType: "OUTFLOW",
            amount: paidNum,
            referenceType: "PURCHASE_PAYMENT",
            referenceNo: params.referenceNo,
            date: purDate,
            note: `Supplier payment for feed purchase (${params.paymentMethod || "Cash"})`,
            userId: params.userId,
          },
          tx
        );
      }
    }

    return {
      success: true,
      bags,
      totalKg,
      totalBill,
      paidAmount: paidNum,
      dueAmount: dueNum,
      costPerKg,
      weightedAvgCost,
      newStock: stockRes.newStock,
    };
  });
}

/**
 * Commercial Feed Sale (Wholesale or Retail, bag or kg)
 */
export async function recordFeedSale(params: RecordFeedSaleParams) {
  return prisma.$transaction(async (tx) => {
    const prodId = BigInt(params.productId);
    const custId = BigInt(params.customerId);
    const isPerBag = params.isPerBagSale !== false;
    const qtySold = isPerBag
      ? Math.max(0, Number(params.bags || 0))
      : Math.max(0, Number(params.kg || 0));
    const unitPrice = Number(params.sellingPrice || 0);
    const totalSaleAmount = qtySold * unitPrice;
    const paidNum = Math.max(0, Number(params.paidAmount || 0));
    const dueNum = Math.max(0, totalSaleAmount - paidNum);
    const saleDate = params.date || new Date();

    const feedBu = await getOrCreateFeedBusinessUnit(tx, params.userId);

    // Determine stock deduction: if sold in KG, convert to bags
    let stockQtyToDeduct = qtySold;
    if (!isPerBag) {
      const feedMeta = await tx.feed_products.findUnique({ where: { product_id: prodId } });
      const bagWeight = feedMeta ? Number(feedMeta.bag_weight_kg) : 50;
      stockQtyToDeduct = bagWeight > 0 ? qtySold / bagWeight : qtySold;
    }

    // 1. Deduct stock atomically
    const stockRes = await recordStockMovement(
      {
        productId: prodId,
        businessUnitId: feedBu?.id,
        movementType: "SALE_OUTWARD",
        quantity: stockQtyToDeduct,
        unitPrice,
        referenceType: "ORDER",
        date: saleDate,
        note: `Sold ${qtySold} ${isPerBag ? "bags" : "kg"} (${stockQtyToDeduct} bags deducted) @ ৳${unitPrice}`,
        userId: params.userId,
      },
      tx
    );

    // 2. Update Customer Ledger
    await recordPartyTransaction(
      {
        partyType: "CUSTOMER",
        customerId: custId,
        businessUnitId: feedBu?.id,
        transactionType: "INVOICE",
        referenceType: "ORDER",
        debit: totalSaleAmount,
        credit: paidNum,
        date: saleDate,
        note: `Feed Sale: ${qtySold} ${isPerBag ? "bags" : "kg"} @ ৳${unitPrice}`,
        userId: params.userId,
      },
      tx
    );

    // 3. Record Financial Inflow if paid
    if (paidNum > 0) {
      const financialAccount = await getAccountByPaymentMethod(params.paymentMethod, tx);
      if (financialAccount) {
        await recordFinancialTransaction(
          {
            accountId: financialAccount.id,
            businessUnitId: feedBu?.id,
            transactionType: "INFLOW",
            amount: paidNum,
            referenceType: "SALE_PAYMENT",
            date: saleDate,
            note: `Payment received for Feed Sale (${params.paymentMethod || "Cash"})`,
            userId: params.userId,
          },
          tx
        );
      }
    }

    return {
      success: true,
      quantitySold: qtySold,
      stockBagsDeducted: stockQtyToDeduct,
      totalSaleAmount,
      paidAmount: paidNum,
      dueAmount: dueNum,
      remainingStock: stockRes.newStock,
    };
  });
}

/**
 * Purchase Return to Supplier (Feed Return Outward)
 */
export async function recordFeedPurchaseReturn(params: RecordFeedPurchaseReturnParams) {
  return prisma.$transaction(async (tx) => {
    const prodId = BigInt(params.productId);
    const suppId = BigInt(params.supplierId);
    const bags = Math.max(0, Number(params.bags || 0));
    const returnPrice = Number(params.returnPricePerBag || 0);
    const totalReturnBill = bags * returnPrice;
    const refundReceived = Math.max(0, Number(params.refundReceived || 0));
    const returnDate = params.date || new Date();

    const feedBu = await getOrCreateFeedBusinessUnit(tx, params.userId);

    // 1. Deduct stock via PURCHASE_RETURN_OUTWARD
    const stockRes = await recordStockMovement(
      {
        productId: prodId,
        businessUnitId: feedBu?.id,
        movementType: "PURCHASE_RETURN_OUTWARD",
        quantity: bags,
        unitPrice: returnPrice,
        referenceType: "PURCHASE_RETURN",
        referenceNo: params.referenceNo || `PRET-FEED-${Date.now()}`,
        date: returnDate,
        note: `Returned ${bags} bags feed to supplier`,
        userId: params.userId,
      },
      tx
    );

    // 2. Update Supplier Ledger: Debit supplier (reduces supplier payable)
    await recordPartyTransaction(
      {
        partyType: "SUPPLIER",
        supplierId: suppId,
        businessUnitId: feedBu?.id,
        transactionType: "PURCHASE_RETURN",
        referenceType: "PURCHASE_RETURN",
        referenceNo: params.referenceNo,
        debit: totalReturnBill,
        credit: refundReceived,
        date: returnDate,
        note: `Feed Purchase Return: ${bags} bags @ ৳${returnPrice}`,
        userId: params.userId,
      },
      tx
    );

    // 3. Financial Inflow if cash/bank refund received
    if (refundReceived > 0) {
      const financialAccount = await getAccountByPaymentMethod(params.paymentMethod, tx);
      if (financialAccount) {
        await recordFinancialTransaction(
          {
            accountId: financialAccount.id,
            businessUnitId: feedBu?.id,
            transactionType: "INFLOW",
            amount: refundReceived,
            referenceType: "REFUND_RECEIVED",
            referenceNo: params.referenceNo,
            date: returnDate,
            note: `Supplier refund for feed purchase return (${params.paymentMethod || "Cash"})`,
            userId: params.userId,
          },
          tx
        );
      }
    }

    return {
      success: true,
      bagsReturned: bags,
      totalReturnBill,
      refundReceived,
      remainingStock: stockRes.newStock,
    };
  });
}

/**
 * Customer Return (Feed Sale Return Inward)
 */
export async function recordFeedCustomerReturn(params: RecordFeedCustomerReturnParams) {
  return prisma.$transaction(async (tx) => {
    const prodId = BigInt(params.productId);
    const custId = BigInt(params.customerId);
    const bags = Math.max(0, Number(params.bags || 0));
    const returnPrice = Number(params.returnPricePerBag || 0);
    const totalReturnBill = bags * returnPrice;
    const refundPaid = Math.max(0, Number(params.refundPaid || 0));
    const returnDate = params.date || new Date();

    const feedBu = await getOrCreateFeedBusinessUnit(tx, params.userId);

    // 1. Inward stock via SALE_RETURN_INWARD
    const stockRes = await recordStockMovement(
      {
        productId: prodId,
        businessUnitId: feedBu?.id,
        movementType: "SALE_RETURN_INWARD",
        quantity: bags,
        unitPrice: returnPrice,
        referenceType: "SALE_RETURN",
        referenceNo: params.referenceNo || `CRET-FEED-${Date.now()}`,
        date: returnDate,
        note: `Customer returned ${bags} bags feed`,
        userId: params.userId,
      },
      tx
    );

    // 2. Update Customer Ledger: Credit customer (reduces customer receivable)
    await recordPartyTransaction(
      {
        partyType: "CUSTOMER",
        customerId: custId,
        businessUnitId: feedBu?.id,
        transactionType: "SALE_RETURN",
        referenceType: "SALE_RETURN",
        referenceNo: params.referenceNo,
        debit: refundPaid,
        credit: totalReturnBill,
        date: returnDate,
        note: `Feed Customer Return: ${bags} bags @ ৳${returnPrice}`,
        userId: params.userId,
      },
      tx
    );

    // 3. Financial Outflow if cash/bank refund was paid back
    if (refundPaid > 0) {
      const financialAccount = await getAccountByPaymentMethod(params.paymentMethod, tx);
      if (financialAccount) {
        await recordFinancialTransaction(
          {
            accountId: financialAccount.id,
            businessUnitId: feedBu?.id,
            transactionType: "OUTFLOW",
            amount: refundPaid,
            referenceType: "REFUND_PAID",
            referenceNo: params.referenceNo,
            date: returnDate,
            note: `Refund paid to customer for returned feed (${params.paymentMethod || "Cash"})`,
            userId: params.userId,
          },
          tx
        );
      }
    }

    return {
      success: true,
      bagsReturned: bags,
      totalReturnBill,
      refundPaid,
      remainingStock: stockRes.newStock,
    };
  });
}

/**
 * Resolve & lock destination entity (`poultry_flocks` or `fish_batches` / `fish_ponds`) inside `$transaction`.
 * Never confuses `pond_id` with `fish_batches.id`:
 * - When `batchId` is provided or `destinationType === "FISH_BATCH"`, strictly locks `fish_batches.id`.
 * - When `destinationType === "FISH_POND"` and `destinationId` is provided without `batchId`, strictly
 *   verifies `fish_ponds.id` and resolves that pond's active batch by `pond_id`.
 */
async function resolveAndLockFeedDestination(
  tx: Prisma.TransactionClient,
  params: {
    destinationType: string;
    destinationId?: bigint | number | null;
    batchId?: bigint | number | null;
  }
): Promise<{
  kind: "POULTRY_FARM" | "FISH_BATCH" | "NONE";
  flock?: { id: bigint; feed_consumed_kg: Prisma.Decimal; total_expenses: Prisma.Decimal };
  batch?: { id: bigint; pond_id: bigint; accumulated_feed_cost: Prisma.Decimal };
}> {
  if (params.destinationType === "POULTRY_FARM") {
    if (!params.destinationId) return { kind: "NONE" };
    const flockId = parsePositiveIntId(params.destinationId);
    if (!flockId) {
      throw makeDomainError("সঠিক মুরগির শেড/ফ্লক আইডি প্রদান করুন", 400);
    }
    const lockedFlocks = await tx.$queryRaw<
      Array<{ id: bigint; feed_consumed_kg: Prisma.Decimal; total_expenses: Prisma.Decimal }>
    >`SELECT id, feed_consumed_kg, total_expenses FROM poultry_flocks WHERE id = ${flockId} FOR UPDATE`;
    if (!lockedFlocks[0]) {
      throw makeDomainError("নির্বাচিত মুরগির শেড/ফ্লক পাওয়া যায়নি", 404);
    }
    return { kind: "POULTRY_FARM", flock: lockedFlocks[0] };
  }

  if (params.batchId) {
    const bId = parsePositiveIntId(params.batchId);
    if (!bId) {
      throw makeDomainError("সঠিক মাছের ব্যাচ আইডি প্রদান করুন", 400);
    }
    const lockedBatches = await tx.$queryRaw<
      Array<{ id: bigint; pond_id: bigint; accumulated_feed_cost: Prisma.Decimal }>
    >`SELECT id, pond_id, accumulated_feed_cost FROM fish_batches WHERE id = ${bId} FOR UPDATE`;
    if (!lockedBatches[0]) {
      throw makeDomainError("নির্বাচিত মাছের ব্যাচ পাওয়া যায়নি", 404);
    }
    return { kind: "FISH_BATCH", batch: lockedBatches[0] };
  }

  if (params.destinationType === "FISH_BATCH" && params.destinationId) {
    const bId = parsePositiveIntId(params.destinationId);
    if (!bId) {
      throw makeDomainError("সঠিক মাছের ব্যাচ আইডি প্রদান করুন", 400);
    }
    const lockedBatches = await tx.$queryRaw<
      Array<{ id: bigint; pond_id: bigint; accumulated_feed_cost: Prisma.Decimal }>
    >`SELECT id, pond_id, accumulated_feed_cost FROM fish_batches WHERE id = ${bId} FOR UPDATE`;
    if (!lockedBatches[0]) {
      throw makeDomainError("নির্বাচিত মাছের ব্যাচ পাওয়া যায়নি", 404);
    }
    return { kind: "FISH_BATCH", batch: lockedBatches[0] };
  }

  if (params.destinationType === "FISH_POND" && params.destinationId) {
    const pondId = parsePositiveIntId(params.destinationId);
    if (!pondId) {
      throw makeDomainError("সঠিক পুকুর আইডি প্রদান করুন", 400);
    }
    const lockedPonds = await tx.$queryRaw<
      Array<{ id: bigint }>
    >`SELECT id FROM fish_ponds WHERE id = ${pondId} FOR UPDATE`;
    if (!lockedPonds[0]) {
      throw makeDomainError("নির্বাচিত পুকুর পাওয়া যায়নি", 404);
    }
    const activeBatches = await tx.$queryRaw<
      Array<{ id: bigint; pond_id: bigint; accumulated_feed_cost: Prisma.Decimal }>
    >`SELECT id, pond_id, accumulated_feed_cost FROM fish_batches WHERE pond_id = ${pondId} AND status IN ('ACTIVE', 'PARTIALLY_HARVESTED') ORDER BY id DESC LIMIT 1 FOR UPDATE`;
    if (activeBatches[0]) {
      return { kind: "FISH_BATCH", batch: activeBatches[0] };
    }
    return { kind: "NONE" };
  }

  return { kind: "NONE" };
}

/**
 * Resolve & lock existing destination for reverting historical feed issue on PUT/DELETE.
 */
async function resolveAndLockExistingIssueDestination(
  tx: Prisma.TransactionClient,
  issue: {
    destination_type: string;
    destination_id: bigint | null;
    note: string | null;
  }
): Promise<{
  kind: "POULTRY_FARM" | "FISH_BATCH" | "NONE";
  flock?: { id: bigint; feed_consumed_kg: Prisma.Decimal; total_expenses: Prisma.Decimal };
  batch?: { id: bigint; pond_id: bigint; accumulated_feed_cost: Prisma.Decimal };
}> {
  if (issue.destination_type === "POULTRY_FARM" && issue.destination_id) {
    const lockedFlocks = await tx.$queryRaw<
      Array<{ id: bigint; feed_consumed_kg: Prisma.Decimal; total_expenses: Prisma.Decimal }>
    >`SELECT id, feed_consumed_kg, total_expenses FROM poultry_flocks WHERE id = ${issue.destination_id} FOR UPDATE`;
    if (lockedFlocks[0]) {
      return { kind: "POULTRY_FARM", flock: lockedFlocks[0] };
    }
    return { kind: "NONE" };
  }

  if (issue.destination_type === "FISH_POND" || issue.destination_type === "FISH_BATCH") {
    const batchMatch = (issue.note || "").match(/\[FISH_BATCH:(\d+)\]/);
    if (batchMatch?.[1]) {
      const explicitBatchId = BigInt(batchMatch[1]);
      const lockedBatches = await tx.$queryRaw<
        Array<{ id: bigint; pond_id: bigint; accumulated_feed_cost: Prisma.Decimal }>
      >`SELECT id, pond_id, accumulated_feed_cost FROM fish_batches WHERE id = ${explicitBatchId} FOR UPDATE`;
      if (lockedBatches[0]) {
        return { kind: "FISH_BATCH", batch: lockedBatches[0] };
      }
    }

    if (issue.destination_id) {
      if (issue.destination_type === "FISH_BATCH") {
        const lockedBatches = await tx.$queryRaw<
          Array<{ id: bigint; pond_id: bigint; accumulated_feed_cost: Prisma.Decimal }>
        >`SELECT id, pond_id, accumulated_feed_cost FROM fish_batches WHERE id = ${issue.destination_id} FOR UPDATE`;
        if (lockedBatches[0]) return { kind: "FISH_BATCH", batch: lockedBatches[0] };
      } else {
        const byPond = await tx.$queryRaw<
          Array<{ id: bigint; pond_id: bigint; accumulated_feed_cost: Prisma.Decimal }>
        >`SELECT id, pond_id, accumulated_feed_cost FROM fish_batches WHERE pond_id = ${issue.destination_id} ORDER BY id DESC LIMIT 1 FOR UPDATE`;
        if (byPond[0]) return { kind: "FISH_BATCH", batch: byPond[0] };
      }
    }
  }

  return { kind: "NONE" };
}

/**
 * MANDATORY: Internal Feed Issue Engine
 * Transfers feed inventory directly to farm sheds or fish ponds.
 * STRICT CRITERIA:
 * 1. Feed Trading stock decreases by the exact quantity.
 * 2. Receiving destination is allocated the feed cost.
 * 3. NO external sales invoice is created.
 * 4. NO customer receivable is created.
 * 5. NO sales revenue is credited.
 */
export async function recordInternalFeedIssue(params: RecordInternalFeedIssueParams) {
  const prodId = parsePositiveIntId(params.productId);
  if (!prodId) {
    throw makeDomainError("সঠিক ফিড পণ্য আইডি প্রদান করুন", 400);
  }
  const rawBags = parseFinitePositive(params.bags);
  if (rawBags === null) {
    throw makeDomainError("বস্তার পরিমাণ অবশ্যই ০-এর বেশি হতে হবে", 400);
  }
  const rawBagWeight = parseFinitePositive(params.bagWeightKg ?? 50);
  if (rawBagWeight === null) {
    throw makeDomainError("বস্তার ওজন (কেজি) অবশ্যই ০-এর বেশি হতে হবে", 400);
  }
  const bags = round3(rawBags);
  const bagWeight = round2(rawBagWeight);
  const totalKg = round3(convertFeedBagsToKg(bags, bagWeight));
  const issueDateCol = toDhakaDateColumn(params.date);
  const issueCode = generateIssueNumber();

  return prisma.$transaction(async (tx) => {
    // 1. Lock feed product FOR UPDATE before reading cost_price & stock
    const lockedProds = await tx.$queryRaw<
      Array<{ id: bigint; product_name: string; cost_price: string | null; quantity: string | null }>
    >`SELECT id, product_name, cost_price, quantity FROM products WHERE id = ${prodId} FOR UPDATE`;
    const product = lockedProds[0];
    if (!product) {
      throw makeDomainError("ফিড পণ্য পাওয়া যায়নি", 404);
    }

    // 2. Validate & lock destination (strict pond vs batch separation, never colliding IDs)
    const destTarget = await resolveAndLockFeedDestination(tx, {
      destinationType: params.destinationType,
      destinationId: params.destinationId,
      batchId: params.batchId,
    });

    const costPricePerBag = round2(parseFloat(product.cost_price || "0") || 0);
    const unitCostPerKg = bagWeight > 0 ? round2(costPricePerBag / bagWeight) : costPricePerBag;
    const totalFeedCost = round2(bags * costPricePerBag);

    // Get source business unit (FEED)
    const feedBu = await getOrCreateFeedBusinessUnit(tx, params.userId);

    // 3. Deduct stock atomically with INTERNAL_ISSUE_OUTWARD movement
    const stockRes = await recordStockMovement(
      {
        productId: prodId,
        businessUnitId: feedBu.id,
        movementType: "INTERNAL_ISSUE_OUTWARD",
        quantity: bags,
        unitPrice: costPricePerBag,
        referenceType: "INTERNAL_TRANSFER",
        referenceNo: issueCode,
        date: issueDateCol,
        note: `Internal Issue: ${bags} bags (${totalKg} kg) issued to ${params.destinationName}`,
        userId: params.userId,
      },
      tx
    );

    const cleanedInputNote = (params.note || "").replace(/\s*\[FISH_BATCH:\d+\]/g, "").trim();
    const storedNote =
      destTarget.kind === "FISH_BATCH" && destTarget.batch
        ? [cleanedInputNote, `[FISH_BATCH:${destTarget.batch.id}]`].filter(Boolean).join(" ")
        : cleanedInputNote || null;

    const storedDestId =
      params.destinationType === "FISH_BATCH" && destTarget.batch
        ? destTarget.batch.id
        : params.destinationId
        ? BigInt(params.destinationId)
        : null;

    // 4. Record in internal_feed_issues table
    const issueRecord = await tx.internal_feed_issues.create({
      data: {
        issue_no: issueCode,
        product_id: prodId,
        source_business_unit_id: feedBu.id,
        destination_type: params.destinationType,
        destination_id: storedDestId,
        destination_name: params.destinationName,
        bags: new Prisma.Decimal(bags.toFixed(2)),
        bag_weight_kg: new Prisma.Decimal(bagWeight.toFixed(2)),
        total_kg: new Prisma.Decimal(totalKg.toFixed(3)),
        unit_cost_per_kg: new Prisma.Decimal(unitCostPerKg.toFixed(2)),
        total_cost: new Prisma.Decimal(totalFeedCost.toFixed(2)),
        date: issueDateCol,
        note: storedNote,
        user_id: BigInt(params.userId),
      },
    });

    // 5. Update destination batch/flock feed consumption & costs atomically
    if (destTarget.kind === "FISH_BATCH" && destTarget.batch) {
      const prevFeedCost = round2(Number(destTarget.batch.accumulated_feed_cost || 0));
      await tx.fish_batches.update({
        where: { id: destTarget.batch.id },
        data: {
          accumulated_feed_cost: new Prisma.Decimal(round2(prevFeedCost + totalFeedCost).toFixed(2)),
        },
      });
    } else if (destTarget.kind === "POULTRY_FARM" && destTarget.flock) {
      const prevFeedKg = round3(Number(destTarget.flock.feed_consumed_kg || 0));
      const prevExp = round2(Number(destTarget.flock.total_expenses || 0));
      await tx.poultry_flocks.update({
        where: { id: destTarget.flock.id },
        data: {
          feed_consumed_kg: new Prisma.Decimal(round3(prevFeedKg + totalKg).toFixed(3)),
          total_expenses: new Prisma.Decimal(round2(prevExp + totalFeedCost).toFixed(2)),
        },
      });
    }

    // 6. Audit Log
    await logAudit(
      {
        userId: params.userId,
        action: "CREATE",
        entityType: "INTERNAL_FEED_ISSUE",
        entityId: String(issueRecord.id),
        newValues: {
          issue_no: issueCode,
          destination: params.destinationName,
          bags,
          total_kg: totalKg,
          cost: totalFeedCost,
        },
      },
      tx
    );

    return {
      issueRecord,
      issueCode,
      bagsIssued: bags,
      totalKg,
      unitCostPerKg,
      totalCostAllocated: totalFeedCost,
      remainingFeedStock: stockRes.newStock,
      destinationName: params.destinationName,
    };
  });
}

/**
 * Update an existing Internal Feed Issue atomically inside `$transaction` with FOR UPDATE locks,
 * reverting old stock movement & destination cost/kg before applying the updated values.
 */
export async function updateInternalFeedIssue(params: UpdateInternalFeedIssueParams) {
  const issueId = parsePositiveIntId(params.id);
  if (!issueId) {
    throw makeDomainError("সঠিক রেকর্ড আইডি আবশ্যক", 400);
  }
  if (params.bags !== undefined) {
    const validBags = parseFinitePositive(params.bags);
    if (validBags === null) {
      throw makeDomainError("বস্তার পরিমাণ অবশ্যই ০-এর বেশি হতে হবে", 400);
    }
  }
  if (params.bagWeightKg !== undefined) {
    const validW = parseFinitePositive(params.bagWeightKg);
    if (validW === null) {
      throw makeDomainError("বস্তার ওজন (কেজি) অবশ্যই ০-এর বেশি হতে হবে", 400);
    }
  }

  return prisma.$transaction(async (tx) => {
    // 1. Lock existing issue row inside transaction
    const lockedIssues = await tx.$queryRaw<
      Array<{
        id: bigint;
        issue_no: string;
        product_id: bigint;
        source_business_unit_id: bigint;
        destination_type: string;
        destination_id: bigint | null;
        destination_name: string | null;
        bags: Prisma.Decimal;
        bag_weight_kg: Prisma.Decimal;
        total_kg: Prisma.Decimal;
        unit_cost_per_kg: Prisma.Decimal;
        total_cost: Prisma.Decimal;
        date: Date;
        note: string | null;
      }>
    >`SELECT id, issue_no, product_id, source_business_unit_id, destination_type, destination_id, destination_name, bags, bag_weight_kg, total_kg, unit_cost_per_kg, total_cost, date, note FROM internal_feed_issues WHERE id = ${issueId} FOR UPDATE`;
    const existing = lockedIssues[0];
    if (!existing) {
      throw makeDomainError("হস্তান্তর রেকর্ড পাওয়া যায়নি", 404);
    }

    const newProdId = params.productId ? parsePositiveIntId(params.productId) : existing.product_id;
    if (!newProdId) {
      throw makeDomainError("সঠিক ফিড পণ্য আইডি প্রদান করুন", 400);
    }

    // 2. Lock involved product row(s) in ascending ID order
    const lockProdIds =
      existing.product_id === newProdId
        ? [existing.product_id]
        : existing.product_id < newProdId
        ? [existing.product_id, newProdId]
        : [newProdId, existing.product_id];

    const lockedCostMap = new Map<string, number>();
    for (const pId of lockProdIds) {
      const pRows = await tx.$queryRaw<
        Array<{ id: bigint; cost_price: string | null }>
      >`SELECT id, cost_price FROM products WHERE id = ${pId} FOR UPDATE`;
      if (!pRows[0]) {
        throw makeDomainError("ফিড পণ্য পাওয়া যায়নি", 404);
      }
      lockedCostMap.set(String(pId), round2(parseFloat(pRows[0].cost_price || "0") || 0));
    }

    // 3. Revert old destination expenses/feed consumption inside lock
    const oldDest = await resolveAndLockExistingIssueDestination(tx, existing);
    const oldCost = round2(Number(existing.total_cost || 0));
    const oldKg = round3(Number(existing.total_kg || 0));

    if (oldDest.kind === "FISH_BATCH" && oldDest.batch) {
      const nextAcc = Math.max(0, round2(Number(oldDest.batch.accumulated_feed_cost || 0) - oldCost));
      await tx.fish_batches.update({
        where: { id: oldDest.batch.id },
        data: { accumulated_feed_cost: new Prisma.Decimal(nextAcc.toFixed(2)) },
      });
    } else if (oldDest.kind === "POULTRY_FARM" && oldDest.flock) {
      const nextFeedKg = Math.max(0, round3(Number(oldDest.flock.feed_consumed_kg || 0) - oldKg));
      const nextExp = Math.max(0, round2(Number(oldDest.flock.total_expenses || 0) - oldCost));
      await tx.poultry_flocks.update({
        where: { id: oldDest.flock.id },
        data: {
          feed_consumed_kg: new Prisma.Decimal(nextFeedKg.toFixed(3)),
          total_expenses: new Prisma.Decimal(nextExp.toFixed(2)),
        },
      });
    }

    // 4. Reverse previous stock deduction via recordStockMovement (never overwrite products.quantity directly)
    const origMove = await tx.stock_movements.findFirst({
      where: {
        reference_type: "INTERNAL_TRANSFER",
        reference_no: existing.issue_no,
        movement_type: "INTERNAL_ISSUE_OUTWARD",
      },
      orderBy: { id: "desc" },
    });
    const oldMovedBags = round3(Number(origMove?.quantity ?? existing.bags ?? 0));
    const oldBagUnitPrice = round2(
      Number(origMove?.unit_price ?? (oldMovedBags > 0 ? oldCost / oldMovedBags : 0))
    );
    const feedBu = await getOrCreateFeedBusinessUnit(tx, params.userId);
    const updateDateCol = params.date ? toDhakaDateColumn(params.date) : existing.date;

    if (oldMovedBags > 0) {
      await recordStockMovement(
        {
          productId: existing.product_id,
          businessUnitId: feedBu.id,
          movementType: "INTERNAL_ISSUE_INWARD",
          quantity: oldMovedBags,
          unitPrice: oldBagUnitPrice,
          referenceType: "INTERNAL_TRANSFER",
          referenceNo: existing.issue_no,
          date: updateDateCol,
          note: `Reversal for edit of ${existing.issue_no}`,
          userId: params.userId,
        },
        tx
      );
    }

    // 5. Resolve & lock new destination (if target changed or kept)
    const destType = params.destinationType || (existing.destination_type as "POULTRY_FARM" | "FISH_POND" | "FISH_BATCH");
    const destId =
      params.destinationId !== undefined
        ? params.destinationId
          ? parsePositiveIntId(params.destinationId)
          : null
        : existing.destination_id;
    const oldBatchMatch = (existing.note || "").match(/\[FISH_BATCH:(\d+)\]/);
    const effectiveBatchId =
      params.batchId !== undefined
        ? params.batchId
        : params.destinationId === undefined && oldBatchMatch?.[1]
        ? BigInt(oldBatchMatch[1])
        : null;

    const newDest = await resolveAndLockFeedDestination(tx, {
      destinationType: destType,
      destinationId: destId,
      batchId: effectiveBatchId,
    });

    const newBags = round3(params.bags !== undefined ? Number(params.bags) : oldMovedBags);
    const newBagWeight = round2(
      params.bagWeightKg !== undefined ? Number(params.bagWeightKg) : Number(existing.bag_weight_kg || 50)
    );
    const newTotalKg = round3(convertFeedBagsToKg(newBags, newBagWeight));
    const costPerBag = lockedCostMap.get(String(newProdId)) ?? 0;
    const newUnitCostPerKg = newBagWeight > 0 ? round2(costPerBag / newBagWeight) : costPerBag;
    const newTotalCost = round2(newBags * costPerBag);
    const destName = (params.destinationName ?? existing.destination_name ?? "").trim() || existing.destination_name || "";

    // 6. Apply new stock deduction atomically via recordStockMovement
    await recordStockMovement(
      {
        productId: newProdId,
        businessUnitId: feedBu.id,
        movementType: "INTERNAL_ISSUE_OUTWARD",
        quantity: newBags,
        unitPrice: costPerBag,
        referenceType: "INTERNAL_TRANSFER",
        referenceNo: existing.issue_no,
        date: updateDateCol,
        note: `Updated Internal Issue ${existing.issue_no}: ${newBags} bags (${newTotalKg} kg) to ${destName}`,
        userId: params.userId,
      },
      tx
    );

    // 7. Apply updated cost/feed consumption to target flock or batch
    if (newDest.kind === "FISH_BATCH" && newDest.batch) {
      const freshBatchRows = await tx.$queryRaw<
        Array<{ id: bigint; accumulated_feed_cost: Prisma.Decimal }>
      >`SELECT id, accumulated_feed_cost FROM fish_batches WHERE id = ${newDest.batch.id} FOR UPDATE`;
      const curAcc = round2(Number(freshBatchRows[0]?.accumulated_feed_cost || 0));
      await tx.fish_batches.update({
        where: { id: newDest.batch.id },
        data: { accumulated_feed_cost: new Prisma.Decimal(round2(curAcc + newTotalCost).toFixed(2)) },
      });
    } else if (newDest.kind === "POULTRY_FARM" && newDest.flock) {
      const freshFlockRows = await tx.$queryRaw<
        Array<{ id: bigint; feed_consumed_kg: Prisma.Decimal; total_expenses: Prisma.Decimal }>
      >`SELECT id, feed_consumed_kg, total_expenses FROM poultry_flocks WHERE id = ${newDest.flock.id} FOR UPDATE`;
      const curKg = round3(Number(freshFlockRows[0]?.feed_consumed_kg || 0));
      const curExp = round2(Number(freshFlockRows[0]?.total_expenses || 0));
      await tx.poultry_flocks.update({
        where: { id: newDest.flock.id },
        data: {
          feed_consumed_kg: new Prisma.Decimal(round3(curKg + newTotalKg).toFixed(3)),
          total_expenses: new Prisma.Decimal(round2(curExp + newTotalCost).toFixed(2)),
        },
      });
    }

    const baseCleanNote = (params.note !== undefined ? params.note || "" : existing.note || "")
      .replace(/\s*\[FISH_BATCH:\d+\]/g, "")
      .trim();
    const updatedNote =
      newDest.kind === "FISH_BATCH" && newDest.batch
        ? [baseCleanNote, `[FISH_BATCH:${newDest.batch.id}]`].filter(Boolean).join(" ")
        : baseCleanNote || null;

    const updated = await tx.internal_feed_issues.update({
      where: { id: issueId },
      data: {
        product_id: newProdId,
        destination_type: destType,
        destination_id:
          destType === "FISH_BATCH" && newDest.batch ? newDest.batch.id : destId,
        destination_name: destName,
        bags: new Prisma.Decimal(newBags.toFixed(2)),
        bag_weight_kg: new Prisma.Decimal(newBagWeight.toFixed(2)),
        total_kg: new Prisma.Decimal(newTotalKg.toFixed(3)),
        unit_cost_per_kg: new Prisma.Decimal(newUnitCostPerKg.toFixed(2)),
        total_cost: new Prisma.Decimal(newTotalCost.toFixed(2)),
        date: updateDateCol,
        note: updatedNote,
      },
    });

    await logAudit(
      {
        userId: params.userId,
        action: "UPDATE",
        entityType: "INTERNAL_FEED_ISSUE",
        entityId: String(issueId),
        oldValues: { bags: oldMovedBags, total_kg: oldKg, total_cost: oldCost },
        newValues: { bags: newBags, total_kg: newTotalKg, total_cost: newTotalCost, destination: destName },
      },
      tx
    );

    return { updated, issueNo: existing.issue_no, bags: newBags, totalKg: newTotalKg, totalCost: newTotalCost };
  });
}

/**
 * Delete/cancel an Internal Feed Issue atomically inside `$transaction` with FOR UPDATE locks,
 * reverting stock via `recordStockMovement` and restoring destination flock/batch metrics.
 */
export async function deleteInternalFeedIssue(id: bigint | number, userId: bigint | number) {
  const issueId = parsePositiveIntId(id);
  if (!issueId) {
    throw makeDomainError("সঠিক রেকর্ড আইডি আবশ্যক", 400);
  }

  return prisma.$transaction(async (tx) => {
    const lockedIssues = await tx.$queryRaw<
      Array<{
        id: bigint;
        issue_no: string;
        product_id: bigint;
        destination_type: string;
        destination_id: bigint | null;
        bags: Prisma.Decimal;
        total_kg: Prisma.Decimal;
        total_cost: Prisma.Decimal;
        note: string | null;
      }>
    >`SELECT id, issue_no, product_id, destination_type, destination_id, bags, total_kg, total_cost, note FROM internal_feed_issues WHERE id = ${issueId} FOR UPDATE`;
    const issue = lockedIssues[0];
    if (!issue) {
      throw makeDomainError("হস্তান্তর রেকর্ড পাওয়া যায়নি", 404);
    }

    const origMove = await tx.stock_movements.findFirst({
      where: {
        reference_type: "INTERNAL_TRANSFER",
        reference_no: issue.issue_no,
        movement_type: "INTERNAL_ISSUE_OUTWARD",
      },
      orderBy: { id: "desc" },
    });
    const bagsToRestore = round3(Number(origMove?.quantity ?? issue.bags ?? 0));
    const restoreUnitPrice = round2(
      Number(origMove?.unit_price ?? (bagsToRestore > 0 ? Number(issue.total_cost) / bagsToRestore : 0))
    );
    const feedBu = await getOrCreateFeedBusinessUnit(tx, userId);

    if (bagsToRestore > 0) {
      await recordStockMovement(
        {
          productId: issue.product_id,
          businessUnitId: feedBu.id,
          movementType: "INTERNAL_ISSUE_INWARD",
          quantity: bagsToRestore,
          unitPrice: restoreUnitPrice,
          referenceType: "INTERNAL_TRANSFER",
          referenceNo: issue.issue_no,
          date: toDhakaDateColumn(new Date()),
          note: `Cancellation of Internal Issue ${issue.issue_no}: restored ${bagsToRestore} bags`,
          userId,
        },
        tx
      );
    }

    const oldDest = await resolveAndLockExistingIssueDestination(tx, issue);
    const oldCost = round2(Number(issue.total_cost || 0));
    const oldKg = round3(Number(issue.total_kg || 0));

    if (oldDest.kind === "FISH_BATCH" && oldDest.batch) {
      const nextAcc = Math.max(0, round2(Number(oldDest.batch.accumulated_feed_cost || 0) - oldCost));
      await tx.fish_batches.update({
        where: { id: oldDest.batch.id },
        data: { accumulated_feed_cost: new Prisma.Decimal(nextAcc.toFixed(2)) },
      });
    } else if (oldDest.kind === "POULTRY_FARM" && oldDest.flock) {
      const nextFeedKg = Math.max(0, round3(Number(oldDest.flock.feed_consumed_kg || 0) - oldKg));
      const nextExp = Math.max(0, round2(Number(oldDest.flock.total_expenses || 0) - oldCost));
      await tx.poultry_flocks.update({
        where: { id: oldDest.flock.id },
        data: {
          feed_consumed_kg: new Prisma.Decimal(nextFeedKg.toFixed(3)),
          total_expenses: new Prisma.Decimal(nextExp.toFixed(2)),
        },
      });
    }

    await tx.internal_feed_issues.delete({ where: { id: issueId } });

    await logAudit(
      {
        userId,
        action: "DELETE",
        entityType: "INTERNAL_FEED_ISSUE",
        entityId: String(issueId),
        oldValues: { issue_no: issue.issue_no, bags: bagsToRestore, total_kg: oldKg, total_cost: oldCost },
      },
      tx
    );

    return {
      issueNo: issue.issue_no,
      restoredBags: bagsToRestore,
      restoredKg: oldKg,
      revertedCost: oldCost,
    };
  });
}

/**
 * Feed Stock & Profitability Summary
 */
export async function getFeedStockAndProfitability() {
  const feedBu = await getOrCreateFeedBusinessUnit(prisma);

  // Get all stock movements related to feed in chronological order for adjustment tracking
  const movements = await prisma.stock_movements.findMany({
    where: {
      OR: [
        { business_unit_id: feedBu?.id },
        { movement_type: { in: ["INTERNAL_ISSUE_OUTWARD", "INTERNAL_ISSUE_INWARD"] } },
      ],
    },
    orderBy: { id: "asc" },
    include: {
      products: { select: { product_name: true, quantity: true, cost_price: true, sell_price: true } },
    },
  });

  const internalIssues = await prisma.internal_feed_issues.findMany({
    orderBy: { id: "desc" },
    include: {
      products: { select: { product_name: true } },
    },
  });

  // Calculate aggregations including return and adjustment movements
  let totalPurchasedBags = 0;
  let totalPurchasedCost = 0;
  let totalSoldBags = 0;
  let totalSalesRevenue = 0;
  let totalIssuedBags = 0;
  let totalIssuedCost = 0;
  let netAdjustmentsBags = 0;
  const lastStockAfterByProd = new Map<string, number>();

  for (const m of movements) {
    const q = Number(m.quantity);
    const val = Number(m.total_value);
    const prodKey = String(m.product_id);
    const prevAfter = lastStockAfterByProd.get(prodKey) ?? 0;
    const curAfter = Number(m.stock_after);

    if (m.movement_type === "PURCHASE_INWARD") {
      totalPurchasedBags += q;
      totalPurchasedCost += val;
    } else if (m.movement_type === "PURCHASE_RETURN_OUTWARD") {
      totalPurchasedBags -= q;
      totalPurchasedCost -= val;
    } else if (m.movement_type === "SALE_OUTWARD") {
      totalSoldBags += q;
      totalSalesRevenue += val;
    } else if (m.movement_type === "SALE_RETURN_INWARD" || m.movement_type === "RETURN_INWARD") {
      totalSoldBags -= q;
      totalSalesRevenue -= val;
    } else if (m.movement_type === "INTERNAL_ISSUE_OUTWARD") {
      totalIssuedBags += q;
      totalIssuedCost += val;
    } else if (m.movement_type === "INTERNAL_ISSUE_INWARD") {
      totalIssuedBags -= q;
      totalIssuedCost -= val;
    } else if (m.movement_type === "DAMAGE_LOSS") {
      netAdjustmentsBags -= q;
    } else if (m.movement_type === "ADJUSTMENT") {
      if (curAfter >= prevAfter) {
        netAdjustmentsBags += q;
      } else {
        netAdjustmentsBags -= q;
      }
    }

    lastStockAfterByProd.set(prodKey, curAfter);
  }

  totalPurchasedBags = Math.max(0, round2(totalPurchasedBags));
  totalPurchasedCost = Math.max(0, round2(totalPurchasedCost));
  totalSoldBags = Math.max(0, round2(totalSoldBags));
  totalSalesRevenue = Math.max(0, round2(totalSalesRevenue));
  totalIssuedBags = Math.max(0, round2(totalIssuedBags));
  totalIssuedCost = Math.max(0, round2(totalIssuedCost));

  // Cost of goods sold for external sales only
  const avgCostPerBag = totalPurchasedBags > 0 ? totalPurchasedCost / totalPurchasedBags : 0;
  const cogsExternalSales = round2(totalSoldBags * avgCostPerBag);
  const grossProfit = round2(totalSalesRevenue - cogsExternalSales);
  const expectedInventoryBags = round2(
    Math.max(0, totalPurchasedBags - totalSoldBags - totalIssuedBags + netAdjustmentsBags)
  );

  return {
    summary: {
      total_purchased_bags: totalPurchasedBags,
      total_purchased_cost: totalPurchasedCost,
      total_sold_bags: totalSoldBags,
      total_sales_revenue: totalSalesRevenue,
      cogs_external_sales: cogsExternalSales,
      gross_profit: grossProfit,
      total_internally_issued_bags: totalIssuedBags,
      total_internally_issued_cost: totalIssuedCost,
      expected_inventory_bags: expectedInventoryBags,
    },
    recent_internal_issues: internalIssues.slice(0, 200).map((iss) => {
      const rawNote = iss.note || "";
      const timeMatch =
        rawNote.match(/\[TIME:([^\]]+)\]/) ||
        rawNote.match(/সময়:\s*([^|\[]+)/) ||
        rawNote.match(/সময়:\s*([^|\[]+)/);
      const feedingTime = timeMatch ? timeMatch[1].trim() : "—";
      const suppMatch = rawNote.match(/\[FEED_SUPP:(\d+)\]/);
      const cleanNote = rawNote
        .replace(/\[FEED_SUPP:\d+\]/g, "")
        .replace(/\[FEED_CAT:[A-Z]+\]/g, "")
        .replace(/\[FISH_BATCH:\d+\]/g, "")
        .replace(/\[TIME:[^\]]+\]/g, "")
        .replace(/\|\s*$/g, "")
        .trim();

      return {
        id: Number(iss.id),
        issue_no: iss.issue_no,
        product_name: iss.products?.product_name,
        destination: iss.destination_name,
        destination_type: iss.destination_type,
        bags: Number(Number(iss.bags).toFixed(2)),
        total_kg: Number(Number(iss.total_kg).toFixed(2)),
        unit_cost_per_kg: Number(Number(iss.unit_cost_per_kg).toFixed(2)),
        total_cost: Number(Number(iss.total_cost).toFixed(2)),
        date: toDhakaDateString(iss.date),
        feeding_time: feedingTime,
        supplier_id: suppMatch ? parseInt(suppMatch[1], 10) : null,
        note: cleanNote,
      };
    }),
  };
}
