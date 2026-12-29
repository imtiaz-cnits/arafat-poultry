import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";

export type FinancialTransactionType =
  | "INFLOW"
  | "OUTFLOW"
  | "TRANSFER"
  | "TRANSFER_IN"
  | "TRANSFER_OUT";
export type FinancialReferenceType =
  | "SALE_PAYMENT"
  | "DUE_COLLECTION"
  | "PURCHASE_PAYMENT"
  | "EXPENSE"
  | "TRANSFER"
  | "CAPITAL"
  | "DRAWING"
  | "REFUND_RECEIVED"
  | "REFUND_PAID";

export interface RecordFinancialTransactionParams {
  accountId: bigint | number;
  targetAccountId?: bigint | number | null;
  businessUnitId?: bigint | number | null;
  transactionType: FinancialTransactionType;
  amount: number;
  referenceType: FinancialReferenceType;
  referenceId?: bigint | number | null;
  referenceNo?: string | null;
  date?: Date;
  note?: string | null;
  userId: bigint | number;
  allowOverdraft?: boolean;
}

export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const sign = value < 0 ? -1 : 1;
  const rounded = sign * (Math.round((Math.abs(value) + Number.EPSILON) * 100) / 100);
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function parsePositiveIntId(value: unknown): bigint | null {
  if (typeof value === "bigint") return value > BigInt(0) ? value : null;
  if (typeof value === "number") {
    if (!Number.isInteger(value) || value <= 0) return null;
    return BigInt(value);
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    const parsed = BigInt(trimmed);
    return parsed > BigInt(0) ? parsed : null;
  }
  return null;
}

export function parseFiniteNonNegative(value: unknown, defaultIfEmpty?: number): number | null {
  if (value === undefined || value === null || value === "") {
    return defaultIfEmpty !== undefined ? defaultIfEmpty : null;
  }
  const n = typeof value === "number" ? value : Number(String(value).trim());
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

export function parseFinitePositive(value: unknown): number | null {
  if (value === undefined || value === null || value === "") return null;
  const n = typeof value === "number" ? value : Number(String(value).trim());
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

const DHAKA_TIMEZONE = "Asia/Dhaka";

export function getDhakaTodayString(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: DHAKA_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function toDhakaDateString(value: Date | string): string {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  }
  const d = typeof value === "string" ? new Date(value) : value;
  if (isNaN(d.getTime())) return getDhakaTodayString();
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: DHAKA_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function shiftDhakaDateString(dateStr: string, deltaDays: number): string {
  const base = new Date(`${dateStr}T00:00:00.000Z`);
  base.setUTCDate(base.getUTCDate() + deltaDays);
  return base.toISOString().slice(0, 10);
}

export function buildDhakaDateRange(startDateStr: string, endDateStr: string) {
  return {
    startDateStr,
    endDateStr,
    dateColStart: new Date(`${startDateStr}T00:00:00.000Z`),
    dateColEnd: new Date(`${endDateStr}T23:59:59.999Z`),
    tsStart: new Date(`${startDateStr}T00:00:00.000+06:00`),
    tsEnd: new Date(`${endDateStr}T23:59:59.999+06:00`),
  };
}

export function toDhakaDateColumn(value?: Date | string | null): Date {
  const dateStr = value ? toDhakaDateString(value) : getDhakaTodayString();
  return new Date(`${dateStr}T00:00:00.000Z`);
}

export function computeSafeOrderLineCogs(params: {
  orderQty: number;
  normalizedBaseQty?: number | null;
  detailCostPrice: number;
  detailSellingPrice: number;
  productCostPrice: number;
  surfaceFinish?: string | null;
  harvestAllocatedCost?: number | null;
}): number {
  const qty = Number(params.orderQty || 0);
  if (!Number.isFinite(qty) || qty <= 0) return 0;

  const baseQty =
    params.normalizedBaseQty && params.normalizedBaseQty > 0
      ? params.normalizedBaseQty
      : qty;
  const histCost = Number(params.detailCostPrice || 0);
  const sellingPrice = Number(params.detailSellingPrice || 0);
  const prodCost = Number(params.productCostPrice || 0);
  const sf = String(params.surfaceFinish || "");

  if (histCost > 0) {
    const ratio = qty > 0 ? baseQty / qty : 1;
    if (ratio > 1.5 && sellingPrice > 0 && histCost <= sellingPrice / (ratio * 0.5)) {
      return round2(baseQty * histCost);
    }
    return round2(qty * histCost);
  }

  if (
    sf.startsWith("FISH_BATCH:") &&
    params.harvestAllocatedCost &&
    params.harvestAllocatedCost > 0
  ) {
    return round2(params.harvestAllocatedCost);
  }

  if (prodCost > 0) {
    const isEggProduct =
      sf === "EGG_UNIFIED" || sf.startsWith("EGG_GRADE:") || sf === "EGG_BROKEN";
    if (isEggProduct) {
      const perPieceSell = baseQty > 0 ? (qty * sellingPrice) / baseQty : sellingPrice;
      const maxSaneEggCost = Math.max(50, perPieceSell * 3);
      if (prodCost > maxSaneEggCost) {
        return 0;
      }
    }
    return round2(baseQty * prodCost);
  }

  return 0;
}

/**
 * Central Financial Accounts Engine (Cash, Bank & MFS accounts)
 * Tracks all liquid cash flows with atomic SELECT ... FOR UPDATE locking to prevent race conditions.
 */
export async function recordFinancialTransaction(
  params: RecordFinancialTransactionParams,
  tx?: Prisma.TransactionClient
) {
  const execute = async (client: Prisma.TransactionClient) => {
    const accId = BigInt(params.accountId);
    const numericAmount = Number(params.amount);
    if (!Number.isFinite(numericAmount)) {
      throw new Error("Invalid financial transaction amount");
    }
    const amt = round2(Math.abs(numericAmount));

    if (amt <= 0) {
      throw new Error("Financial transaction amount must be greater than zero");
    }

    if (!params.userId) {
      throw new Error("User ID is required for financial transaction");
    }
    const actorUserId = BigInt(params.userId);

    // Handle atomic two-legged internal account transfer
    if (params.transactionType === "TRANSFER") {
      if (!params.targetAccountId) {
        throw new Error(
          "TRANSFER requires a targetAccountId; use INFLOW, OUTFLOW, TRANSFER_IN, or TRANSFER_OUT for single-account entries"
        );
      }
      const targetAccId = BigInt(params.targetAccountId);
      if (targetAccId === accId) {
        throw new Error("Source and destination accounts for transfer must be different");
      }

      // Lock both rows in ascending ID order to prevent deadlocks
      const [firstId, secondId] = accId < targetAccId ? [accId, targetAccId] : [targetAccId, accId];
      const firstLocked = await client.$queryRaw<
        Array<{ id: bigint; account_name: string; balance: Prisma.Decimal | string | number | null }>
      >`SELECT id, account_name, balance FROM financial_accounts WHERE id = ${firstId} FOR UPDATE`;
      const secondLocked = await client.$queryRaw<
        Array<{ id: bigint; account_name: string; balance: Prisma.Decimal | string | number | null }>
      >`SELECT id, account_name, balance FROM financial_accounts WHERE id = ${secondId} FOR UPDATE`;

      const lockedMap = new Map<
        string,
        { id: bigint; account_name: string; balance: Prisma.Decimal | string | number | null }
      >();
      if (firstLocked[0]) lockedMap.set(String(firstId), firstLocked[0]);
      if (secondLocked[0]) lockedMap.set(String(secondId), secondLocked[0]);

      const sourceAccount = lockedMap.get(String(accId));
      const destAccount = lockedMap.get(String(targetAccId));
      if (!sourceAccount) {
        throw new Error(`Financial account with ID ${accId} not found`);
      }
      if (!destAccount) {
        throw new Error(`Destination financial account with ID ${targetAccId} not found`);
      }

      const sourcePrevBal = round2(Number(sourceAccount.balance || 0));
      const destPrevBal = round2(Number(destAccount.balance || 0));

      if (!params.allowOverdraft && amt > sourcePrevBal) {
        throw new Error(
          `Insufficient funds in account "${sourceAccount.account_name}". Balance: ${sourcePrevBal}, Required: ${amt}`
        );
      }

      const sourceNewBal = round2(sourcePrevBal - amt);
      const destNewBal = round2(destPrevBal + amt);

      await client.financial_accounts.update({
        where: { id: accId },
        data: { balance: new Prisma.Decimal(sourceNewBal.toFixed(2)) },
      });
      await client.financial_accounts.update({
        where: { id: targetAccId },
        data: { balance: new Prisma.Decimal(destNewBal.toFixed(2)) },
      });

      const txDate = params.date || new Date();
      const sourceTx = await client.financial_transactions.create({
        data: {
          account_id: accId,
          business_unit_id: params.businessUnitId ? BigInt(params.businessUnitId) : null,
          transaction_type: "TRANSFER_OUT",
          amount: new Prisma.Decimal(amt.toFixed(2)),
          reference_type: params.referenceType || "TRANSFER",
          reference_id: params.referenceId ? BigInt(params.referenceId) : null,
          reference_no: params.referenceNo || null,
          balance_after: new Prisma.Decimal(sourceNewBal.toFixed(2)),
          date: txDate,
          note:
            params.note ||
            `Transfer to ${destAccount.account_name} (#${targetAccId})`,
          user_id: actorUserId,
        },
      });

      const destTx = await client.financial_transactions.create({
        data: {
          account_id: targetAccId,
          business_unit_id: params.businessUnitId ? BigInt(params.businessUnitId) : null,
          transaction_type: "TRANSFER_IN",
          amount: new Prisma.Decimal(amt.toFixed(2)),
          reference_type: params.referenceType || "TRANSFER",
          reference_id: params.referenceId ? BigInt(params.referenceId) : null,
          reference_no: params.referenceNo || null,
          balance_after: new Prisma.Decimal(destNewBal.toFixed(2)),
          date: txDate,
          note:
            params.note ||
            `Transfer from ${sourceAccount.account_name} (#${accId})`,
          user_id: actorUserId,
        },
      });

      return {
        transaction: sourceTx,
        destinationTransaction: destTx,
        previousBalance: sourcePrevBal,
        newBalance: sourceNewBal,
        destinationPreviousBalance: destPrevBal,
        destinationNewBalance: destNewBal,
        accountName: sourceAccount.account_name,
        destinationAccountName: destAccount.account_name,
      };
    }

    // 1. Lock single account row FOR UPDATE
    const lockedRows = await client.$queryRaw<
      Array<{ id: bigint; account_name: string; balance: Prisma.Decimal | string | number | null }>
    >`SELECT id, account_name, balance FROM financial_accounts WHERE id = ${accId} FOR UPDATE`;
    const account = lockedRows[0];
    if (!account) {
      throw new Error(`Financial account with ID ${accId} not found`);
    }

    const currentBal = round2(Number(account.balance || 0));

    let newBal: number;
    if (params.transactionType === "INFLOW" || params.transactionType === "TRANSFER_IN") {
      newBal = round2(currentBal + amt);
    } else if (params.transactionType === "OUTFLOW" || params.transactionType === "TRANSFER_OUT") {
      if (!params.allowOverdraft && amt > currentBal) {
        throw new Error(
          `Insufficient funds in account "${account.account_name}". Balance: ${currentBal}, Required: ${amt}`
        );
      }
      newBal = round2(currentBal - amt);
    } else {
      throw new Error(`Unsupported financial transaction type: ${params.transactionType}`);
    }

    // 2. Update account balance
    await client.financial_accounts.update({
      where: { id: accId },
      data: { balance: new Prisma.Decimal(newBal.toFixed(2)) },
    });

    // 3. Insert transaction record
    const transaction = await client.financial_transactions.create({
      data: {
        account_id: accId,
        business_unit_id: params.businessUnitId ? BigInt(params.businessUnitId) : null,
        transaction_type: params.transactionType,
        amount: new Prisma.Decimal(amt.toFixed(2)),
        reference_type: params.referenceType || "MANUAL_ADJUSTMENT",
        reference_id: params.referenceId ? BigInt(params.referenceId) : null,
        reference_no: params.referenceNo || null,
        balance_after: new Prisma.Decimal(newBal.toFixed(2)),
        date: params.date || new Date(),
        note: params.note || null,
        user_id: actorUserId,
      },
    });

    return {
      transaction,
      previousBalance: currentBal,
      newBalance: newBal,
      accountName: account.account_name,
    };
  };

  if (tx) {
    return execute(tx);
  } else {
    return prisma.$transaction(async (newTx) => execute(newTx));
  }
}

/**
 * Helper to get default account by payment method string
 */
export async function getAccountByPaymentMethod(
  method?: string | null,
  client: Prisma.TransactionClient | typeof prisma = prisma
) {
  const m = (method || "cash").toLowerCase();
  let type: "CASH" | "MFS" | "BANK" = "CASH";

  if (m.includes("bkash") || m.includes("nagad") || m.includes("rocket") || m.includes("mfs")) {
    type = "MFS";
  } else if (m.includes("bank") || m.includes("cheque") || m.includes("card")) {
    type = "BANK";
  }

  // Look for specific named account or fallback to first of type
  let account = await client.financial_accounts.findFirst({
    where: {
      account_type: type,
      status: "active",
      ...(m.includes("bkash")
        ? { account_name: { contains: "bkash" } }
        : m.includes("nagad")
        ? { account_name: { contains: "nagad" } }
        : {}),
    },
  });

  if (!account) {
    account = await client.financial_accounts.findFirst({
      where: { status: "active" },
    });
  }

  return account;
}

/**
 * Atomically reverses and deletes matched financial_transactions rows while keeping
 * financial_accounts.balance and subsequent balance_after snapshots synchronized under FOR UPDATE.
 */
export async function reverseAndDeleteFinancialTransactions(
  client: Prisma.TransactionClient,
  where: Prisma.financial_transactionsWhereInput
): Promise<number> {
  const finTxs = await client.financial_transactions.findMany({
    where,
    orderBy: { id: "asc" },
  });
  if (finTxs.length === 0) return 0;

  const accountIds = Array.from(new Set(finTxs.map((f) => f.account_id))).sort((a, b) =>
    a < b ? -1 : a > b ? 1 : 0
  );
  for (const accId of accountIds) {
    await client.$queryRaw`SELECT id FROM financial_accounts WHERE id = ${accId} FOR UPDATE`;
  }

  let totalNetReversed = 0;
  for (const ft of finTxs) {
    const amt = round2(Number(ft.amount || 0));
    if (amt > 0) {
      const txUpper = ft.transaction_type.toUpperCase();
      const isOutflow = txUpper === "OUTFLOW" || txUpper === "TRANSFER_OUT";
      const balShift = isOutflow ? amt : -amt;
      totalNetReversed = round2(totalNetReversed + amt);

      await client.financial_accounts.update({
        where: { id: ft.account_id },
        data: { balance: { increment: new Prisma.Decimal(balShift.toFixed(2)) } },
      });

      await client.financial_transactions.updateMany({
        where: { account_id: ft.account_id, id: { gt: ft.id } },
        data: { balance_after: { increment: new Prisma.Decimal(balShift.toFixed(2)) } },
      });
    }
    await client.financial_transactions.delete({ where: { id: ft.id } });
  }

  return totalNetReversed;
}

export interface CashbookEntry {
  id: string;
  timestamp: string;
  date_formatted: string;
  particulars: string;
  party_name: string;
  type: "inflow" | "outflow";
  category: string;
  inflow: number;
  outflow: number;
  ref_no: string;
  payment_method: string;
}

export interface CashbookPeriodData {
  startDateStr: string;
  endDateStr: string;
  openingBalance: number;
  salesCollection: number;
  dueCollection: number;
  otherInflows: number;
  totalInflow: number;
  supplierPayments: number;
  totalExpenses: number;
  otherOutflows: number;
  totalOutflow: number;
  netCashFlow: number;
  closingBalance: number;
  supplierPaymentsBreakdown: { name: string; total_paid: number }[];
  expensesBreakdown: { type_name: string; count: number; total_amount: number }[];
  transactions: CashbookEntry[];
}

function formatDhakaTimestamp(d: Date): string {
  return d.toLocaleDateString("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function makeCashSignature(dateStr: string, amount: number, method?: string | null): string {
  const normMethod = (method || "Cash").trim().toLowerCase();
  return `${dateStr}|${round2(amount).toFixed(2)}|${normMethod}`;
}

/**
 * Shared read-only Cashbook / Daily Ledger aggregator.
 * Eliminates duplication between daily-ledger and income-expense reports, enforces Dhaka business
 * date boundaries, avoids previous_due_amount fallback inflation on zero-cash discount rows,
 * and deduplicates overlapping supplier_due_collections vs purchase_payment_details rows.
 */
export async function getCashbookPeriodData(
  startDateStr: string,
  endDateStr: string
): Promise<CashbookPeriodData> {
  const range = buildDhakaDateRange(startDateStr, endDateStr);

  const [
    manualOpening,
    rawOrderPayments,
    rawCustomerDues,
    rawExpenses,
    rawSupplierDues,
    rawPurchasePayments,
    rawExtraFinTx,
  ] = await Promise.all([
    // 1. Opening Balance strictly on or before startDate (never endDate)
    prisma.opening_balances.findFirst({
      where: {
        date: {
          lte: range.dateColStart,
        },
      },
      orderBy: { date: "desc" },
    }),
    // 2. Sales cash collections (include orders.customer_id and orders.created_at to separate
    // initial POS payments from due-collection allocations)
    prisma.order_payment_details.findMany({
      where: {
        OR: [
          { due_collection_date: { gte: startDateStr, lte: endDateStr } },
          { orders: { invoice_date: { gte: range.dateColStart, lte: range.dateColEnd } } },
          { created_at: { gte: range.tsStart, lte: range.tsEnd } },
        ],
      },
      include: {
        orders: {
          select: {
            id: true,
            order_no: true,
            customer_id: true,
            invoice_date: true,
            created_at: true,
            customers: { select: { customer_name: true } },
          },
        },
      },
    }),
    // 3. Customer due collections
    prisma.customer_payment_details.findMany({
      where: {
        OR: [
          { due_collection_date: { gte: range.dateColStart, lte: range.dateColEnd } },
          { due_collection_date: null, created_at: { gte: range.tsStart, lte: range.tsEnd } },
        ],
      },
      include: {
        customers: { select: { customer_name: true } },
      },
    }),
    // 4. Operating expenses
    prisma.expenses.findMany({
      where: {
        OR: [
          { date: { gte: startDateStr, lte: endDateStr } },
          { date: "", created_at: { gte: range.tsStart, lte: range.tsEnd } },
        ],
      },
      include: {
        expense_types: { select: { type_name: true } },
        users_expenses_staff_idTousers: { select: { name: true, role: true } },
      },
    }),
    // 5. Supplier due collections
    prisma.supplier_due_collections.findMany({
      where: {
        OR: [
          { due_collection_date: { gte: range.dateColStart, lte: range.dateColEnd } },
          { due_collection_date: null, created_at: { gte: range.tsStart, lte: range.tsEnd } },
        ],
      },
      include: {
        suppliers: { select: { name: true, company: true } },
      },
    }),
    // 6. Standalone initial purchase payments (include purchases.supplier_id & created_at
    // to cleanly avoid double-counting FIFO allocations created via supplier_due_collections)
    prisma.purchase_payment_details.findMany({
      where: {
        OR: [
          { purchase_due_collection_date: { gte: range.dateColStart, lte: range.dateColEnd } },
          { purchases: { date: { gte: range.dateColStart, lte: range.dateColEnd } } },
          { purchase_due_collection_date: null, created_at: { gte: range.tsStart, lte: range.tsEnd } },
        ],
      },
      include: {
        purchases: {
          select: {
            purchase_id: true,
            supplier_id: true,
            date: true,
            created_at: true,
            suppliers: { select: { name: true } },
          },
        },
      },
    }),
    // 7. Additional cashbook flows logged solely in financial_transactions (e.g. PV-* expenses,
    // flock expenses, exchange EXC-* cash flows, capital, drawings, refunds)
    prisma.financial_transactions.findMany({
      where: {
        date: { gte: range.dateColStart, lte: range.dateColEnd },
        OR: [
          {
            reference_type: {
              in: ["EXPENSE", "DRAWING", "REFUND_PAID", "CAPITAL", "REFUND_RECEIVED"],
            },
          },
          {
            reference_no: { startsWith: "EXC-" },
          },
        ],
      },
      include: {
        financial_accounts: { select: { account_name: true, account_type: true } },
      },
    }),
  ]);

  const openingBalance = round2(
    manualOpening ? parseFloat(String(manualOpening.amount || 0)) || 0 : 0
  );

  const inRange = (bizDate: string) => bizDate >= startDateStr && bizDate <= endDateStr;

  const transactions: CashbookEntry[] = [];
  let salesCollection = 0;
  let dueCollection = 0;
  let otherInflows = 0;
  let supplierPayments = 0;
  let totalExpenses = 0;
  let otherOutflows = 0;

  const supplierMap = new Map<string, number>();
  const expenseMap = new Map<string, { count: number; total_amount: number }>();

  // Process Customer Due Collections first (NEVER fall back to previous_due_amount!)
  // so we can exclude duplicate order_payment_details rows generated by due-collection FIFO allocation.
  const matchedCustomerDues: {
    customer_id: bigint;
    paid: number;
    bizDate: string;
    createdAtMs: number;
  }[] = [];

  for (const dp of rawCustomerDues) {
    const bizDate = dp.due_collection_date
      ? toDhakaDateString(dp.due_collection_date)
      : toDhakaDateString(dp.created_at);
    if (!inRange(bizDate)) continue;

    const amount = round2(parseFloat(String(dp.paid_amount ?? "0")) || 0);
    if (amount <= 0) continue;

    matchedCustomerDues.push({
      customer_id: dp.customer_id,
      paid: amount,
      bizDate,
      createdAtMs: dp.created_at.getTime(),
    });

    const customerName = dp.customers?.customer_name || "Customer";
    dueCollection = round2(dueCollection + amount);

    transactions.push({
      id: `due-${dp.id}`,
      timestamp: dp.created_at.toISOString(),
      date_formatted: formatDhakaTimestamp(dp.created_at),
      particulars: "কাস্টমার বকেয়া আদায়",
      party_name: customerName,
      type: "inflow",
      category: "বকেয়া কালেকশন (Due Collection)",
      inflow: amount,
      outflow: 0,
      ref_no: `CUST-PAY-${dp.id}`,
      payment_method: dp.payment_method || "Cash",
    });
  }

  // Process Sales Cash Collections (initial POS/order-time payments only; skip due-collection allocations)
  for (const op of rawOrderPayments) {
    const bizDate =
      op.due_collection_date && /^\d{4}-\d{2}-\d{2}/.test(op.due_collection_date.trim())
        ? toDhakaDateString(op.due_collection_date)
        : op.orders?.invoice_date
        ? toDhakaDateString(op.orders.invoice_date)
        : toDhakaDateString(op.created_at);
    if (!inRange(bizDate)) continue;

    const amount = round2(parseFloat(String(op.paid_amount ?? "0")) || 0);
    if (amount <= 0) continue;

    const custId = op.orders?.customer_id;
    const orderCreatedMs = op.orders?.created_at ? op.orders.created_at.getTime() : 0;
    const opCreatedMs = op.created_at.getTime();
    const createdWithOrder = orderCreatedMs > 0 && Math.abs(opCreatedMs - orderCreatedMs) <= 10_000;

    if (!createdWithOrder && custId) {
      const allocatedByDueCollection = matchedCustomerDues.some((dp) => {
        if (dp.customer_id !== custId) return false;
        const sameTxWindow = Math.abs(opCreatedMs - dp.createdAtMs) <= 15_000;
        return sameTxWindow || dp.bizDate === bizDate;
      });
      if (allocatedByDueCollection) continue;
    }

    const orderNo = op.orders?.order_no || `#ORD-${op.order_id}`;
    const customerName = op.orders?.customers?.customer_name || "Walk-in Customer";
    salesCollection = round2(salesCollection + amount);

    transactions.push({
      id: `sale-${op.id}`,
      timestamp: op.created_at.toISOString(),
      date_formatted: formatDhakaTimestamp(op.created_at),
      particulars: `নগদ বিক্রি - ইনভয়েস ${orderNo}`,
      party_name: customerName,
      type: "inflow",
      category: "ক্যাশ সেলস (Sales)",
      inflow: amount,
      outflow: 0,
      ref_no: orderNo,
      payment_method: op.payment_method || "Cash",
    });
  }

  // Process Operating Expenses (and track any [PV:<ref>] expense voucher markers)
  const expensePvRefs = new Set<string>();
  for (const exp of rawExpenses) {
    const bizDate =
      exp.date && exp.date.trim()
        ? toDhakaDateString(exp.date)
        : toDhakaDateString(exp.created_at);
    if (!inRange(bizDate)) continue;

    const amount = round2(parseFloat(String(exp.expense_amount ?? "0")) || 0);
    if (amount <= 0) continue;

    const pvMatch = exp.expense_details ? String(exp.expense_details).match(/\[PV:([^\]]+)\]/) : null;
    if (pvMatch?.[1]) {
      expensePvRefs.add(pvMatch[1].trim());
    }

    const typeName = exp.expense_types?.type_name || "General Overhead";
    const staffInfo = exp.users_expenses_staff_idTousers?.name
      ? ` (${exp.users_expenses_staff_idTousers.name})`
      : "";

    totalExpenses = round2(totalExpenses + amount);
    const existingExp = expenseMap.get(typeName) || { count: 0, total_amount: 0 };
    existingExp.count += 1;
    existingExp.total_amount = round2(existingExp.total_amount + amount);
    expenseMap.set(typeName, existingExp);

    transactions.push({
      id: `exp-${exp.id}`,
      timestamp: exp.created_at.toISOString(),
      date_formatted: formatDhakaTimestamp(exp.created_at),
      particulars: `দোকানের খরচ - ${exp.expense_details || typeName}${staffInfo}`,
      party_name: typeName,
      type: "outflow",
      category: "দোকান খরচ (Expense)",
      inflow: 0,
      outflow: amount,
      ref_no: `EXP-${exp.id}`,
      payment_method: "Cash",
    });
  }

  // Process Supplier Due Collections and index signatures + tx windows to avoid double-counting FIFO purchase_payment_details
  const supplierSigCounts = new Map<string, number>();
  const matchedSupplierDues: { supplier_id: bigint; bizDate: string; createdAtMs: number }[] = [];
  for (const sp of rawSupplierDues) {
    const bizDate = sp.due_collection_date
      ? toDhakaDateString(sp.due_collection_date)
      : toDhakaDateString(sp.created_at);
    if (!inRange(bizDate)) continue;

    const amount = round2(parseFloat(String(sp.paid_amount ?? "0")) || 0);
    if (amount <= 0) continue;

    matchedSupplierDues.push({
      supplier_id: sp.supplier_id,
      bizDate,
      createdAtMs: sp.created_at.getTime(),
    });

    const supName = sp.suppliers?.name || "General Supplier";
    const method = sp.payment_method || "Cash";
    const sig = makeCashSignature(bizDate, amount, method);
    supplierSigCounts.set(sig, (supplierSigCounts.get(sig) || 0) + 1);

    supplierPayments = round2(supplierPayments + amount);
    supplierMap.set(supName, round2((supplierMap.get(supName) || 0) + amount));

    transactions.push({
      id: `sup-${sp.id}`,
      timestamp: sp.created_at.toISOString(),
      date_formatted: formatDhakaTimestamp(sp.created_at),
      particulars: "সাপ্লায়ার বকেয়া পরিশোধ",
      party_name: supName,
      type: "outflow",
      category: "সাপ্লায়ার পরিশোধ (Supplier Due)",
      inflow: 0,
      outflow: amount,
      ref_no: `SUP-PAY-${sp.id}`,
      payment_method: method,
    });
  }

  // Process standalone purchase_payment_details not already recorded via supplier_due_collections
  for (const pp of rawPurchasePayments) {
    const methodLower = (pp.payment_method || "").toLowerCase();
    // Non-cash egg credit barter settlements must never appear as cash outflows
    if (methodLower.includes("egg credit carryover")) continue;

    const bizDate = pp.purchase_due_collection_date
      ? toDhakaDateString(pp.purchase_due_collection_date)
      : pp.purchases?.date
      ? toDhakaDateString(pp.purchases.date)
      : toDhakaDateString(pp.created_at);
    if (!inRange(bizDate)) continue;

    const amount = round2(parseFloat(String(pp.paid_amount ?? "0")) || 0);
    if (amount <= 0) continue;

    const purCreatedMs = pp.purchases?.created_at ? pp.purchases.created_at.getTime() : 0;
    const ppCreatedMs = pp.created_at.getTime();
    const createdWithPurchase = purCreatedMs > 0 && Math.abs(ppCreatedMs - purCreatedMs) <= 10_000;

    if (!createdWithPurchase && pp.purchases?.supplier_id) {
      const allocatedBySupplierDue = matchedSupplierDues.some((sp) => {
        if (sp.supplier_id !== pp.purchases!.supplier_id) return false;
        const sameTxWindow = Math.abs(ppCreatedMs - sp.createdAtMs) <= 15_000;
        return sameTxWindow || sp.bizDate === bizDate;
      });
      if (allocatedBySupplierDue) continue;
    }

    const method = pp.payment_method || "Cash";
    const sig = makeCashSignature(bizDate, amount, method);
    const matchingDueCount = supplierSigCounts.get(sig) || 0;
    if (matchingDueCount > 0) {
      supplierSigCounts.set(sig, matchingDueCount - 1);
      continue;
    }

    const supName = pp.purchases?.suppliers?.name || "General Supplier";
    const purchaseNo = pp.purchases?.purchase_id || `#PUR-${pp.purchases_id}`;
    supplierPayments = round2(supplierPayments + amount);
    supplierMap.set(supName, round2((supplierMap.get(supName) || 0) + amount));

    transactions.push({
      id: `purpay-${pp.id}`,
      timestamp: pp.created_at.toISOString(),
      date_formatted: formatDhakaTimestamp(pp.created_at),
      particulars: `পার্চেজ নগদ পরিশোধ - ${purchaseNo}`,
      party_name: supName,
      type: "outflow",
      category: "পার্চেজ পরিশোধ (Purchase)",
      inflow: 0,
      outflow: amount,
      ref_no: purchaseNo,
      payment_method: method,
    });
  }

  // Process extra financial_transactions (unlinked PV-* vouchers, flock expenses, capital/drawings/refunds)
  for (const ft of rawExtraFinTx) {
    const bizDate = toDhakaDateString(ft.date);
    if (!inRange(bizDate)) continue;

    // Expenses written with EXP-<id> or [PV:<vNo>] are already covered by prisma.expenses above
    if (
      ft.reference_type === "EXPENSE" &&
      ft.reference_no &&
      (/^EXP-\d+$/i.test(ft.reference_no) || expensePvRefs.has(ft.reference_no))
    ) {
      continue;
    }

    const amount = round2(parseFloat(String(ft.amount ?? "0")) || 0);
    if (amount <= 0) continue;

    const txTypeUpper = ft.transaction_type.toUpperCase();
    const methodName = ft.financial_accounts?.account_name || "Cash";
    const refNo = ft.reference_no || `FIN-${ft.id}`;

    if (txTypeUpper === "INFLOW") {
      if (refNo.startsWith("EXC-")) {
        dueCollection = round2(dueCollection + amount);
      } else {
        otherInflows = round2(otherInflows + amount);
      }
      transactions.push({
        id: `fin-${ft.id}`,
        timestamp: ft.created_at.toISOString(),
        date_formatted: formatDhakaTimestamp(ft.created_at),
        particulars: ft.note || `অন্যান্য জমা (${ft.reference_type})`,
        party_name: ft.reference_type,
        type: "inflow",
        category:
          refNo.startsWith("EXC-")
            ? "বিনিময় নগদ আদায় (Exchange Cash)"
            : ft.reference_type === "REFUND_RECEIVED"
            ? "রিফান্ড প্রাপ্তি (Refund)"
            : "অন্যান্য জমা (Capital/Other)",
        inflow: amount,
        outflow: 0,
        ref_no: refNo,
        payment_method: methodName,
      });
    } else if (txTypeUpper === "OUTFLOW") {
      if (ft.reference_type === "EXPENSE") {
        totalExpenses = round2(totalExpenses + amount);
        const typeName = ft.note?.includes("[POULTRY_FLOCK]")
          ? "Poultry Flock Expense"
          : "Payment Voucher Expense";
        const existingExp = expenseMap.get(typeName) || { count: 0, total_amount: 0 };
        existingExp.count += 1;
        existingExp.total_amount = round2(existingExp.total_amount + amount);
        expenseMap.set(typeName, existingExp);
      } else if (refNo.startsWith("EXC-") && ft.reference_type === "PURCHASE_PAYMENT") {
        supplierPayments = round2(supplierPayments + amount);
        const exLabel = "বিনিময় নগদ পরিশোধ (Exchange)";
        supplierMap.set(exLabel, round2((supplierMap.get(exLabel) || 0) + amount));
      } else {
        otherOutflows = round2(otherOutflows + amount);
      }

      transactions.push({
        id: `fin-${ft.id}`,
        timestamp: ft.created_at.toISOString(),
        date_formatted: formatDhakaTimestamp(ft.created_at),
        particulars: ft.note || `অন্যান্য খরচ (${ft.reference_type})`,
        party_name: ft.reference_type,
        type: "outflow",
        category:
          ft.reference_type === "EXPENSE"
            ? "দোকান খরচ (Voucher)"
            : refNo.startsWith("EXC-")
            ? "বিনিময় পরিশোধ (Exchange Cash)"
            : "অন্যান্য পরিশোধ (Drawing/Refund)",
        inflow: 0,
        outflow: amount,
        ref_no: refNo,
        payment_method: methodName,
      });
    }
  }

  transactions.sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  const totalInflow = round2(salesCollection + dueCollection + otherInflows);
  const totalOutflow = round2(supplierPayments + totalExpenses + otherOutflows);
  const netCashFlow = round2(totalInflow - totalOutflow);
  const closingBalance = round2(openingBalance + netCashFlow);

  return {
    startDateStr,
    endDateStr,
    openingBalance,
    salesCollection,
    dueCollection,
    otherInflows,
    totalInflow,
    supplierPayments,
    totalExpenses,
    otherOutflows,
    totalOutflow,
    netCashFlow,
    closingBalance,
    supplierPaymentsBreakdown: Array.from(supplierMap.entries()).map(([name, total_paid]) => ({
      name,
      total_paid,
    })),
    expensesBreakdown: Array.from(expenseMap.entries()).map(([type_name, info]) => ({
      type_name,
      count: info.count,
      total_amount: info.total_amount,
    })),
    transactions,
  };
}
