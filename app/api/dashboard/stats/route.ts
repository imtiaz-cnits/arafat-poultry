import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import {
  round2,
  getDhakaTodayString,
  toDhakaDateString,
  shiftDhakaDateString,
  buildDhakaDateRange,
  computeSafeOrderLineCogs,
  getCashbookPeriodData,
} from "@/lib/financial-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "dashboard" });
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const { searchParams } = new URL(req.url);
    const period = searchParams.get("period") || "today";
    const fromDateParam = searchParams.get("from_date");
    const toDateParam = searchParams.get("to_date");

    const todayStr = getDhakaTodayString();
    let startDateStr: string | null = null;
    let endDateStr: string | null = null;

    if (period === "today") {
      startDateStr = todayStr;
      endDateStr = todayStr;
    } else if (period === "yesterday") {
      const yStr = shiftDhakaDateString(todayStr, -1);
      startDateStr = yStr;
      endDateStr = yStr;
    } else if (period === "week") {
      startDateStr = shiftDhakaDateString(todayStr, -7);
      endDateStr = todayStr;
    } else if (period === "month") {
      startDateStr = shiftDhakaDateString(todayStr, -30);
      endDateStr = todayStr;
    } else if (period === "custom" || fromDateParam || toDateParam) {
      if (fromDateParam && !toDateParam) {
        startDateStr = toDhakaDateString(fromDateParam);
        endDateStr = startDateStr;
      } else if (!fromDateParam && toDateParam) {
        endDateStr = toDhakaDateString(toDateParam);
        startDateStr = endDateStr;
      } else if (fromDateParam && toDateParam) {
        startDateStr = toDhakaDateString(fromDateParam);
        endDateStr = toDhakaDateString(toDateParam);
      }
    } // "all": startDateStr and endDateStr remain null

    const range =
      startDateStr && endDateStr ? buildDhakaDateRange(startDateStr, endDateStr) : null;

    const trendDays = 15;
    const trendStartStr = shiftDhakaDateString(todayStr, -(trendDays - 1));
    const trendRange = buildDhakaDateRange(trendStartStr, todayStr);
    const thirtyDaysRange = buildDhakaDateRange(shiftDhakaDateString(todayStr, -30), todayStr);

    const [
      totalProducts,
      totalCustomers,
      totalSuppliers,
      totalOrders,
      recentOrders,
      periodOrders,
      allExpenses,
      periodPurchases,
      periodDueCollections,
      allReturns,
      customersBaseDues,
      suppliersBaseDues,
      trendOrders,
      periodCashbook,
      thirtyDaysCashbook,
    ] = await Promise.all([
      prisma.products.count({ where: { status: "active" } }),
      prisma.customers.count(),
      prisma.suppliers.count(),
      prisma.orders.count(),
      prisma.orders.findMany({
        take: 10,
        orderBy: { id: "desc" },
        include: {
          customers: true,
        },
      }),
      prisma.orders.findMany({
        where: range
          ? {
              OR: [
                { invoice_date: { gte: range.dateColStart, lte: range.dateColEnd } },
                { invoice_date: null, created_at: { gte: range.tsStart, lte: range.tsEnd } },
              ],
            }
          : undefined,
        include: {
          order_details: {
            include: {
              products: {
                select: { id: true, cost_price: true, surface_finish: true },
              },
            },
          },
        },
      }),
      prisma.expenses.findMany({
        select: { id: true, expense_amount: true, expense_details: true, date: true, created_at: true },
      }),
      prisma.purchases.findMany({
        where: range
          ? {
              OR: [
                { date: { gte: range.dateColStart, lte: range.dateColEnd } },
                { date: null, created_at: { gte: range.tsStart, lte: range.tsEnd } },
              ],
            }
          : undefined,
        select: { due_amount: true },
      }),
      prisma.customer_payment_details.findMany({
        where: range
          ? {
              OR: [
                { due_collection_date: { gte: range.dateColStart, lte: range.dateColEnd } },
                { due_collection_date: null, created_at: { gte: range.tsStart, lte: range.tsEnd } },
              ],
            }
          : undefined,
        select: { paid_amount: true, discount_amount: true },
      }),
      prisma.product_returns.findMany({
        select: { amount: true, date: true, created_at: true },
      }),
      prisma.customers.findMany({
        select: { previous_due_amount: true },
      }),
      prisma.suppliers.findMany({
        select: { purchase_payable_amount: true },
      }),
      prisma.orders.findMany({
        where: {
          OR: [
            { invoice_date: { gte: trendRange.dateColStart, lte: trendRange.dateColEnd } },
            { invoice_date: null, created_at: { gte: trendRange.tsStart, lte: trendRange.tsEnd } },
          ],
        },
        include: {
          order_details: {
            include: {
              products: {
                select: { id: true, cost_price: true, surface_finish: true },
              },
            },
          },
        },
      }),
      getCashbookPeriodData(
        range ? range.startDateStr : "2000-01-01",
        range ? range.endDateStr : "2037-12-31"
      ),
      getCashbookPeriodData(thirtyDaysRange.startDateStr, todayStr),
    ]);

    // Filter expenses & returns by Dhaka business date string safely
    const isInRangeStr = (dStr: string, r: { startDateStr: string; endDateStr: string } | null) =>
      !r || (dStr >= r.startDateStr && dStr <= r.endDateStr);

    const periodExpenses = allExpenses.filter((e) => {
      const bizDate = e.date ? toDhakaDateString(e.date) : toDhakaDateString(e.created_at);
      return isInRangeStr(bizDate, range);
    });

    const periodReturns = allReturns.filter((r) => {
      const bizDate = r.date ? toDhakaDateString(r.date) : toDhakaDateString(r.created_at);
      return isInRangeStr(bizDate, range);
    });

    // Batch-fetch SALE_OUTWARD stock movements & fish harvests for unit-normalized COGS
    const allOrderIdsForCogs = Array.from(
      new Set([...periodOrders.map((o) => o.id), ...trendOrders.map((o) => o.id)])
    );
    const allOrderNosForCogs = Array.from(
      new Set(
        [...periodOrders, ...trendOrders]
          .map((o) => o.order_no)
          .filter((n): n is string => Boolean(n))
      )
    );

    const [saleMovements, fishHarvests] =
      allOrderIdsForCogs.length > 0
        ? await Promise.all([
            prisma.stock_movements.findMany({
              where: {
                movement_type: "SALE_OUTWARD",
                reference_type: "ORDER",
                OR: [
                  { reference_id: { in: allOrderIdsForCogs } },
                  ...(allOrderNosForCogs.length > 0
                    ? [{ reference_no: { in: allOrderNosForCogs } }]
                    : []),
                ],
              },
              orderBy: { id: "asc" },
              select: { product_id: true, quantity: true, reference_id: true, reference_no: true },
            }),
            allOrderNosForCogs.length > 0
              ? prisma.fish_harvests.findMany({
                  where: { harvest_no: { in: allOrderNosForCogs } },
                  select: { harvest_no: true, product_id: true, cost_allocated: true, note: true },
                })
              : Promise.resolve([]),
          ])
        : [[], []];

    // Map first (non-duplicate) SALE_OUTWARD quantity by order+product
    const moveQtyByOrderProd = new Map<string, number>();
    const orderNoToId = new Map<string, bigint>();
    for (const o of [...periodOrders, ...trendOrders]) {
      if (o.order_no) orderNoToId.set(o.order_no, o.id);
    }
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

    const computeOrderCogs = (ord: (typeof periodOrders)[number]) => {
      let cogs = 0;
      for (const d of ord.order_details) {
        const moveQty = moveQtyByOrderProd.get(`${ord.id}:${d.product_id}`) ?? null;
        const harvestCost = ord.order_no
          ? harvestCostByOrderNoProd.get(`${ord.order_no}:${d.product_id}`) ?? null
          : null;
        cogs = round2(
          cogs +
            computeSafeOrderLineCogs({
              orderQty: parseFloat(String(d.quantity || "0")) || 0,
              normalizedBaseQty: moveQty,
              detailCostPrice: parseFloat(String(d.price || "0")) || 0,
              detailSellingPrice: parseFloat(String(d.selling_price || "0")) || 0,
              productCostPrice: parseFloat(String(d.products?.cost_price || "0")) || 0,
              surfaceFinish: d.products?.surface_finish,
              harvestAllocatedCost: harvestCost,
            })
        );
      }
      return cogs;
    };

    // Financial Computations for Selected Period
    let income = 0;
    let orderDiscountAmount = 0;
    let orderDueAmount = 0;
    let totalCogs = 0;

    for (const o of periodOrders) {
      income = round2(income + Number(o.sub_total || 0));
      orderDiscountAmount = round2(orderDiscountAmount + Number(o.discount_amount || 0));
      orderDueAmount = round2(orderDueAmount + Number(o.due_amount || 0));
      totalCogs = round2(totalCogs + computeOrderCogs(o));
    }

    const dueCollectionsDiscount = round2(
      periodDueCollections.reduce((sum, c) => sum + Number(c.discount_amount || 0), 0)
    );

    // Cash collection uses deduplicated POS initial payments + customer due collections
    // (never double-counting orders.paid_amount + customer_payment_details.paid_amount).
    const cashCollection = round2(
      periodCashbook.salesCollection + periodCashbook.dueCollection
    );
    const discountAmount = round2(Math.max(orderDiscountAmount, dueCollectionsDiscount));

    const expense = round2(
      periodExpenses.reduce((sum, e) => sum + Number(e.expense_amount || 0), 0)
    );
    const operatingExpenseForProfit = round2(
      periodExpenses
        .filter((e) => !/\[BATCH:\d+\]/i.test(String(e.expense_details || "")))
        .reduce((sum, e) => sum + Number(e.expense_amount || 0), 0)
    );
    const returnAmount = round2(
      periodReturns.reduce((sum, r) => sum + Number(r.amount || 0), 0)
    );

    // Net Profit = (Sales Revenue - Returns - Discounts) - COGS - Non-capitalized Operating Expenses
    const netRevenue = round2(income - returnAmount - discountAmount);
    const profit = round2(netRevenue - totalCogs - operatingExpenseForProfit);

    // Receivable Due & Payable Due (Filtered Period vs Single Source of Truth All-Time Party Balances)
    let receivableDue = 0;
    let payableDue = 0;

    if (range) {
      receivableDue = round2(orderDueAmount);
      payableDue = round2(
        periodPurchases.reduce((s, p) => s + (parseFloat(String(p.due_amount || "0")) || 0), 0)
      );
    } else {
      receivableDue = round2(
        customersBaseDues.reduce(
          (s, c) => s + Math.max(0, parseFloat(String(c.previous_due_amount || "0")) || 0),
          0
        )
      );
      payableDue = round2(
        suppliersBaseDues.reduce(
          (s, sup) => s + Math.max(0, parseFloat(String(sup.purchase_payable_amount || "0")) || 0),
          0
        )
      );
    }

    const serializedRecentOrders = recentOrders.map((o) => ({
      id: Number(o.id),
      order_no: o.order_no,
      customer_name: o.customers?.customer_name || "Walking Customer",
      sub_total: round2(Number(o.sub_total || 0)),
      paid_amount: round2(Number(o.paid_amount || 0)),
      due_amount: round2(Number(o.due_amount || 0)),
      created_at: o.created_at,
    }));

    // 1. Calculate Last 15 Days Trend for Sales & Net Profit (Asia/Dhaka business dates, COGS included, unclamped)
    const trendMap: { [dateStr: string]: { date: string; label: string; sales: number; profit: number } } = {};
    const monthNamesShort = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    for (let i = 0; i < trendDays; i++) {
      const dateStr = shiftDhakaDateString(trendStartStr, i);
      const [, mm, dd] = dateStr.split("-");
      const label = `${Number(dd)} ${monthNamesShort[Number(mm) - 1]}`;
      trendMap[dateStr] = {
        date: dateStr,
        label,
        sales: 0,
        profit: 0,
      };
    }

    for (const o of trendOrders) {
      const dateStr = o.invoice_date
        ? toDhakaDateString(o.invoice_date)
        : toDhakaDateString(o.created_at);
      if (trendMap[dateStr]) {
        const subTotal = Number(o.sub_total || 0);
        const discount = Number(o.discount_amount || 0);
        const orderCogs = computeOrderCogs(o);
        trendMap[dateStr].sales = round2(trendMap[dateStr].sales + subTotal);
        trendMap[dateStr].profit = round2(trendMap[dateStr].profit + (subTotal - discount - orderCogs));
      }
    }

    for (const e of allExpenses) {
      if (/\[BATCH:\d+\]/i.test(String(e.expense_details || ""))) continue;
      const dateStr = e.date ? toDhakaDateString(e.date) : toDhakaDateString(e.created_at);
      if (trendMap[dateStr]) {
        trendMap[dateStr].profit = round2(
          trendMap[dateStr].profit - Number(e.expense_amount || 0)
        );
      }
    }

    for (const r of allReturns) {
      const dateStr = r.date ? toDhakaDateString(r.date) : toDhakaDateString(r.created_at);
      if (trendMap[dateStr]) {
        trendMap[dateStr].profit = round2(trendMap[dateStr].profit - Number(r.amount || 0));
      }
    }

    const trend = Object.values(trendMap);

    // 2. Financial Distribution (Monthly Collection, Customer Dues, Monthly Expenses)
    const monthlyCollection = round2(
      thirtyDaysCashbook.salesCollection + thirtyDaysCashbook.dueCollection
    );
    const monthlyExpenses = round2(
      allExpenses
        .filter((e) => {
          const d = e.date ? toDhakaDateString(e.date) : toDhakaDateString(e.created_at);
          return d >= thirtyDaysRange.startDateStr && d <= thirtyDaysRange.endDateStr;
        })
        .reduce((sum, e) => sum + Number(e.expense_amount || 0), 0)
    );
    const customerDues = receivableDue;
    const totalVolume = round2(monthlyCollection + customerDues + monthlyExpenses);

    const distribution = {
      monthlyCollection,
      customerDues,
      monthlyExpenses,
      totalVolume,
    };

    return NextResponse.json({
      status: "success",
      data: {
        summary: {
          income,
          cashCollection,
          expense,
          cogs: totalCogs,
          profit,
          receivableDue,
          payableDue,
          returnAmount,
          discountAmount,
          totalProducts,
          totalCustomers,
          totalSuppliers,
          totalOrders,
        },
        period,
        recentOrders: serializedRecentOrders,
        trend,
        distribution,
      },
    });
  } catch (error: unknown) {
    console.error("Dashboard Stats Error:", error);
    return NextResponse.json(
      {
        status: "fail",
        message: error instanceof Error ? error.message : "Failed to calculate stats",
      },
      { status: 500 }
    );
  }
}
