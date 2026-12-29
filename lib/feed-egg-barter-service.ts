import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { recordPartyTransaction } from "@/lib/party-ledger-service";
import { recordFinancialTransaction, getAccountByPaymentMethod } from "@/lib/financial-service";
import { deductUnifiedEggStock, ensureUnifiedEggProduct } from "@/lib/egg-service";
import {
  DEFAULT_EGG_TRAY_CAPACITY,
  getConfiguredEggTrayCapacity,
  resolveEggTrayCapacityValue,
} from "@/lib/unit-service";
import { recordStockMovement } from "@/lib/stock-service";
import { logAudit } from "@/lib/audit-service";

export type EggBarterUnit = "piece" | "hali" | "khacha";

export interface EggExchangeMeta {
  month: string; // YYYY-MM
  unit: EggBarterUnit;
  qty: number;
  pieces: number;
  rate: number;
  rate_per_piece: number;
  total_value: number;
  deducted_stock: boolean;
  user_note?: string;
}

export interface EggSettlementMeta {
  month: string;
  payment_method: string;
  user_note?: string;
}

export function eggUnitToPieces(
  qty: number,
  unit: EggBarterUnit,
  trayCapacity: number = DEFAULT_EGG_TRAY_CAPACITY
): number {
  const q = Math.max(0, Number(qty || 0));
  if (unit === "hali") return Math.round(q * 4);
  if (unit === "khacha") return Math.round(q * resolveEggTrayCapacityValue(trayCapacity));
  return Math.round(q);
}

export function eggUnitBangla(unit: string): string {
  const u = (unit || "").toLowerCase();
  if (u === "hali" || u === "হালি") return "হালি";
  if (u === "khacha" || u === "tray" || u === "খাঁচা") return "খাঁচা";
  return "পিস";
}

export function parseTaggedMeta<T>(note: string | null | undefined, tag: string): T | null {
  if (!note) return null;
  const marker = `[${tag}:`;
  const idx = note.indexOf(marker);
  if (idx === -1) return null;
  const start = idx + marker.length;
  const end = note.lastIndexOf("]");
  if (end <= start) return null;
  try {
    return JSON.parse(note.slice(start, end)) as T;
  } catch {
    return null;
  }
}

export function getTodayDhakaDateStr(): string {
  const now = new Date();
  const dhaka = new Date(now.getTime() + 6 * 60 * 60 * 1000);
  return dhaka.toISOString().slice(0, 10);
}

export function getMonthKey(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export interface SupplierBarterOverview {
  supplier_id: number;
  supplier_name: string;
  supplier_company: string;
  supplier_mobile: string;
  month: string;
  // Selected Month metrics
  month_feed_bags: number;
  month_feed_bill: number;
  month_feed_cash_paid: number;
  month_egg_pieces: number;
  month_egg_value: number;
  month_remaining_due: number;
  // Overall cumulative barter balance (accurate across months)
  total_feed_bags: number;
  total_feed_bill: number;
  total_feed_cash_paid: number;
  total_egg_pieces: number;
  total_egg_value: number;
  total_excess_cash_settled: number;
  net_remaining_due: number;
  available_excess_taka: number;
  available_excess_eggs: number;
  avg_egg_rate: number;
}

/**
 * Compute authoritative Feed-for-Egg Barter summary for a supplier (and optional month filter)
 */
export async function getSupplierFeedEggBarterSummary(
  supplierId: bigint | number,
  month?: string,
  txOrPrisma: Prisma.TransactionClient | typeof prisma = prisma
): Promise<SupplierBarterOverview | null> {
  const suppId = BigInt(supplierId);
  const supplier = await txOrPrisma.suppliers.findUnique({
    where: { id: suppId },
    select: { id: true, name: true, company: true, mobile: true, purchase_payable_amount: true },
  });
  if (!supplier) return null;

  const targetMonth = month || getMonthKey(new Date());

  const [feedPurchases, ledgerEntries] = await Promise.all([
    txOrPrisma.purchases.findMany({
      where: {
        supplier_id: suppId,
        OR: [
          { purchase_id: { startsWith: "FEED-" } },
          { referance_no: { contains: "ফিড" } },
          { referance_no: { contains: "Feed" } },
        ],
      },
      include: {
        purchase_order_details: true,
      },
      orderBy: { id: "desc" },
    }),
    txOrPrisma.party_ledger_entries.findMany({
      where: {
        party_type: "SUPPLIER",
        supplier_id: suppId,
        reference_type: { in: ["FEED_EGG_EXCHANGE", "FEED_EGG_SETTLEMENT", "FEED_EGG_CARRYOVER"] },
      },
      orderBy: { id: "desc" },
    }),
  ]);

  let totalFeedBags = 0;
  let totalFeedBill = 0;
  let totalFeedCashPaid = 0;
  let monthFeedBags = 0;
  let monthFeedBill = 0;
  let monthFeedCashPaid = 0;

  // Map carryover applied per purchase reference so we never double-count carryover as cash
  const carryoverByPurchaseRef = new Map<string, number>();
  for (const e of ledgerEntries) {
    if (e.reference_type === "FEED_EGG_CARRYOVER" && e.reference_no) {
      carryoverByPurchaseRef.set(
        e.reference_no,
        (carryoverByPurchaseRef.get(e.reference_no) || 0) + Number(e.credit || 0)
      );
    }
  }

  for (const p of feedPurchases) {
    const bill = parseFloat(p.grand_subtotal || "0") || 0;
    const rawPaid = parseFloat(p.paid_amount || "0") || 0;
    const carryoverForThis = carryoverByPurchaseRef.get(p.purchase_id) || 0;
    const cashPaid = Math.max(0, rawPaid - carryoverForThis);
    const bags = (p.purchase_order_details || []).reduce(
      (s: number, d) => s + (parseFloat(d.quantity || "0") || 0),
      0
    );

    totalFeedBags += bags;
    totalFeedBill += bill;
    totalFeedCashPaid += cashPaid;

    const pMonth = getMonthKey(p.date || p.created_at);
    if (pMonth === targetMonth) {
      monthFeedBags += bags;
      monthFeedBill += bill;
      monthFeedCashPaid += cashPaid;
    }
  }

  let totalEggPieces = 0;
  let totalEggValue = 0;
  let totalExcessCashSettled = 0;
  let monthEggPieces = 0;
  let monthEggValue = 0;

  for (const e of ledgerEntries) {
    if (e.reference_type === "FEED_EGG_EXCHANGE") {
      const meta = parseTaggedMeta<EggExchangeMeta>(e.note, "EEX_META");
      const val = Number(e.debit || 0);
      const pcs = meta?.pieces ?? 0;
      const eMonth = meta?.month || getMonthKey(e.date || e.created_at);

      totalEggPieces += pcs;
      totalEggValue += val;

      if (eMonth === targetMonth) {
        monthEggPieces += pcs;
        monthEggValue += val;
      }
    } else if (e.reference_type === "FEED_EGG_SETTLEMENT") {
      totalExcessCashSettled += Number(e.credit || 0);
    }
  }

  // Exact accounting identity across all months:
  // netPosition > 0 => we owe supplier
  // netPosition < 0 => supplier owes us (excess egg credit!)
  const netPosition =
    totalFeedBill - totalFeedCashPaid - (totalEggValue - totalExcessCashSettled);

  const netRemainingDue = Number(Math.max(0, netPosition).toFixed(2));
  const availableExcessTaka = Number(Math.max(0, -netPosition).toFixed(2));
  const avgEggRate = totalEggPieces > 0 ? totalEggValue / totalEggPieces : 12;
  const availableExcessEggs =
    availableExcessTaka > 0 && avgEggRate > 0
      ? Math.round(availableExcessTaka / avgEggRate)
      : 0;

  const monthRemainingDue = Number(
    Math.max(0, monthFeedBill - monthFeedCashPaid - monthEggValue).toFixed(2)
  );

  return {
    supplier_id: Number(supplier.id),
    supplier_name: supplier.name,
    supplier_company: supplier.company,
    supplier_mobile: supplier.mobile,
    month: targetMonth,
    month_feed_bags: Number(monthFeedBags.toFixed(2)),
    month_feed_bill: Number(monthFeedBill.toFixed(2)),
    month_feed_cash_paid: Number(monthFeedCashPaid.toFixed(2)),
    month_egg_pieces: monthEggPieces,
    month_egg_value: Number(monthEggValue.toFixed(2)),
    month_remaining_due: monthRemainingDue,
    total_feed_bags: Number(totalFeedBags.toFixed(2)),
    total_feed_bill: Number(totalFeedBill.toFixed(2)),
    total_feed_cash_paid: Number(totalFeedCashPaid.toFixed(2)),
    total_egg_pieces: totalEggPieces,
    total_egg_value: Number(totalEggValue.toFixed(2)),
    total_excess_cash_settled: Number(totalExcessCashSettled.toFixed(2)),
    net_remaining_due: netRemainingDue,
    available_excess_taka: availableExcessTaka,
    available_excess_eggs: availableExcessEggs,
    avg_egg_rate: Number(avgEggRate.toFixed(2)),
  };
}

/**
 * Record Daily Egg Delivery to Feed Supplier (ডিম বিনিময়)
 */
export async function recordFeedEggExchange(params: {
  supplierId: bigint | number;
  unit: EggBarterUnit;
  qty: number;
  rate: number;
  date?: Date;
  month?: string;
  deductStock?: boolean;
  note?: string;
  userId: bigint | number;
}) {
  const suppId = BigInt(params.supplierId);
  const qty = Number(params.qty || 0);
  const rate = Number(params.rate || 0);
  const unit: EggBarterUnit = params.unit || "piece";
  const configuredTrayCap = unit === "khacha" ? await getConfiguredEggTrayCapacity() : DEFAULT_EGG_TRAY_CAPACITY;
  const pieces = eggUnitToPieces(qty, unit, configuredTrayCap);
  const totalValue = Number((qty * rate).toFixed(2));

  if (qty <= 0 || pieces <= 0 || rate <= 0 || totalValue <= 0) {
    throw new Error("ডিমের সঠিক পরিমাণ এবং দর প্রদান করুন");
  }

  const deliveryDate = params.date || new Date();
  const monthKey = params.month || getMonthKey(deliveryDate);
  const ratePerPiece = Number((totalValue / pieces).toFixed(4));
  const refNo = `EEX-${deliveryDate.toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`;
  const deductStock = params.deductStock !== false;

  return prisma.$transaction(async (tx) => {
    const supplier = await tx.suppliers.findUnique({ where: { id: suppId } });
    if (!supplier) throw new Error("সরবরাহকারী পাওয়া যায়নি");

    const feedBu = await tx.business_units.findUnique({ where: { code: "FEED" } });

    if (deductStock) {
      await deductUnifiedEggStock(tx, {
        pieces,
        unitPrice: ratePerPiece,
        referenceType: "FEED_EGG_EXCHANGE",
        referenceNo: refNo,
        date: deliveryDate,
        note: `ফিড শোধ ডিম বিনিময় (${supplier.name}): ${qty} ${eggUnitBangla(unit)} (${pieces} পিস) @ ৳${rate}`,
        userId: params.userId,
        allowNegativeStock: false,
      });
    }

    const meta: EggExchangeMeta = {
      month: monthKey,
      unit,
      qty,
      pieces,
      rate,
      rate_per_piece: ratePerPiece,
      total_value: totalValue,
      deducted_stock: deductStock,
      user_note: params.note?.trim() || "",
    };

    const noteText = `ডিম বিনিময় (${monthKey}): ${qty} ${eggUnitBangla(unit)} (${pieces} পিস) @ ৳${rate}/${eggUnitBangla(unit)} = ৳${totalValue.toFixed(2)}${params.note?.trim() ? ` | ${params.note.trim()}` : ""} | [EEX_META:${JSON.stringify(meta)}]`;

    const ledgerRes = await recordPartyTransaction(
      {
        partyType: "SUPPLIER",
        supplierId: suppId,
        businessUnitId: feedBu?.id || null,
        transactionType: "PAYMENT",
        referenceType: "FEED_EGG_EXCHANGE",
        referenceNo: refNo,
        debit: totalValue,
        credit: 0,
        date: deliveryDate,
        note: noteText,
        userId: params.userId,
      },
      tx
    );

    await logAudit(
      {
        userId: params.userId,
        action: "CREATE",
        entityType: "FEED_EGG_EXCHANGE",
        entityId: String(ledgerRes.ledgerEntry.id),
        newValues: { refNo, supplierId: Number(suppId), pieces, totalValue, month: monthKey },
      },
      tx
    );

    return {
      id: Number(ledgerRes.ledgerEntry.id),
      referenceNo: refNo,
      pieces,
      totalValue,
      newPayable: ledgerRes.newBalance,
    };
  });
}

/**
 * Edit / Update a Today-Only Daily Egg Exchange Entry
 */
export async function updateFeedEggExchange(params: {
  id: bigint | number;
  supplierId: bigint | number;
  unit: EggBarterUnit;
  qty: number;
  rate: number;
  date?: Date;
  month?: string;
  deductStock?: boolean;
  note?: string;
  userId: bigint | number;
}) {
  const entryId = BigInt(params.id);
  const newSuppId = BigInt(params.supplierId);
  const qty = Number(params.qty || 0);
  const rate = Number(params.rate || 0);
  const unit: EggBarterUnit = params.unit || "piece";
  const configuredTrayCap = unit === "khacha" ? await getConfiguredEggTrayCapacity() : DEFAULT_EGG_TRAY_CAPACITY;
  const newPieces = eggUnitToPieces(qty, unit, configuredTrayCap);
  const newTotalValue = Number((qty * rate).toFixed(2));

  if (qty <= 0 || newPieces <= 0 || rate <= 0 || newTotalValue <= 0) {
    throw new Error("ডিমের সঠিক পরিমাণ এবং দর প্রদান করুন");
  }

  const todayStr = getTodayDhakaDateStr();

  return prisma.$transaction(async (tx) => {
    const existing = await tx.party_ledger_entries.findUnique({ where: { id: entryId } });
    if (!existing || existing.reference_type !== "FEED_EGG_EXCHANGE") {
      throw new Error("ডিম বিনিময় রেকর্ড পাওয়া যায়নি");
    }

    const existingDateStr = existing.date
      ? new Date(existing.date).toISOString().slice(0, 10)
      : existing.created_at.toISOString().slice(0, 10);

    if (existingDateStr !== todayStr) {
      throw new Error("গতকাল বা পূর্ববর্তী তারিখের ডিম বিনিময় সম্পাদনা করা যাবে না! শুধুমাত্র আজকের এন্ট্রি সম্পাদনা করা যাবে।");
    }

    const oldMeta = parseTaggedMeta<EggExchangeMeta>(existing.note, "EEX_META");
    const oldPieces = oldMeta?.deducted_stock ? Number(oldMeta.pieces || 0) : 0;
    const oldValue = Number(existing.debit || 0);
    const oldSuppId = existing.supplier_id;

    const newSupplier = await tx.suppliers.findUnique({ where: { id: newSuppId } });
    if (!newSupplier) throw new Error("সরবরাহকারী পাওয়া যায়নি");

    const deductStock = params.deductStock !== false;
    const targetDeductPieces = deductStock ? newPieces : 0;
    const piecesDiff = targetDeductPieces - oldPieces; // >0 => deduct more, <0 => restore eggs

    if (piecesDiff !== 0) {
      const master = await ensureUnifiedEggProduct(tx, BigInt(params.userId));
      const eggBu =
        (await tx.business_units.findUnique({ where: { code: "EGG" } })) ||
        (await tx.business_units.findUnique({ where: { code: "POULTRY" } }));
      if (piecesDiff > 0) {
        await deductUnifiedEggStock(tx, {
          pieces: piecesDiff,
          unitPrice: Number((newTotalValue / newPieces).toFixed(4)),
          referenceType: "FEED_EGG_EXCHANGE",
          referenceNo: `EDT-${existing.reference_no || entryId}`,
          date: new Date(),
          note: `ডিম বিনিময় সম্পাদনা (${existing.reference_no}): অতিরিক্ত -${piecesDiff} পিস সমন্বয়`,
          userId: params.userId,
          allowNegativeStock: false,
        });
      } else {
        const restoreQty = Math.abs(piecesDiff);
        await recordStockMovement(
          {
            productId: master.id,
            businessUnitId: eggBu?.id,
            movementType: "HARVEST_INWARD",
            quantity: restoreQty,
            unitPrice: oldMeta?.rate_per_piece || master.sellPrice,
            referenceType: "ADJUSTMENT",
            referenceNo: `EDT-${existing.reference_no || entryId}`,
            date: new Date(),
            note: `ডিম বিনিময় সম্পাদনা (${existing.reference_no}): +${restoreQty} পিস স্টক ফেরত`,
            userId: params.userId,
          },
          tx
        );
      }
    }

    // Revert old supplier payable (+oldValue)
    if (oldSuppId) {
      const oldSupp = await tx.suppliers.findUnique({ where: { id: oldSuppId } });
      if (oldSupp) {
        const cur = parseFloat(oldSupp.purchase_payable_amount || "0") || 0;
        await tx.suppliers.update({
          where: { id: oldSuppId },
          data: { purchase_payable_amount: Number((cur + oldValue).toFixed(2)).toFixed(2) },
        });
      }
    }

    // Apply new supplier payable (-newTotalValue)
    const refreshedSupp = await tx.suppliers.findUnique({ where: { id: newSuppId } });
    const suppBalBefore = parseFloat(refreshedSupp?.purchase_payable_amount || "0") || 0;
    const suppBalAfter = Number((suppBalBefore - newTotalValue).toFixed(2));
    await tx.suppliers.update({
      where: { id: newSuppId },
      data: { purchase_payable_amount: suppBalAfter.toFixed(2) },
    });

    const deliveryDate = params.date || existing.date || new Date();
    const monthKey = params.month || oldMeta?.month || getMonthKey(deliveryDate);
    const ratePerPiece = Number((newTotalValue / newPieces).toFixed(4));

    const updatedMeta: EggExchangeMeta = {
      month: monthKey,
      unit,
      qty,
      pieces: newPieces,
      rate,
      rate_per_piece: ratePerPiece,
      total_value: newTotalValue,
      deducted_stock: deductStock,
      user_note: params.note?.trim() || "",
    };

    const noteText = `ডিম বিনিময় (${monthKey}): ${qty} ${eggUnitBangla(unit)} (${newPieces} পিস) @ ৳${rate}/${eggUnitBangla(unit)} = ৳${newTotalValue.toFixed(2)}${params.note?.trim() ? ` | ${params.note.trim()}` : ""} | [EEX_META:${JSON.stringify(updatedMeta)}]`;

    await tx.party_ledger_entries.update({
      where: { id: entryId },
      data: {
        supplier_id: newSuppId,
        debit: new Prisma.Decimal(newTotalValue.toFixed(2)),
        balance: new Prisma.Decimal(suppBalAfter.toFixed(2)),
        date: deliveryDate,
        note: noteText,
      },
    });

    await logAudit(
      {
        userId: params.userId,
        action: "UPDATE",
        entityType: "FEED_EGG_EXCHANGE",
        entityId: String(entryId),
        oldValues: { pieces: oldPieces, value: oldValue },
        newValues: { supplierId: Number(newSuppId), pieces: newPieces, value: newTotalValue, month: monthKey },
      },
      tx
    );

    return {
      id: Number(entryId),
      referenceNo: existing.reference_no || `EEX-${entryId}`,
      pieces: newPieces,
      totalValue: newTotalValue,
      newPayable: suppBalAfter,
    };
  });
}

/**
 * Delete / Reverse a Daily Egg Exchange Entry (Today-Only)
 */
export async function deleteFeedEggExchange(
  entryId: bigint | number,
  userId: bigint | number
) {
  const id = BigInt(entryId);
  const todayStr = getTodayDhakaDateStr();
  return prisma.$transaction(async (tx) => {
    const entry = await tx.party_ledger_entries.findUnique({ where: { id } });
    if (!entry || entry.reference_type !== "FEED_EGG_EXCHANGE") {
      throw new Error("ডিম বিনিময় রেকর্ড পাওয়া যায়নি");
    }

    const entryDateStr = entry.date
      ? new Date(entry.date).toISOString().slice(0, 10)
      : entry.created_at.toISOString().slice(0, 10);

    if (entryDateStr !== todayStr) {
      throw new Error("গতকাল বা পূর্ববর্তী তারিখের ডিম বিনিময় মুছে ফেলা যাবে না! শুধুমাত্র আজকের এন্ট্রি মুছে ফেলা যাবে।");
    }

    const meta = parseTaggedMeta<EggExchangeMeta>(entry.note, "EEX_META");

    // 1. Restore egg stock if it was deducted
    if (meta?.deducted_stock && meta.pieces > 0) {
      const master = await ensureUnifiedEggProduct(tx, BigInt(userId));
      const eggBu = await tx.business_units.findUnique({ where: { code: "EGG" } });
      await recordStockMovement(
        {
          productId: master.id,
          businessUnitId: eggBu?.id,
          movementType: "HARVEST_INWARD",
          quantity: meta.pieces,
          unitPrice: meta.rate_per_piece || master.sellPrice,
          referenceType: "ADJUSTMENT",
          referenceNo: `REV-${entry.reference_no || id}`,
          date: new Date(),
          note: `ডিম বিনিময় বাতিল ও স্টক ফেরত (${entry.reference_no}): +${meta.pieces} পিস`,
          userId,
        },
        tx
      );
    }

    // 2. Restore supplier payable balance
    if (entry.supplier_id) {
      const supplier = await tx.suppliers.findUnique({ where: { id: entry.supplier_id } });
      if (supplier) {
        const currentPayable = parseFloat(supplier.purchase_payable_amount || "0") || 0;
        const restoredPayable = Number((currentPayable + Number(entry.debit || 0)).toFixed(2));
        await tx.suppliers.update({
          where: { id: entry.supplier_id },
          data: { purchase_payable_amount: String(restoredPayable) },
        });
      }
    }

    // 3. Delete entry
    await tx.party_ledger_entries.delete({ where: { id } });

    return { success: true };
  });
}

/**
 * Supplier Cash/Bank Settlement for Excess Eggs Delivered
 */
export async function recordExcessEggCashSettlement(params: {
  supplierId: bigint | number;
  amount: number;
  paymentMethod?: string;
  date?: Date;
  month?: string;
  note?: string;
  userId: bigint | number;
}) {
  const suppId = BigInt(params.supplierId);
  const amount = Number(params.amount || 0);
  if (amount <= 0) {
    throw new Error("সঠিক টাকার পরিমাণ প্রদান করুন");
  }

  const settleDate = params.date || new Date();
  const monthKey = params.month || getMonthKey(settleDate);
  const payMethod = params.paymentMethod || "Cash";
  const refNo = `EES-${settleDate.toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`;

  return prisma.$transaction(async (tx) => {
    const overview = await getSupplierFeedEggBarterSummary(suppId, monthKey, tx);
    if (!overview) throw new Error("সরবরাহকারী পাওয়া যায়নি");
    if (amount > overview.available_excess_taka + 0.01) {
      throw new Error(
        `অতিরিক্ত পাওনা টাকার চেয়ে বেশি শোধ নেওয়া যাবে না! পাওনা আছে: ৳${overview.available_excess_taka.toFixed(2)}`
      );
    }

    const feedBu = await tx.business_units.findUnique({ where: { code: "FEED" } });
    const meta: EggSettlementMeta = {
      month: monthKey,
      payment_method: payMethod,
      user_note: params.note?.trim() || "",
    };

    const noteText = `অতিরিক্ত ডিমের পাওনা নগদ/ব্যাংক শোধ (${payMethod}): ৳${amount.toFixed(2)}${params.note?.trim() ? ` | ${params.note.trim()}` : ""} | [EES_META:${JSON.stringify(meta)}]`;

    // Record ledger entry (does NOT increase supplier payable since it's settling our excess credit)
    const supplier = await tx.suppliers.findUnique({ where: { id: suppId } });
    const currentPayable = parseFloat(supplier?.purchase_payable_amount || "0") || 0;

    const ledgerEntry = await tx.party_ledger_entries.create({
      data: {
        party_type: "SUPPLIER",
        supplier_id: suppId,
        business_unit_id: feedBu?.id || null,
        transaction_type: "ADJUSTMENT",
        reference_type: "FEED_EGG_SETTLEMENT",
        reference_no: refNo,
        debit: new Prisma.Decimal("0.00"),
        credit: new Prisma.Decimal(amount.toFixed(2)),
        balance: new Prisma.Decimal(currentPayable.toFixed(2)),
        date: settleDate,
        note: noteText,
        user_id: BigInt(params.userId),
      },
    });

    // Record Cash/Bank Inflow
    const finAcc = await getAccountByPaymentMethod(payMethod, tx);
    if (finAcc) {
      await recordFinancialTransaction(
        {
          accountId: finAcc.id,
          businessUnitId: feedBu?.id || null,
          transactionType: "INFLOW",
          amount,
          referenceType: "REFUND_RECEIVED",
          referenceId: ledgerEntry.id,
          referenceNo: refNo,
          date: settleDate,
          note: `অতিরিক্ত ডিম বিনিময়ের পাওনা আদায় (${overview.supplier_name} - ${payMethod})`,
          userId: params.userId,
        },
        tx
      );
    }

    return {
      id: Number(ledgerEntry.id),
      referenceNo: refNo,
      amount,
      remainingExcess: Number(Math.max(0, overview.available_excess_taka - amount).toFixed(2)),
    };
  });
}
