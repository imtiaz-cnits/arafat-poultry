import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import {
  buildDhakaDateRange,
  computeSafeOrderLineCogs,
  round2,
  toDhakaDateString,
} from "@/lib/financial-service";

export const dynamic = "force-dynamic";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "reports_sales" });
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const { searchParams } = new URL(req.url);
    const rawStart = searchParams.get("start_date");
    const rawEnd = searchParams.get("end_date");
    const customerId = searchParams.get("customer_id");
    const search = searchParams.get("search")?.trim().toLowerCase();

    const startDate = rawStart && DATE_RE.test(rawStart) ? rawStart : null;
    const endDate = rawEnd && DATE_RE.test(rawEnd) ? rawEnd : null;

    const where: Prisma.ordersWhereInput = {};

    if (startDate && endDate) {
      const range = buildDhakaDateRange(startDate, endDate);
      where.OR = [
        { invoice_date: { gte: range.dateColStart, lte: range.dateColEnd } },
        { invoice_date: null, created_at: { gte: range.tsStart, lte: range.tsEnd } },
      ];
    } else if (startDate) {
      const range = buildDhakaDateRange(startDate, startDate);
      where.OR = [
        { invoice_date: { gte: range.dateColStart } },
        { invoice_date: null, created_at: { gte: range.tsStart } },
      ];
    } else if (endDate) {
      const range = buildDhakaDateRange(endDate, endDate);
      where.OR = [
        { invoice_date: { lte: range.dateColEnd } },
        { invoice_date: null, created_at: { lte: range.tsEnd } },
      ];
    }

    if (customerId && customerId !== "all") {
      if (!/^\d+$/.test(customerId.trim())) {
        return NextResponse.json(
          { status: "fail", message: "Invalid customer ID" },
          { status: 400 }
        );
      }
      where.customer_id = BigInt(customerId.trim());
    }

    const orders = await prisma.orders.findMany({
      where,
      orderBy: { id: "desc" },
      include: {
        customers: {
          select: {
            id: true,
            customer_name: true,
            mobile: true,
          },
        },
        order_details: {
          include: {
            products: {
              select: {
                id: true,
                product_name: true,
                cost_price: true,
                sell_price: true,
                surface_finish: true,
              },
            },
          },
        },
        product_returns: {
          select: {
            id: true,
            amount: true,
          },
        },
      },
    });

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

    let totalSalesAmount = 0;
    let totalCostAmount = 0;
    let totalGrossProfit = 0;
    let totalPaidAmount = 0;
    let totalDueAmount = 0;
    let totalDiscountAmount = 0;
    let totalReturnAmount = 0;

    let formatted = orders.map((o) => {
      const rawReturnSum = o.product_returns.reduce(
        (sum, r) => sum + (parseFloat(String(r.amount || 0)) || 0),
        0
      );
      const returnAmount = round2(
        Math.max(rawReturnSum, Number(o.return_adjustment_amount || 0))
      );

      let costSum = 0;
      let salesDetailsSum = 0;

      for (const d of o.order_details) {
        const qty = parseFloat(String(d.quantity || 0)) || 0;
        const sellingPrice = parseFloat(String(d.selling_price || 0)) || 0;
        const moveQty = moveQtyByOrderProd.get(`${o.id}:${d.product_id}`) ?? null;
        const harvestCost = o.order_no
          ? harvestCostByOrderNoProd.get(`${o.order_no}:${d.product_id}`) ?? null
          : null;

        costSum = round2(
          costSum +
            computeSafeOrderLineCogs({
              orderQty: qty,
              normalizedBaseQty: moveQty,
              detailCostPrice: parseFloat(String(d.price || 0)) || 0,
              detailSellingPrice: sellingPrice,
              productCostPrice: parseFloat(String(d.products?.cost_price || 0)) || 0,
              surfaceFinish: d.products?.surface_finish,
              harvestAllocatedCost: harvestCost,
            })
        );
        salesDetailsSum = round2(salesDetailsSum + sellingPrice * qty);
      }

      const subTotal = round2(parseFloat(String(o.sub_total ?? salesDetailsSum)) || 0);
      const discount = round2(parseFloat(String(o.discount_amount || 0)) || 0);
      const delivery = round2(parseFloat(String(o.delivery_charge || 0)) || 0);
      const netInvoiceAmount = round2(subTotal - discount + delivery);
      const paid = round2(parseFloat(String(o.paid_amount || 0)) || 0);
      const due = round2(parseFloat(String(o.due_amount || 0)) || 0);
      const profit = round2(netInvoiceAmount - costSum - returnAmount);

      totalSalesAmount = round2(totalSalesAmount + netInvoiceAmount);
      totalCostAmount = round2(totalCostAmount + costSum);
      totalGrossProfit = round2(totalGrossProfit + profit);
      totalPaidAmount = round2(totalPaidAmount + paid);
      totalDueAmount = round2(totalDueAmount + due);
      totalDiscountAmount = round2(totalDiscountAmount + discount);
      totalReturnAmount = round2(totalReturnAmount + returnAmount);

      const dateStr = o.invoice_date
        ? toDhakaDateString(o.invoice_date)
        : toDhakaDateString(o.created_at);

      return {
        id: Number(o.id),
        order_no: o.order_no || `#ORD-${o.id}`,
        customer_id: o.customer_id ? Number(o.customer_id) : null,
        customer_name: o.customers?.customer_name || "Walk-in Customer",
        customer_mobile: o.customers?.mobile || "",
        items_count: o.order_details.length,
        sub_total: subTotal,
        discount_amount: discount,
        delivery_charge: delivery,
        net_amount: netInvoiceAmount,
        cost_amount: costSum,
        profit_amount: profit,
        paid_amount: paid,
        due_amount: due,
        return_amount: returnAmount,
        date: dateStr,
        created_at: o.created_at,
      };
    });

    if (search) {
      formatted = formatted.filter(
        (o) =>
          o.order_no.toLowerCase().includes(search) ||
          o.customer_name.toLowerCase().includes(search) ||
          o.customer_mobile.includes(search)
      );

      // Recompute filtered summary accurately when search filter narrows rows
      totalSalesAmount = round2(formatted.reduce((s, r) => s + r.net_amount, 0));
      totalCostAmount = round2(formatted.reduce((s, r) => s + r.cost_amount, 0));
      totalGrossProfit = round2(formatted.reduce((s, r) => s + r.profit_amount, 0));
      totalPaidAmount = round2(formatted.reduce((s, r) => s + r.paid_amount, 0));
      totalDueAmount = round2(formatted.reduce((s, r) => s + r.due_amount, 0));
      totalDiscountAmount = round2(formatted.reduce((s, r) => s + r.discount_amount, 0));
      totalReturnAmount = round2(formatted.reduce((s, r) => s + r.return_amount, 0));
    }

    return NextResponse.json({
      status: "success",
      summary: {
        total_orders: formatted.length,
        total_sales_amount: totalSalesAmount,
        total_cost_amount: totalCostAmount,
        total_gross_profit: totalGrossProfit,
        total_paid_amount: totalPaidAmount,
        total_due_amount: totalDueAmount,
        total_discount_amount: totalDiscountAmount,
        total_return_amount: totalReturnAmount,
      },
      data: formatted,
    });
  } catch (error: unknown) {
    console.error("Sales Report API Error:", error);
    return NextResponse.json(
      {
        status: "fail",
        message: error instanceof Error ? error.message : "Failed to generate sales report",
      },
      { status: 500 }
    );
  }
}
