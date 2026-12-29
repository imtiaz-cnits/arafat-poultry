import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { round2, toDhakaDateColumn, toDhakaDateString } from "@/lib/financial-service";

export type PartyType = "CUSTOMER" | "SUPPLIER";
export type PartyTransactionType =
  | "INVOICE"
  | "PAYMENT"
  | "RETURN"
  | "ADJUSTMENT"
  | "PURCHASE_RETURN"
  | "SALE_RETURN";

export interface RecordPartyTransactionParams {
  partyType: PartyType;
  customerId?: bigint | number | null;
  supplierId?: bigint | number | null;
  businessUnitId?: bigint | number | null;
  transactionType: PartyTransactionType;
  referenceType: string; // "ORDER", "DUE_COLLECTION", "PURCHASE", "PURCHASE_PAYMENT", "RETURN"
  referenceId?: bigint | number | null;
  referenceNo?: string | null;
  debit?: number; // Inflow to ledger
  credit?: number; // Outflow from ledger
  date?: Date;
  note?: string | null;
  userId: bigint | number;
  allowExcessCredit?: boolean;
}

/**
 * Central Party (Customer / Supplier) Ledger Engine
 * Maintains chronological debit, credit, and running balance for every partner with SELECT ... FOR UPDATE locking.
 * Keeps customer.previous_due_amount and supplier.purchase_payable_amount synchronized (>= 0, rounded to 2 decimals).
 */
export async function recordPartyTransaction(
  params: RecordPartyTransactionParams,
  tx?: Prisma.TransactionClient
) {
  const execute = async (client: Prisma.TransactionClient) => {
    const rawDebit = Number(params.debit ?? 0);
    const rawCredit = Number(params.credit ?? 0);
    if (!Number.isFinite(rawDebit) || !Number.isFinite(rawCredit) || rawDebit < 0 || rawCredit < 0) {
      throw new Error("Party ledger debit and credit must be finite non-negative numbers");
    }

    const debit = round2(rawDebit);
    const credit = round2(rawCredit);
    const actorUserId = BigInt(params.userId);

    if (params.partyType === "CUSTOMER") {
      if (!params.customerId) {
        throw new Error("Customer ID is required for Customer Ledger transaction");
      }
      const custId = BigInt(params.customerId);

      // Lock customer row FOR UPDATE
      const lockedCustomers = await client.$queryRaw<
        Array<{ id: bigint; customer_name: string; previous_due_amount: string | null }>
      >`SELECT id, customer_name, previous_due_amount FROM customers WHERE id = ${custId} FOR UPDATE`;
      const customer = lockedCustomers[0];
      if (!customer) throw new Error(`Customer ID ${custId} not found`);

      const prevBalance = round2(parseFloat(customer.previous_due_amount || "0") || 0);
      // For customer: Debit increases due (Invoice), Credit decreases due (Payment, Return Credit).
      // Due column stays >= 0 because schema has no separate advance_balance column; unapplied excess is surfaced cleanly.
      const rawNewBalance = round2(prevBalance + debit - credit);
      const unappliedCredit = rawNewBalance < 0 ? round2(-rawNewBalance) : 0;

      if (unappliedCredit > 0.01 && params.allowExcessCredit === false) {
        throw new Error(
          `Credit/payment exceeds customer "${customer.customer_name}" outstanding balance (${round2(prevBalance + debit).toFixed(2)}) by ৳${unappliedCredit.toFixed(2)}`
        );
      }

      const newBalance = round2(Math.max(0, rawNewBalance));
      const baseNote = params.note ? String(params.note).trim() : null;
      const finalNote =
        unappliedCredit > 0.01 && params.transactionType !== "SALE_RETURN" && params.referenceType !== "FEED_EGG_EXCHANGE"
          ? `${baseNote ? `${baseNote} | ` : ""}[Excess Credit Above Due: ৳${unappliedCredit.toFixed(2)}]`
          : baseNote;

      // Create ledger entry
      const ledgerEntry = await client.party_ledger_entries.create({
        data: {
          party_type: "CUSTOMER",
          customer_id: custId,
          business_unit_id: params.businessUnitId ? BigInt(params.businessUnitId) : null,
          transaction_type: params.transactionType,
          reference_type: params.referenceType,
          reference_id: params.referenceId ? BigInt(params.referenceId) : null,
          reference_no: params.referenceNo || null,
          debit: new Prisma.Decimal(debit.toFixed(2)),
          credit: new Prisma.Decimal(credit.toFixed(2)),
          balance: new Prisma.Decimal(newBalance.toFixed(2)),
          date: params.date || new Date(),
          note: finalNote,
          user_id: actorUserId,
        },
      });

      // Update customer previous_due_amount
      await client.customers.update({
        where: { id: custId },
        data: { previous_due_amount: newBalance.toFixed(2) },
      });

      return {
        ledgerEntry,
        previousBalance: prevBalance,
        newBalance,
        unappliedCredit,
        partyName: customer.customer_name,
      };
    } else {
      if (!params.supplierId) {
        throw new Error("Supplier ID is required for Supplier Ledger transaction");
      }
      const suppId = BigInt(params.supplierId);

      // Lock supplier row FOR UPDATE
      const lockedSuppliers = await client.$queryRaw<
        Array<{ id: bigint; name: string; purchase_payable_amount: string | null }>
      >`SELECT id, name, purchase_payable_amount FROM suppliers WHERE id = ${suppId} FOR UPDATE`;
      const supplier = lockedSuppliers[0];
      if (!supplier) throw new Error(`Supplier ID ${suppId} not found`);

      const prevPayable = round2(parseFloat(supplier.purchase_payable_amount || "0") || 0);
      // For supplier: Credit increases payable (Purchase Due), Debit decreases payable (Payment Made, Return Debit).
      const rawNewPayable = round2(prevPayable + credit - debit);
      const unappliedCredit = rawNewPayable < 0 ? round2(-rawNewPayable) : 0;

      if (
        unappliedCredit > 0.01 &&
        params.allowExcessCredit === false &&
        params.referenceType !== "FEED_EGG_EXCHANGE"
      ) {
        throw new Error(
          `Debit/payment exceeds supplier "${supplier.name}" payable balance (${round2(prevPayable + credit).toFixed(2)}) by ৳${unappliedCredit.toFixed(2)}`
        );
      }

      const newPayable = round2(Math.max(0, rawNewPayable));
      const baseNote = params.note ? String(params.note).trim() : null;
      const finalNote =
        unappliedCredit > 0.01 && params.referenceType !== "FEED_EGG_EXCHANGE" && params.transactionType !== "PURCHASE_RETURN"
          ? `${baseNote ? `${baseNote} | ` : ""}[Excess Debit Above Payable: ৳${unappliedCredit.toFixed(2)}]`
          : baseNote;

      // Create ledger entry
      const ledgerEntry = await client.party_ledger_entries.create({
        data: {
          party_type: "SUPPLIER",
          supplier_id: suppId,
          business_unit_id: params.businessUnitId ? BigInt(params.businessUnitId) : null,
          transaction_type: params.transactionType,
          reference_type: params.referenceType,
          reference_id: params.referenceId ? BigInt(params.referenceId) : null,
          reference_no: params.referenceNo || null,
          debit: new Prisma.Decimal(debit.toFixed(2)),
          credit: new Prisma.Decimal(credit.toFixed(2)),
          balance: new Prisma.Decimal(newPayable.toFixed(2)),
          date: params.date || new Date(),
          note: finalNote,
          user_id: actorUserId,
        },
      });

      // Update supplier purchase_payable_amount
      await client.suppliers.update({
        where: { id: suppId },
        data: { purchase_payable_amount: newPayable.toFixed(2) },
      });

      return {
        ledgerEntry,
        previousBalance: prevPayable,
        newBalance: newPayable,
        unappliedCredit,
        partyName: supplier.name,
      };
    }
  };

  if (tx) {
    return execute(tx);
  } else {
    return prisma.$transaction(async (newTx) => execute(newTx));
  }
}

/**
 * Shared FIFO allocator for customer payments & discounts across open orders.
 * Keeps orders.paid_amount, orders.due_amount, orders.discount_amount, and order_payment_details synced.
 */
export async function allocatePaymentToCustomerOrders(
  tx: Prisma.TransactionClient,
  params: {
    customerId: bigint;
    paidAmount: number;
    discountAmount?: number;
    targetOrderId?: bigint | null;
    newCustomerDue: number;
    paymentMethod?: string | null;
    transactionId?: string | null;
    collectionDate: Date;
    userId: bigint;
  }
): Promise<string[]> {
  let remainingPaid = round2(Math.max(0, params.paidAmount));
  let remainingDiscount = round2(Math.max(0, params.discountAmount || 0));
  const allocatedInvoiceNos: string[] = [];
  const colDateStr = toDhakaDateString(params.collectionDate);
  const method = params.paymentMethod || "Cash";

  const applyToOrder = async (ord: {
    id: bigint;
    order_no: string | null;
    paid_amount: Prisma.Decimal | string | number | null;
    due_amount: Prisma.Decimal | string | number | null;
    discount_amount: Prisma.Decimal | string | number | null;
  }) => {
    const currentDue = round2(Number(ord.due_amount || 0));
    if (currentDue <= 0 || (remainingPaid <= 0 && remainingDiscount <= 0)) return;

    const currentPaid = round2(Number(ord.paid_amount || 0));
    const currentDisc = round2(Number(ord.discount_amount || 0));

    const paidAlloc = round2(Math.min(remainingPaid, currentDue));
    const dueAfterPaid = round2(Math.max(0, currentDue - paidAlloc));
    const discAlloc = round2(Math.min(remainingDiscount, dueAfterPaid));
    const totalAlloc = round2(paidAlloc + discAlloc);

    if (totalAlloc <= 0) return;

    const newOrderPaid = round2(currentPaid + paidAlloc);
    const newOrderDue = round2(Math.max(0, currentDue - totalAlloc));
    const newOrderDisc = round2(currentDisc + discAlloc);

    await tx.orders.update({
      where: { id: ord.id },
      data: {
        paid_amount: newOrderPaid,
        due_amount: newOrderDue,
        ...(discAlloc > 0 ? { discount_amount: newOrderDisc } : {}),
      },
    });

    if (paidAlloc > 0) {
      await tx.order_payment_details.create({
        data: {
          order_id: ord.id,
          paid_amount: paidAlloc,
          payment_method: method,
          transaction_id: params.transactionId || null,
          payment_status: newOrderDue <= 0 ? "Paid" : "Partial",
          due_collection_date: colDateStr,
          user_id: params.userId,
        },
      });
    }

    allocatedInvoiceNos.push(ord.order_no || `#${ord.id}`);
    remainingPaid = round2(Math.max(0, remainingPaid - paidAlloc));
    remainingDiscount = round2(Math.max(0, remainingDiscount - discAlloc));
  };

  if (params.targetOrderId) {
    const targetOrder = await tx.orders.findUnique({
      where: { id: params.targetOrderId },
      select: { id: true, order_no: true, paid_amount: true, due_amount: true, discount_amount: true },
    });
    if (targetOrder) {
      await applyToOrder(targetOrder);
    }
  }

  if (remainingPaid > 0 || remainingDiscount > 0) {
    const unpaidOrders = await tx.orders.findMany({
      where: {
        customer_id: params.customerId,
        due_amount: { gt: 0 },
        ...(params.targetOrderId ? { id: { not: params.targetOrderId } } : {}),
      },
      orderBy: { id: "asc" },
      select: { id: true, order_no: true, paid_amount: true, due_amount: true, discount_amount: true },
    });

    for (const ord of unpaidOrders) {
      if (remainingPaid <= 0 && remainingDiscount <= 0) break;
      await applyToOrder(ord);
    }
  }

  // Reconcile any historical order due drift so sum(orders.due_amount) <= newCustomerDue
  const postUnpaidOrders = await tx.orders.findMany({
    where: { customer_id: params.customerId, due_amount: { gt: 0 } },
    orderBy: { id: "asc" },
    select: { id: true, paid_amount: true, due_amount: true },
  });
  const postOrdersDueSum = round2(
    postUnpaidOrders.reduce((s, o) => s + Number(o.due_amount || 0), 0)
  );
  let drift = round2(Math.max(0, postOrdersDueSum - params.newCustomerDue));
  if (drift > 0.005) {
    for (const ord of postUnpaidOrders) {
      if (drift <= 0.005) break;
      const curDue = round2(Number(ord.due_amount || 0));
      const curPaid = round2(Number(ord.paid_amount || 0));
      const alloc = round2(Math.min(drift, curDue));
      await tx.orders.update({
        where: { id: ord.id },
        data: {
          paid_amount: round2(curPaid + alloc),
          due_amount: round2(Math.max(0, curDue - alloc)),
        },
      });
      drift = round2(Math.max(0, drift - alloc));
    }
  }

  return allocatedInvoiceNos;
}

/**
 * Shared FIFO allocator for supplier payments & discounts across open purchases.
 * Keeps purchases.paid_amount, purchases.due_amount, and purchase_payment_details synced.
 */
export async function allocatePaymentToSupplierPurchases(
  tx: Prisma.TransactionClient,
  params: {
    supplierId: bigint;
    paidAmount: number;
    discountAmount?: number;
    targetPurchaseId?: bigint | null;
    newSupplierPayable: number;
    paymentMethod?: string | null;
    transactionId?: string | null;
    collectionDate: Date;
    userId: bigint;
  }
): Promise<string[]> {
  let remainingPaid = round2(Math.max(0, params.paidAmount));
  let remainingDiscount = round2(Math.max(0, params.discountAmount || 0));
  const allocatedPurchaseNos: string[] = [];
  const colDateCol = toDhakaDateColumn(params.collectionDate);
  const method = params.paymentMethod || "Cash";

  const applyToPurchase = async (pur: {
    id: bigint;
    purchase_id: string;
    paid_amount: string | null;
    due_amount: string | null;
  }) => {
    const curPurDue = round2(parseFloat(pur.due_amount || "0") || 0);
    if (curPurDue <= 0 || (remainingPaid <= 0 && remainingDiscount <= 0)) return;

    const curPurPaid = round2(parseFloat(pur.paid_amount || "0") || 0);
    const paidAlloc = round2(Math.min(remainingPaid, curPurDue));
    const dueAfterPaid = round2(Math.max(0, curPurDue - paidAlloc));
    const discAlloc = round2(Math.min(remainingDiscount, dueAfterPaid));
    const totalAlloc = round2(paidAlloc + discAlloc);

    if (totalAlloc <= 0) return;

    const newPurPaid = round2(curPurPaid + paidAlloc);
    const newPurDue = round2(Math.max(0, curPurDue - totalAlloc));

    await tx.purchases.update({
      where: { id: pur.id },
      data: {
        paid_amount: newPurPaid.toFixed(2),
        due_amount: newPurDue.toFixed(2),
      },
    });

    if (paidAlloc > 0) {
      await tx.purchase_payment_details.create({
        data: {
          purchases_id: pur.id,
          paid_amount: new Prisma.Decimal(paidAlloc.toFixed(2)),
          payment_method: method,
          transaction_id: params.transactionId || null,
          purchase_due_collection_date: colDateCol,
          payment_status: newPurDue <= 0 ? "Paid" : "Partial",
          user_id: params.userId,
        },
      });
    }

    allocatedPurchaseNos.push(pur.purchase_id);
    remainingPaid = round2(Math.max(0, remainingPaid - paidAlloc));
    remainingDiscount = round2(Math.max(0, remainingDiscount - discAlloc));
  };

  if (params.targetPurchaseId) {
    const targetPur = await tx.purchases.findUnique({
      where: { id: params.targetPurchaseId },
      select: { id: true, purchase_id: true, paid_amount: true, due_amount: true },
    });
    if (targetPur) {
      await applyToPurchase(targetPur);
    }
  }

  if (remainingPaid > 0 || remainingDiscount > 0) {
    const allSupplierPurchases = await tx.purchases.findMany({
      where: {
        supplier_id: params.supplierId,
        ...(params.targetPurchaseId ? { id: { not: params.targetPurchaseId } } : {}),
      },
      orderBy: { id: "asc" },
      select: { id: true, purchase_id: true, paid_amount: true, due_amount: true },
    });

    for (const pur of allSupplierPurchases) {
      if (remainingPaid <= 0 && remainingDiscount <= 0) break;
      if ((parseFloat(pur.due_amount || "0") || 0) > 0) {
        await applyToPurchase(pur);
      }
    }
  }

  // Reconcile historical purchase due drift so sum(purchases.due_amount) <= newSupplierPayable
  const postPurchases = await tx.purchases.findMany({
    where: { supplier_id: params.supplierId },
    orderBy: { id: "asc" },
    select: { id: true, paid_amount: true, due_amount: true },
  });
  const postUnpaid = postPurchases.filter((p) => (parseFloat(p.due_amount || "0") || 0) > 0);
  const postDueSum = round2(
    postUnpaid.reduce((s, p) => s + (parseFloat(p.due_amount || "0") || 0), 0)
  );
  let drift = round2(Math.max(0, postDueSum - params.newSupplierPayable));
  if (drift > 0.005) {
    for (const pur of postUnpaid) {
      if (drift <= 0.005) break;
      const curDue = round2(parseFloat(pur.due_amount || "0") || 0);
      const curPaid = round2(parseFloat(pur.paid_amount || "0") || 0);
      const alloc = round2(Math.min(drift, curDue));
      await tx.purchases.update({
        where: { id: pur.id },
        data: {
          paid_amount: round2(curPaid + alloc).toFixed(2),
          due_amount: round2(Math.max(0, curDue - alloc)).toFixed(2),
        },
      });
      drift = round2(Math.max(0, drift - alloc));
    }
  }

  return allocatedPurchaseNos;
}
