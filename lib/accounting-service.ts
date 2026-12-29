import prisma from "@/lib/prisma";
import {
  recordFinancialTransaction,
  getAccountByPaymentMethod,
  round2,
  getDhakaTodayString,
  toDhakaDateString,
  toDhakaDateColumn,
  buildDhakaDateRange,
  computeSafeOrderLineCogs,
} from "@/lib/financial-service";
import {
  recordPartyTransaction,
  allocatePaymentToCustomerOrders,
  allocatePaymentToSupplierPurchases,
} from "@/lib/party-ledger-service";
import { logAudit } from "@/lib/audit-service";

export interface DateFilterParams {
  startDate?: Date;
  endDate?: Date;
}

export interface RecordPaymentVoucherParams {
  voucherType: "SUPPLIER_PAYMENT" | "EXPENSE";
  supplierId?: bigint | number | null;
  expenseTypeId?: bigint | number | null;
  businessUnitId?: bigint | number | null;
  amount: number;
  paymentMethod: string;
  referenceNo?: string | null;
  date?: Date;
  note?: string | null;
  userId: bigint | number;
}

export interface RecordReceiptVoucherParams {
  customerId: bigint | number;
  businessUnitId?: bigint | number | null;
  amount: number;
  paymentMethod: string;
  referenceNo?: string | null;
  date?: Date;
  note?: string | null;
  userId: bigint | number;
}

/**
 * 1. Consolidated Profit and Loss Statement (Authoritative Persisted Accounting)
 * Mathematically separates Revenue from Due Collections and Purchases from Supplier Payments.
 */
export async function getConsolidatedProfitAndLoss(params?: DateFilterParams) {
  const todayStr = getDhakaTodayString();
  const dhakaYear = todayStr.slice(0, 4);
  const startDateStr = params?.startDate ? toDhakaDateString(params.startDate) : `${dhakaYear}-01-01`;
  const endDateStr = params?.endDate ? toDhakaDateString(params.endDate) : todayStr;
  const range = buildDhakaDateRange(startDateStr, endDateStr);

  const classifyProductBu = (prod: {
    product_name?: string | null;
    surface_finish?: string | null;
    categories?: { category_name?: string | null } | null;
    feed_products?: unknown;
    egg_collection_grades?: unknown[];
    fish_harvests?: unknown[];
  } | null | undefined): "FEED" | "EGG" | "FISH" | "GENERAL" => {
    if (!prod) return "GENERAL";
    const pName = (prod.product_name || "").toLowerCase();
    const catName = (prod.categories?.category_name || "").toLowerCase();
    const sf = String(prod.surface_finish || "");

    if (prod.feed_products || pName.includes("feed") || catName.includes("feed") || pName.includes("ফিড")) {
      return "FEED";
    }
    if (
      sf === "EGG_UNIFIED" ||
      sf.startsWith("EGG_GRADE:") ||
      sf === "EGG_BROKEN" ||
      (prod.egg_collection_grades?.length || 0) > 0 ||
      pName.includes("egg") ||
      catName.includes("egg") ||
      pName.includes("ডিম")
    ) {
      return "EGG";
    }
    if (
      sf.startsWith("FISH_BATCH:") ||
      sf.startsWith("FISH_MANUAL:") ||
      (prod.fish_harvests?.length || 0) > 0 ||
      pName.includes("fish") ||
      catName.includes("fish") ||
      pName.includes("মাছ")
    ) {
      return "FISH";
    }
    return "GENERAL";
  };

  // 1. Fetch Sales Orders by Asia/Dhaka business date (invoice_date primary, created_at fallback)
  const orders = await prisma.orders.findMany({
    where: {
      OR: [
        { invoice_date: { gte: range.dateColStart, lte: range.dateColEnd } },
        { invoice_date: null, created_at: { gte: range.tsStart, lte: range.tsEnd } },
      ],
    },
    include: {
      order_details: {
        include: {
          products: {
            include: {
              categories: true,
              feed_products: true,
              egg_collection_grades: { take: 1 },
              fish_harvests: { take: 1 },
            },
          },
        },
      },
    },
  });

  // Batch-load SALE_OUTWARD stock movements and fish harvests for normalized COGS
  const orderIds = orders.map((o) => o.id);
  const orderNos = orders.map((o) => o.order_no).filter((n): n is string => Boolean(n));

  const [saleMovements, fishHarvests] =
    orderIds.length > 0
      ? await Promise.all([
          prisma.stock_movements.findMany({
            where: {
              movement_type: "SALE_OUTWARD",
              reference_type: "ORDER",
              OR: [
                { reference_id: { in: orderIds } },
                ...(orderNos.length > 0 ? [{ reference_no: { in: orderNos } }] : []),
              ],
            },
            orderBy: { id: "asc" },
            select: { product_id: true, quantity: true, reference_id: true, reference_no: true },
          }),
          orderNos.length > 0
            ? prisma.fish_harvests.findMany({
                where: { harvest_no: { in: orderNos } },
                select: { harvest_no: true, product_id: true, cost_allocated: true, note: true },
              })
            : Promise.resolve([]),
        ])
      : [[], []];

  const orderNoToId = new Map<string, bigint>();
  for (const o of orders) {
    if (o.order_no) orderNoToId.set(o.order_no, o.id);
  }
  const moveQtyByOrderProd = new Map<string, number>();
  for (const m of saleMovements) {
    const refId = m.reference_id ?? (m.reference_no ? orderNoToId.get(m.reference_no) : undefined);
    if (!refId) continue;
    const key = `${refId}:${m.product_id}`;
    if (!moveQtyByOrderProd.has(key)) {
      moveQtyByOrderProd.set(key, Number(m.quantity || 0));
    }
  }

  const harvestCostByOrderNoProd = new Map<string, number>();
  for (const h of fishHarvests) {
    if (h.note && h.note.includes("[FISH_SALE_META:")) continue;
    const orderNo = h.harvest_no.replace(/-\d+$/, "");
    const key = `${orderNo}:${h.product_id}`;
    harvestCostByOrderNoProd.set(
      key,
      round2((harvestCostByOrderNoProd.get(key) || 0) + Number(h.cost_allocated || 0))
    );
  }

  // Calculate Revenue (net of order discounts) and COGS by Business Unit
  let feedRevenue = 0;
  let feedCogs = 0;
  let eggRevenue = 0;
  let eggCogs = 0;
  let fishRevenue = 0;
  let fishCogs = 0;
  let generalRevenue = 0;
  let generalCogs = 0;
  let grossSalesRevenue = 0;
  let totalOrderDiscounts = 0;

  for (const order of orders) {
    const lineItems = order.order_details.map((item) => {
      const qty = parseFloat(String(item.quantity || "0")) || 0;
      const sellingPrice = parseFloat(String(item.selling_price || item.price || "0")) || 0;
      const itemRevenue = round2(qty * sellingPrice);
      const moveQty = moveQtyByOrderProd.get(`${order.id}:${item.product_id}`) ?? null;
      const harvestCost = order.order_no
        ? harvestCostByOrderNoProd.get(`${order.order_no}:${item.product_id}`) ?? null
        : null;
      const itemCogs = computeSafeOrderLineCogs({
        orderQty: qty,
        normalizedBaseQty: moveQty,
        detailCostPrice: parseFloat(String(item.price || "0")) || 0,
        detailSellingPrice: sellingPrice,
        productCostPrice: parseFloat(String(item.products?.cost_price || "0")) || 0,
        surfaceFinish: item.products?.surface_finish,
        harvestAllocatedCost: harvestCost,
      });
      const bu = classifyProductBu(item.products);
      return { itemRevenue, itemCogs, bu };
    });

    const orderLinesSum = lineItems.reduce((s, li) => s + li.itemRevenue, 0);
    const orderDiscount = Math.max(0, Number(order.discount_amount || 0));
    grossSalesRevenue = round2(grossSalesRevenue + orderLinesSum);
    totalOrderDiscounts = round2(totalOrderDiscounts + orderDiscount);

    for (const li of lineItems) {
      const discShare =
        orderLinesSum > 0 ? round2((li.itemRevenue / orderLinesSum) * orderDiscount) : 0;
      const netLineRev = round2(Math.max(0, li.itemRevenue - discShare));

      if (li.bu === "FEED") {
        feedRevenue = round2(feedRevenue + netLineRev);
        feedCogs = round2(feedCogs + li.itemCogs);
      } else if (li.bu === "EGG") {
        eggRevenue = round2(eggRevenue + netLineRev);
        eggCogs = round2(eggCogs + li.itemCogs);
      } else if (li.bu === "FISH") {
        fishRevenue = round2(fishRevenue + netLineRev);
        fishCogs = round2(fishCogs + li.itemCogs);
      } else {
        generalRevenue = round2(generalRevenue + netLineRev);
        generalCogs = round2(generalCogs + li.itemCogs);
      }
    }
  }

  // 2. Subtract Returns (Sales Return Inward) attributed accurately via ret.product_id
  const allReturns = await prisma.product_returns.findMany({
    include: {
      orders: {
        include: {
          order_details: {
            include: {
              products: {
                include: {
                  categories: true,
                  feed_products: true,
                  egg_collection_grades: { take: 1 },
                  fish_harvests: { take: 1 },
                },
              },
            },
          },
        },
      },
    },
  });

  const periodReturns = allReturns.filter((r) => {
    const bizDate = r.date ? toDhakaDateString(r.date) : toDhakaDateString(r.created_at);
    return bizDate >= startDateStr && bizDate <= endDateStr;
  });

  const returnProdIds = Array.from(
    new Set(
      periodReturns
        .map((r) => r.product_id)
        .filter((pid): pid is bigint => pid !== null && pid !== undefined)
    )
  );
  const returnProds =
    returnProdIds.length > 0
      ? await prisma.products.findMany({
          where: { id: { in: returnProdIds } },
          include: {
            categories: true,
            feed_products: true,
            egg_collection_grades: { take: 1 },
            fish_harvests: { take: 1 },
          },
        })
      : [];
  const returnProdMap = new Map<string, (typeof returnProds)[number]>();
  for (const p of returnProds) {
    returnProdMap.set(p.id.toString(), p);
  }

  let totalReturnsDeduction = 0;
  let feedReturns = 0;
  let eggReturns = 0;
  let fishReturns = 0;
  let generalReturns = 0;

  for (const ret of periodReturns) {
    const grossRet = parseFloat(String(ret.amount || "0")) || 0;
    const discRet = parseFloat(String(ret.discount_amount || "0")) || 0;
    const netRetAmt = round2(Math.max(0, grossRet - discRet));
    totalReturnsDeduction = round2(totalReturnsDeduction + netRetAmt);

    const directProd = ret.product_id ? returnProdMap.get(ret.product_id.toString()) : undefined;
    const fallbackProd = directProd ?? ret.orders?.order_details?.[0]?.products;
    const bu = classifyProductBu(fallbackProd);

    if (bu === "FEED") {
      feedReturns = round2(feedReturns + netRetAmt);
    } else if (bu === "EGG") {
      eggReturns = round2(eggReturns + netRetAmt);
    } else if (bu === "FISH") {
      fishReturns = round2(fishReturns + netRetAmt);
    } else {
      generalReturns = round2(generalReturns + netRetAmt);
    }
  }

  const netSalesRevenue = round2(Math.max(0, grossSalesRevenue - totalOrderDiscounts - totalReturnsDeduction));
  const totalCogs = round2(feedCogs + eggCogs + fishCogs + generalCogs);
  const grossProfit = round2(netSalesRevenue - totalCogs);
  const grossMarginPercent = netSalesRevenue > 0 ? round2((grossProfit / netSalesRevenue) * 100) : 0;

  // 3. Operating Expenses Breakdown (General overheads; exclude fish-batch capitalized rows [BATCH:<id>] already capitalized into fish_batches/fish_cogs)
  const allExpenses = await prisma.expenses.findMany({
    include: {
      expense_types: true,
    },
  });

  const periodExpenses = allExpenses.filter((e) => {
    const bizDate = e.date ? toDhakaDateString(e.date) : toDhakaDateString(e.created_at);
    return bizDate >= startDateStr && bizDate <= endDateStr;
  });

  const expenseBreakdownMap = new Map<string, number>();
  let totalOperatingExpenses = 0;

  for (const exp of periodExpenses) {
    if (exp.expense_details && /\[BATCH:\d+\]/.test(exp.expense_details)) {
      continue;
    }
    const typeName = exp.expense_types?.type_name || "General Overhead";
    const amt = round2(parseFloat(String(exp.expense_amount || 0)) || 0);
    totalOperatingExpenses = round2(totalOperatingExpenses + amt);
    expenseBreakdownMap.set(typeName, round2((expenseBreakdownMap.get(typeName) || 0) + amt));
  }

  const operatingExpensesList = Array.from(expenseBreakdownMap.entries()).map(([category, amount]) => ({
    category,
    amount: round2(amount),
  }));

  // 4. Net Operating Profit
  const netOperatingProfit = round2(grossProfit - totalOperatingExpenses);
  const netMarginPercent = netSalesRevenue > 0 ? round2((netOperatingProfit / netSalesRevenue) * 100) : 0;

  // 5. Business Unit Breakdown
  const netFeedRev = round2(Math.max(0, feedRevenue - feedReturns));
  const netEggRev = round2(Math.max(0, eggRevenue - eggReturns));
  const netFishRev = round2(Math.max(0, fishRevenue - fishReturns));
  const netGeneralRev = round2(Math.max(0, generalRevenue - generalReturns));

  const businessUnitBreakdown = [
    {
      unit_code: "FEED",
      unit_name: "Poultry & Fish Feed Trading",
      revenue: netFeedRev,
      cogs: feedCogs,
      gross_profit: round2(netFeedRev - feedCogs),
      margin_percent: netFeedRev > 0 ? round2(((netFeedRev - feedCogs) / netFeedRev) * 100) : 0,
    },
    {
      unit_code: "EGG",
      unit_name: "Layer Poultry & Egg Production",
      revenue: netEggRev,
      cogs: eggCogs,
      gross_profit: round2(netEggRev - eggCogs),
      margin_percent: netEggRev > 0 ? round2(((netEggRev - eggCogs) / netEggRev) * 100) : 0,
    },
    {
      unit_code: "FISH",
      unit_name: "Own-Pond Fish Farming & Sales",
      revenue: netFishRev,
      cogs: fishCogs,
      gross_profit: round2(netFishRev - fishCogs),
      margin_percent: netFishRev > 0 ? round2(((netFishRev - fishCogs) / netFishRev) * 100) : 0,
    },
    {
      unit_code: "GENERAL",
      unit_name: "POS & Retail General Products",
      revenue: netGeneralRev,
      cogs: generalCogs,
      gross_profit: round2(netGeneralRev - generalCogs),
      margin_percent: netGeneralRev > 0 ? round2(((netGeneralRev - generalCogs) / netGeneralRev) * 100) : 0,
    },
  ];

  return {
    statement: "CONSOLIDATED_PROFIT_AND_LOSS",
    period: {
      start_date: startDateStr,
      end_date: endDateStr,
    },
    revenue: {
      gross_sales_revenue: grossSalesRevenue,
      discount_deductions: totalOrderDiscounts,
      returns_deductions: totalReturnsDeduction,
      net_sales_revenue: netSalesRevenue,
    },
    cost_of_goods_sold: {
      feed_cogs: feedCogs,
      egg_cogs: eggCogs,
      fish_cogs: fishCogs,
      general_cogs: generalCogs,
      total_cogs: totalCogs,
    },
    gross_profit: grossProfit,
    gross_margin_percent: grossMarginPercent,
    operating_expenses: {
      breakdown: operatingExpensesList,
      total_operating_expenses: totalOperatingExpenses,
    },
    net_operating_profit: netOperatingProfit,
    net_margin_percent: netMarginPercent,
    business_units: businessUnitBreakdown,
  };
}

/**
 * 2. Business-Unit Detailed Profit & Loss and Cost Reconciliation
 */
export async function getBusinessUnitProfitAndLoss(params?: DateFilterParams) {
  const startDate = params?.startDate || new Date(new Date().getFullYear(), 0, 1);
  const endDate = params?.endDate || new Date();
  endDate.setHours(23, 59, 59, 999);

  const [internalFeedIssues, eggCollections, fishBatches, fishHarvests] = await Promise.all([
    // Internal Feed Transfers
    prisma.internal_feed_issues.findMany({
      where: { date: { gte: startDate, lte: endDate } },
    }),
    // Egg Collections and Breakages
    prisma.egg_collections.findMany({
      where: { collection_date: { gte: startDate, lte: endDate }, status: "COMPLETED" },
    }),
    // Fish Batches
    prisma.fish_batches.findMany({
      include: { fish_ponds: true, fish_species: true },
    }),
    // Fish Harvests
    prisma.fish_harvests.findMany({
      where: { date: { gte: startDate, lte: endDate } },
    }),
  ]);

  // Feed Internal Transfers Reconciliation
  let internalFeedToPoultryKg = 0;
  let internalFeedToPoultryCost = 0;
  let internalFeedToFishKg = 0;
  let internalFeedToFishCost = 0;

  for (const issue of internalFeedIssues) {
    const kg = Number(issue.total_kg || 0);
    const cost = Number(issue.total_cost || 0);
    if (issue.destination_type === "POULTRY_FARM") {
      internalFeedToPoultryKg += kg;
      internalFeedToPoultryCost += cost;
    } else {
      internalFeedToFishKg += kg;
      internalFeedToFishCost += cost;
    }
  }

  // Egg Production Cost Allocations
  let totalEggsCollected = 0;
  let totalEggsAccepted = 0;
  let totalEggBreakage = 0;
  let totalFlockExpensesAllocated = 0;

  for (const col of eggCollections) {
    totalEggsCollected += col.total_collected;
    totalEggsAccepted += col.accepted_quantity;
    totalEggBreakage += col.rejected_breakage;
    totalFlockExpensesAllocated += Number(col.allocated_expenses || 0);
  }

  const eggBreakageRate = totalEggsCollected > 0 ? (totalEggBreakage / totalEggsCollected) * 100 : 0;
  const avgCostPerAcceptedEgg = totalEggsAccepted > 0 ? totalFlockExpensesAllocated / totalEggsAccepted : 0;

  // Fish Farming Cost Allocations
  let totalFingerlingStockCost = 0;
  let totalFishHarvestedKg = 0;
  let totalFishHarvestCostAllocated = 0;

  for (const b of fishBatches) {
    totalFingerlingStockCost += Number(b.fingerling_total_cost || 0);
  }
  for (const h of fishHarvests) {
    totalFishHarvestedKg += Number(h.total_weight_kg || 0);
    totalFishHarvestCostAllocated += Number(h.cost_allocated || 0);
  }

  return {
    period: {
      start_date: startDate.toISOString().split("T")[0],
      end_date: endDate.toISOString().split("T")[0],
    },
    internal_feed_transfers: {
      to_poultry_farm: {
        total_kg: parseFloat(internalFeedToPoultryKg.toFixed(2)),
        total_cost: parseFloat(internalFeedToPoultryCost.toFixed(2)),
      },
      to_fish_ponds: {
        total_kg: parseFloat(internalFeedToFishKg.toFixed(2)),
        total_cost: parseFloat(internalFeedToFishCost.toFixed(2)),
      },
      total_internal_transfers_cost: parseFloat((internalFeedToPoultryCost + internalFeedToFishCost).toFixed(2)),
      guarantee: "Strictly transferred to production batch cost; ZERO external sales revenue or receivable generated.",
    },
    egg_production_costing: {
      total_collected: totalEggsCollected,
      total_accepted: totalEggsAccepted,
      total_breakage: totalEggBreakage,
      breakage_rate_percent: parseFloat(eggBreakageRate.toFixed(2)),
      total_expenses_allocated: parseFloat(totalFlockExpensesAllocated.toFixed(2)),
      avg_cost_per_accepted_egg: parseFloat(avgCostPerAcceptedEgg.toFixed(4)),
    },
    fish_farming_costing: {
      total_fingerling_investment: parseFloat(totalFingerlingStockCost.toFixed(2)),
      feed_allocated_to_ponds: parseFloat(internalFeedToFishCost.toFixed(2)),
      total_harvested_kg: parseFloat(totalFishHarvestedKg.toFixed(2)),
      total_harvest_cost_allocated: parseFloat(totalFishHarvestCostAllocated.toFixed(2)),
      avg_harvest_cost_per_kg: totalFishHarvestedKg > 0
        ? parseFloat((totalFishHarvestCostAllocated / totalFishHarvestedKg).toFixed(2))
        : 0,
    },
  };
}

/**
 * 3. Cash & Bank Accounts Liquidity Reconciliation
 * Verifies that current account balances match exactly with sum of recorded inflows and outflows.
 */
export async function getCashAndBankReconciliation(asOfDate?: Date) {
  const targetDateStr = asOfDate ? toDhakaDateString(asOfDate) : getDhakaTodayString();

  const [accounts, allTransactions] = await Promise.all([
    prisma.financial_accounts.findMany({
      orderBy: { id: "asc" },
    }),
    prisma.financial_transactions.findMany({
      orderBy: [{ date: "asc" }, { id: "asc" }],
    }),
  ]);

  const txByAccount = new Map<string, typeof allTransactions>();
  for (const tx of allTransactions) {
    const key = String(tx.account_id);
    const list = txByAccount.get(key) || [];
    list.push(tx);
    txByAccount.set(key, list);
  }

  const isInflowType = (type: string) => type === "INFLOW" || type === "TRANSFER_IN";

  const accountSummaries = [];
  let grandTotalLiquidity = 0;
  let totalDiscrepancies = 0;

  for (const acc of accounts) {
    const txList = txByAccount.get(String(acc.id)) || [];
    const recordedBalance = round2(Number(acc.balance || 0));

    // Derive initial historical opening balance before first ledger transaction (never from acc.balance when ledger exists)
    let openingBalance = 0;
    if (txList.length > 0) {
      const firstTx = txList[0];
      const firstAmt = Number(firstTx.amount || 0);
      const firstSigned = isInflowType(firstTx.transaction_type) ? firstAmt : -firstAmt;
      openingBalance = round2(Number(firstTx.balance_after || 0) - firstSigned);
    } else {
      openingBalance = recordedBalance;
    }

    let periodInflow = 0;
    let periodOutflow = 0;
    let allTimeInflow = 0;
    let allTimeOutflow = 0;
    let asOfLastTxBal = openingBalance;
    let asOfTxCount = 0;

    for (const tx of txList) {
      const amt = Number(tx.amount || 0);
      const inflow = isInflowType(tx.transaction_type);
      if (inflow) allTimeInflow = round2(allTimeInflow + amt);
      else allTimeOutflow = round2(allTimeOutflow + amt);

      const txDateStr = toDhakaDateString(tx.date);
      if (txDateStr <= targetDateStr) {
        asOfTxCount++;
        if (inflow) periodInflow = round2(periodInflow + amt);
        else periodOutflow = round2(periodOutflow + amt);
        asOfLastTxBal = round2(Number(tx.balance_after || 0));
      }
    }

    const expectedAsOfClosing = round2(openingBalance + periodInflow - periodOutflow);
    const expectedAllTimeClosing = round2(openingBalance + allTimeInflow - allTimeOutflow);

    // Non-tautological discrepancy check: verify live recorded balance vs full ledger AND as-of closing
    const fullLedgerDiscrepancy = round2(recordedBalance - expectedAllTimeClosing);
    const asOfDiscrepancy =
      asOfTxCount === txList.length
        ? fullLedgerDiscrepancy
        : round2(asOfLastTxBal - expectedAsOfClosing);
    const isReconciled =
      Math.abs(fullLedgerDiscrepancy) < 0.01 && Math.abs(asOfDiscrepancy) < 0.01;

    if (!isReconciled) {
      totalDiscrepancies++;
    }

    const displayClosing = asOfTxCount === txList.length ? recordedBalance : expectedAsOfClosing;
    grandTotalLiquidity = round2(grandTotalLiquidity + displayClosing);

    accountSummaries.push({
      id: Number(acc.id),
      account_name: acc.account_name,
      account_type: acc.account_type,
      account_number: acc.account_number,
      bank_name: acc.bank_name,
      opening_balance: openingBalance,
      total_inflow: periodInflow,
      total_outflow: periodOutflow,
      current_balance: recordedBalance,
      expected_balance: expectedAsOfClosing,
      discrepancy: fullLedgerDiscrepancy,
      transaction_net_flow: round2(periodInflow - periodOutflow),
      is_reconciled: isReconciled,
    });
  }

  return {
    as_of_date: targetDateStr,
    total_liquidity: grandTotalLiquidity,
    all_reconciled: totalDiscrepancies === 0,
    accounts: accountSummaries,
  };
}

/**
 * 4. Customer Receivables & Aging Report
 * Analyzes outstanding dues and categorizes them into aging brackets without N+1 queries.
 */
export async function getCustomerReceivablesAndAging() {
  const [customers, latestOrderGroups] = await Promise.all([
    prisma.customers.findMany({
      orderBy: { id: "desc" },
    }),
    prisma.orders.groupBy({
      by: ["customer_id"],
      where: { customer_id: { not: null } },
      _max: {
        invoice_date: true,
        created_at: true,
      },
    }),
  ]);

  const latestOrderDateByCust = new Map<string, Date>();
  for (const grp of latestOrderGroups) {
    if (!grp.customer_id) continue;
    const d = grp._max.invoice_date || grp._max.created_at;
    if (d) latestOrderDateByCust.set(grp.customer_id.toString(), d);
  }

  const todayMidUtc = new Date(`${getDhakaTodayString()}T00:00:00.000Z`).getTime();
  let totalReceivables = 0;
  let current0To30 = 0;
  let aging31To60 = 0;
  let aging61To90 = 0;
  let aging90Plus = 0;

  const dueCustomers = [];

  for (const c of customers) {
    const dueAmt = round2(parseFloat(c.previous_due_amount || "0") || 0);
    if (dueAmt > 0) {
      totalReceivables = round2(totalReceivables + dueAmt);

      const rawOrderDate = latestOrderDateByCust.get(c.id.toString()) || new Date();
      const orderDateStr = toDhakaDateString(rawOrderDate);
      const orderMidUtc = new Date(`${orderDateStr}T00:00:00.000Z`).getTime();
      const diffDays = Math.max(0, Math.floor((todayMidUtc - orderMidUtc) / (1000 * 60 * 60 * 24)));

      let agingBracket = "0-30 Days";
      if (diffDays > 90) {
        agingBracket = "90+ Days";
        aging90Plus = round2(aging90Plus + dueAmt);
      } else if (diffDays > 60) {
        agingBracket = "61-90 Days";
        aging61To90 = round2(aging61To90 + dueAmt);
      } else if (diffDays > 30) {
        agingBracket = "31-60 Days";
        aging31To60 = round2(aging31To60 + dueAmt);
      } else {
        current0To30 = round2(current0To30 + dueAmt);
      }

      dueCustomers.push({
        id: Number(c.id),
        customer_id: c.customer_id,
        name: c.customer_name,
        mobile: c.mobile,
        due_amount: dueAmt,
        days_overdue: diffDays,
        aging_bracket: agingBracket,
      });
    }
  }

  return {
    total_receivables: totalReceivables,
    aging_summary: {
      current_0_30: current0To30,
      aging_31_60: aging31To60,
      aging_61_90: aging61To90,
      aging_90_plus: aging90Plus,
    },
    customers_count: dueCustomers.length,
    due_customers: dueCustomers,
  };
}

/**
 * 5. Supplier Payables Report
 */
export async function getSupplierPayablesAndAging() {
  const suppliers = await prisma.suppliers.findMany({
    orderBy: { id: "desc" },
  });

  let totalPayables = 0;
  const dueSuppliers = [];

  for (const s of suppliers) {
    const payableAmt = round2(parseFloat(s.purchase_payable_amount || "0") || 0);
    if (payableAmt > 0) {
      totalPayables = round2(totalPayables + payableAmt);

      dueSuppliers.push({
        id: Number(s.id),
        supplier_id: s.supplier_id,
        name: s.name,
        company: s.company,
        mobile: s.mobile,
        payable_amount: payableAmt,
      });
    }
  }

  return {
    total_payables: totalPayables,
    suppliers_count: dueSuppliers.length,
    due_suppliers: dueSuppliers,
  };
}

/**
 * 6. Inventory Valuation on Balance Sheet (Authoritative Stock Valuation)
 * Unsold inventory is treated as balance sheet asset, NEVER counted in COGS until sold.
 * Standing live fish pond batches are valued once under live_fish_ponds (never double-counted in products).
 */
export async function getInventoryValuationReport() {
  const [products, fishBatches] = await Promise.all([
    prisma.products.findMany({
      where: { status: "active" },
      include: {
        categories: true,
        units: true,
        feed_products: true,
        egg_collection_grades: { take: 1 },
      },
    }),
    prisma.fish_batches.findMany({
      where: { status: { in: ["ACTIVE", "PARTIALLY_HARVESTED"] } },
      include: { fish_ponds: true, fish_species: true },
    }),
  ]);

  const activeFishBatchIds = new Set(fishBatches.map((b) => String(b.id)));
  const activeFishProductIds = new Set(
    fishBatches
      .filter((b) => b.product_id && b.product_id > BigInt(0))
      .map((b) => String(b.product_id))
  );

  let feedValuation = 0;
  let eggValuation = 0;
  let fishStockValuation = 0;
  let generalValuation = 0;

  const productValuations = [];

  for (const p of products) {
    const sf = String(p.surface_finish || "");
    if (sf.startsWith("FISH_BATCH:")) {
      const batchIdStr = sf.slice(11).trim();
      if (activeFishBatchIds.has(batchIdStr)) {
        continue; // Live pond batch biomass is valued separately under live_fish_ponds
      }
    }
    if (activeFishProductIds.has(String(p.id))) {
      continue;
    }

    const qty = parseFloat(p.quantity || "0") || 0;
    const cost = parseFloat(p.cost_price || "0") || 0;
    const val = round2(qty * cost);

    const pName = (p.product_name || "").toLowerCase();
    const catName = (p.categories?.category_name || "").toLowerCase();

    let businessUnit = "GENERAL";
    if (p.feed_products || pName.includes("feed") || catName.includes("feed") || pName.includes("ফিড")) {
      businessUnit = "FEED";
      feedValuation = round2(feedValuation + val);
    } else if (
      sf === "EGG_UNIFIED" ||
      sf.startsWith("EGG_GRADE:") ||
      sf === "EGG_BROKEN" ||
      p.egg_collection_grades.length ||
      pName.includes("egg") ||
      catName.includes("egg") ||
      pName.includes("ডিম")
    ) {
      businessUnit = "EGG";
      eggValuation = round2(eggValuation + val);
    } else if (pName.includes("fish") || catName.includes("fish") || pName.includes("মাছ")) {
      businessUnit = "FISH";
      fishStockValuation = round2(fishStockValuation + val);
    } else {
      generalValuation = round2(generalValuation + val);
    }

    if (qty > 0 || val > 0) {
      productValuations.push({
        id: Number(p.id),
        name: p.product_name,
        business_unit: businessUnit,
        unit: p.units?.unit_name || "Piece",
        quantity: qty,
        cost_price: round2(cost),
        valuation: val,
      });
    }
  }

  // Live Fish in Ponds (Live Biomass valuation)
  let liveFishBiomassValuation = 0;
  const pondBiomassValuations = [];

  for (const b of fishBatches) {
    const biomassKg = Number(b.estimated_biomass_kg || 0);
    const totalBatchCost =
      Number(b.fingerling_total_cost) +
      Number(b.accumulated_feed_cost) +
      Number(b.accumulated_other_expenses);
    const remainingBatchValuation = round2(Math.max(0, totalBatchCost - Number(b.total_harvested_cost)));

    liveFishBiomassValuation = round2(liveFishBiomassValuation + remainingBatchValuation);

    pondBiomassValuations.push({
      batch_id: Number(b.id),
      batch_no: b.batch_no,
      pond_name: b.fish_ponds.pond_name,
      species_name: b.fish_species.species_name,
      live_fish_count: b.current_fish_count,
      estimated_biomass_kg: biomassKg,
      standing_batch_valuation: remainingBatchValuation,
    });
  }

  const totalInventoryAssetValuation = round2(
    feedValuation + eggValuation + fishStockValuation + generalValuation + liveFishBiomassValuation
  );

  return {
    statement: "BALANCE_SHEET_INVENTORY_ASSET_VALUATION",
    total_inventory_valuation: totalInventoryAssetValuation,
    business_units_summary: {
      feed_inventory_valuation: feedValuation,
      egg_inventory_valuation: eggValuation,
      harvested_fish_stock_valuation: fishStockValuation,
      live_fish_pond_biomass_valuation: liveFishBiomassValuation,
      general_retail_valuation: generalValuation,
    },
    products: productValuations,
    live_fish_ponds: pondBiomassValuations,
  };
}

/**
 * 7. Payment Voucher Engine (Supplier Due Payment or Expense Voucher)
 * CRITICAL ACCOUNTING RULE:
 * Supplier payment settles the existing purchase payable; it DOES NOT duplicate purchase expense.
 */
export async function recordPaymentVoucher(params: RecordPaymentVoucherParams) {
  const rawAmt = Number(params.amount);
  if (!Number.isFinite(rawAmt) || rawAmt <= 0) {
    throw new Error("ভাউচারের টাকার পরিমাণ অবশ্যই ০-এর বেশি হতে হবে");
  }
  const amt = round2(rawAmt);
  if (amt <= 0) {
    throw new Error("ভাউচারের টাকার পরিমাণ অবশ্যই ০-এর বেশি হতে হবে");
  }
  const vDate = toDhakaDateColumn(params.date);
  const vDateStr = toDhakaDateString(vDate);
  const vNo = params.referenceNo ? String(params.referenceNo).trim() : `PV-${Date.now()}`;

  return prisma.$transaction(async (tx) => {
    // 1. Get Financial Account
    const account = await getAccountByPaymentMethod(params.paymentMethod, tx);
    if (!account) throw new Error("পরিশোধের আর্থিক অ্যাকাউন্ট পাওয়া যায়নি");

    let createdExpenseId: bigint | null = null;

    // 2. If Expense Voucher, insert a canonical expenses record so /expenses, P&L & reports reflect it
    if (params.voucherType === "EXPENSE") {
      let resolvedExpenseTypeId: bigint | null = null;
      if (params.expenseTypeId) {
        const requestedType = await tx.expense_types.findUnique({
          where: { id: BigInt(params.expenseTypeId) },
          select: { id: true },
        });
        if (!requestedType) {
          throw new Error("নির্বাচিত খরচের ধরনটি পাওয়া যায়নি");
        }
        resolvedExpenseTypeId = requestedType.id;
      } else {
        let fallbackType = await tx.expense_types.findFirst({
          where: {
            OR: [
              { type_name: { contains: "অন্যান্য" } },
              { type_name: { contains: "সাধারণ" } },
              { type_name: { contains: "General" } },
              { type_name: { contains: "Other" } },
            ],
          },
          orderBy: { id: "asc" },
          select: { id: true },
        });
        if (!fallbackType) {
          fallbackType = await tx.expense_types.findFirst({
            orderBy: { id: "asc" },
            select: { id: true },
          });
        }
        if (!fallbackType) {
          fallbackType = await tx.expense_types.create({
            data: {
              type_name: "সাধারণ ও অন্যান্য খরচ",
              status: "active",
              user_id: BigInt(params.userId),
            },
            select: { id: true },
          });
        }
        resolvedExpenseTypeId = fallbackType.id;
      }

      const expNote = params.note?.trim()
        ? `[PV:${vNo}] ${params.note.trim()}`
        : `[PV:${vNo}] Payment Voucher Expense`;

      const expenseRow = await tx.expenses.create({
        data: {
          expense_type_id: resolvedExpenseTypeId,
          expense_amount: amt,
          expense_details: expNote,
          date: vDateStr,
          user_id: BigInt(params.userId),
        },
      });
      createdExpenseId = expenseRow.id;
    }

    // 3. Outflow from liquid financial account (allowOverdraft consistent with operational expenses/payments)
    const finRes = await recordFinancialTransaction(
      {
        accountId: account.id,
        businessUnitId: params.businessUnitId,
        transactionType: "OUTFLOW",
        amount: amt,
        referenceType: params.voucherType === "SUPPLIER_PAYMENT" ? "PURCHASE_PAYMENT" : "EXPENSE",
        referenceId: createdExpenseId,
        referenceNo: vNo,
        date: vDate,
        note: `Payment Voucher ${vNo}: ${params.note || ""}`,
        userId: params.userId,
        allowOverdraft: true,
      },
      tx
    );

    // 4. If Supplier Payment, lock & settle supplier ledger + FIFO open purchases + legacy collection row
    if (params.voucherType === "SUPPLIER_PAYMENT" && params.supplierId) {
      const suppId = BigInt(params.supplierId);
      const partyRes = await recordPartyTransaction(
        {
          partyType: "SUPPLIER",
          supplierId: suppId,
          businessUnitId: params.businessUnitId,
          transactionType: "PAYMENT",
          referenceType: "PURCHASE_PAYMENT",
          referenceNo: vNo,
          debit: amt,
          credit: 0,
          date: vDate,
          note: `Payment Voucher ${vNo} via ${params.paymentMethod}`,
          userId: params.userId,
        },
        tx
      );

      await tx.supplier_due_collections.create({
        data: {
          supplier_id: suppId,
          paid_amount: amt.toFixed(2),
          discount_amount: "0.00",
          purchase_payable_amount: partyRes.previousBalance.toFixed(2),
          due_amount: partyRes.newBalance.toFixed(2),
          payment_method: params.paymentMethod,
          transaction_id: vNo,
          payment_status: partyRes.newBalance <= 0 ? "Paid" : "Partial",
          due_collection_date: vDate,
          user_id: BigInt(params.userId),
        },
      });

      await allocatePaymentToSupplierPurchases(tx, {
        supplierId: suppId,
        paidAmount: amt,
        discountAmount: 0,
        newSupplierPayable: partyRes.newBalance,
        paymentMethod: params.paymentMethod,
        transactionId: vNo,
        collectionDate: vDate,
        userId: BigInt(params.userId),
      });
    }

    // 5. Audit Log
    await logAudit(
      {
        userId: params.userId,
        action: "CREATE",
        entityType: "PAYMENT_VOUCHER",
        entityId: vNo,
        newValues: {
          voucherType: params.voucherType,
          amount: amt,
          paymentMethod: params.paymentMethod,
          accountId: Number(account.id),
          expenseId: createdExpenseId ? Number(createdExpenseId) : null,
        },
      },
      tx
    );

    return {
      success: true,
      voucherNo: vNo,
      amount: amt,
      expenseId: createdExpenseId ? Number(createdExpenseId) : null,
      newAccountBalance: finRes.newBalance,
    };
  });
}

/**
 * 8. Receipt Voucher Engine (Customer Due Collection Voucher)
 * CRITICAL ACCOUNTING RULE:
 * Customer due collection settles the existing receivable; it DOES NOT duplicate sales revenue.
 */
export async function recordReceiptVoucher(params: RecordReceiptVoucherParams) {
  const custId = BigInt(params.customerId);
  const rawAmt = Number(params.amount);
  if (!Number.isFinite(rawAmt) || rawAmt <= 0) {
    throw new Error("ভাউচারের টাকার পরিমাণ অবশ্যই ০-এর বেশি হতে হবে");
  }
  const amt = round2(rawAmt);
  if (amt <= 0) {
    throw new Error("ভাউচারের টাকার পরিমাণ অবশ্যই ০-এর বেশি হতে হবে");
  }
  const vDate = toDhakaDateColumn(params.date);
  const vNo = params.referenceNo ? String(params.referenceNo).trim() : `RV-${Date.now()}`;

  return prisma.$transaction(async (tx) => {
    // 1. Get Financial Account
    const account = await getAccountByPaymentMethod(params.paymentMethod, tx);
    if (!account) throw new Error("জমার আর্থিক অ্যাকাউন্ট পাওয়া যায়নি");

    // 2. Inflow into liquid financial account
    const finRes = await recordFinancialTransaction(
      {
        accountId: account.id,
        businessUnitId: params.businessUnitId,
        transactionType: "INFLOW",
        amount: amt,
        referenceType: "DUE_COLLECTION",
        referenceNo: vNo,
        date: vDate,
        note: `Receipt Voucher ${vNo}: ${params.note || ""}`,
        userId: params.userId,
      },
      tx
    );

    // 3. Settle Customer Ledger (credit customer to reduce receivable, FOR UPDATE locked)
    const partyRes = await recordPartyTransaction(
      {
        partyType: "CUSTOMER",
        customerId: custId,
        businessUnitId: params.businessUnitId,
        transactionType: "PAYMENT",
        referenceType: "DUE_COLLECTION",
        referenceNo: vNo,
        debit: 0,
        credit: amt,
        date: vDate,
        note: `Receipt Voucher ${vNo} via ${params.paymentMethod}`,
        userId: params.userId,
      },
      tx
    );

    // Record in customer_payment_details with complete non-null snapshots
    await tx.customer_payment_details.create({
      data: {
        customer_id: custId,
        paid_amount: amt.toFixed(2),
        discount_amount: "0.00",
        previous_due_amount: partyRes.previousBalance.toFixed(2),
        due_amount: partyRes.newBalance.toFixed(2),
        due_collection_date: vDate,
        payment_method: params.paymentMethod,
        transaction_id: vNo,
        payment_status: partyRes.newBalance <= 0 ? "Paid" : "Partial",
        user_id: BigInt(params.userId),
      },
    });

    // Allocate FIFO across customer's open orders
    await allocatePaymentToCustomerOrders(tx, {
      customerId: custId,
      paidAmount: amt,
      discountAmount: 0,
      newCustomerDue: partyRes.newBalance,
      paymentMethod: params.paymentMethod,
      transactionId: vNo,
      collectionDate: vDate,
      userId: BigInt(params.userId),
    });

    // 4. Audit Log
    await logAudit(
      {
        userId: params.userId,
        action: "CREATE",
        entityType: "RECEIPT_VOUCHER",
        entityId: vNo,
        newValues: {
          customerId: Number(custId),
          amount: amt,
          paymentMethod: params.paymentMethod,
          accountId: Number(account.id),
        },
      },
      tx
    );

    return {
      success: true,
      voucherNo: vNo,
      amount: amt,
      newAccountBalance: finRes.newBalance,
    };
  });
}
