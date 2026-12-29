import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { round2 } from "@/lib/financial-service";
import { getErrorMessage } from "@/lib/error-utils";

export const dynamic = "force-dynamic";

function round3(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

function extractExplicitNumericId(cleanQuery: string, prefixes: string[]): bigint | null {
  if (/^\d+$/.test(cleanQuery)) {
    const id = BigInt(cleanQuery);
    return id > BigInt(0) ? id : null;
  }
  for (const prefix of prefixes) {
    const match = new RegExp(`^${prefix}0*(\\d+)$`, "i").exec(cleanQuery);
    if (match) {
      const id = BigInt(match[1]);
      return id > BigInt(0) ? id : null;
    }
  }
  return null;
}

// GET /api/returns/search?type=sales|purchase&query=...
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") || "sales";

    const authResult = await requireAuth(req, {
      requiredPermission: type === "purchase" ? "purchases" : "memo",
    });
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }
    const rawQuery = (searchParams.get("query") || searchParams.get("order_no") || searchParams.get("purchase_no") || "").trim();

    if (!rawQuery) {
      return NextResponse.json(
        { status: "fail", message: type === "purchase" ? "Purchase memo number is required" : "Invoice number is required" },
        { status: 400 }
      );
    }

    const cleanQuery = rawQuery.replace(/^#/, "").trim();

    if (type === "purchase") {
      // Search Purchase by ID (only explicit numeric or #PurIDxxxx), reference no, or supplier name
      let purchase: Prisma.purchasesGetPayload<{
        include: {
          suppliers: true;
          purchase_order_details: {
            include: {
              products: true;
            };
          };
        };
      }> | null = null;

      const numId = extractExplicitNumericId(cleanQuery, ["PurID", "PUR-"]);
      if (numId) {
        purchase = await prisma.purchases.findFirst({
          where: {
            OR: [
              { id: numId },
              { purchase_id: { contains: cleanQuery } },
              { referance_no: { contains: cleanQuery } },
            ],
          },
          include: {
            suppliers: true,
            purchase_order_details: {
              include: {
                products: true,
              },
            },
          },
        });
      }

      if (!purchase) {
        purchase = await prisma.purchases.findFirst({
          where: {
            OR: [
              { purchase_id: { contains: cleanQuery } },
              { referance_no: { contains: cleanQuery } },
              {
                suppliers: {
                  OR: [
                    { name: { contains: cleanQuery } },
                    { company: { contains: cleanQuery } },
                  ],
                },
              },
            ],
          },
          orderBy: { id: "desc" },
          include: {
            suppliers: true,
            purchase_order_details: {
              include: {
                products: true,
              },
            },
          },
        });
      }

      if (!purchase) {
        return NextResponse.json(
          { status: "fail", message: `No purchase record found matching '${rawQuery}'` },
          { status: 404 }
        );
      }

      // Fetch existing purchase returns for this purchase (reading fractional quantities from stock_movements if present)
      const existingReturns = await prisma.purchase_returns.findMany({
        where: { purchase_id: purchase.id },
      });
      const existingReturnIds = existingReturns.map((r) => r.id);
      const returnMovements =
        existingReturnIds.length > 0
          ? await prisma.stock_movements.findMany({
              where: {
                reference_type: "PURCHASE_RETURN",
                reference_id: { in: existingReturnIds },
              },
              select: { reference_id: true, quantity: true },
            })
          : [];
      const exactQtyByReturnId = new Map<string, number>();
      for (const mv of returnMovements) {
        if (mv.reference_id) {
          exactQtyByReturnId.set(mv.reference_id.toString(), round3(Number(mv.quantity || 0)));
        }
      }

      const returnedQtyByProduct = new Map<string, number>();
      for (const ret of existingReturns) {
        const pKey = ret.product_id.toString();
        const qtyReturned =
          exactQtyByReturnId.get(ret.id.toString()) ?? round3(parseFloat(String(ret.quantity || 0)) || 0);
        returnedQtyByProduct.set(pKey, round3((returnedQtyByProduct.get(pKey) || 0) + qtyReturned));
      }

      const items = purchase.purchase_order_details.map((detail) => {
        const prod = detail.products;
        const pIdStr = detail.product_id.toString();
        const purchasedQty = round3(parseFloat(String(detail.quantity || 0)) || 0);
        const alreadyReturnedQty = round3(returnedQtyByProduct.get(pIdStr) || 0);
        const remainingQty = round3(Math.max(0, purchasedQty - alreadyReturnedQty));

        let code = "N/A";
        if (prod?.product_code) {
          try {
            const parsed = Array.isArray(prod.product_code)
              ? prod.product_code
              : JSON.parse(String(prod.product_code));
            code = parsed[0] || "N/A";
          } catch {
            code = String(prod.product_code);
          }
        }

        const costPrice = round2(parseFloat(String(detail.cost_price || 0)) || 0);

        return {
          detail_id: Number(detail.id),
          product_id: Number(detail.product_id),
          product_name: prod?.product_name || "Product",
          product_code: code,
          tile_size: prod?.tile_size || null,
          pcs_per_box: prod?.pcs_per_box ? parseInt(prod.pcs_per_box, 10) : null,
          grade: prod?.grade || null,
          purchased_quantity: purchasedQty,
          already_returned_quantity: alreadyReturnedQty,
          returnable_quantity: remainingQty,
          unit_price: costPrice,
          subtotal: round2(parseFloat(String(detail.subtotal ?? purchasedQty * costPrice)) || 0),
        };
      });

      return NextResponse.json({
        status: "success",
        data: {
          id: Number(purchase.id),
          purchase_no: purchase.purchase_id ? `#${purchase.purchase_id}` : `#PurID${String(purchase.id).padStart(5, "0")}`,
          supplier_id: Number(purchase.supplier_id),
          supplier_name: purchase.suppliers?.name || purchase.suppliers?.company || "Supplier",
          supplier_mobile: purchase.suppliers?.mobile || "N/A",
          purchase_date: purchase.date ? new Date(purchase.date).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "N/A",
          grand_subtotal: parseFloat(String(purchase.grand_subtotal || 0)),
          paid_amount: parseFloat(String(purchase.paid_amount || 0)),
          due_amount: parseFloat(String(purchase.due_amount || 0)),
          items,
        },
      });
    } else {
      // Search Sales Invoice by Order No, ID, or customer name/mobile
      let order = await prisma.orders.findFirst({
        where: {
          OR: [
            { order_no: rawQuery },
            { order_no: `#${cleanQuery}` },
            { order_no: cleanQuery },
            { order_no: { contains: cleanQuery } },
          ],
        },
        include: {
          customers: true,
          order_details: {
            include: {
              products: true,
            },
          },
        },
      });

      // Try explicit numeric ID or #ORD-<id> fallback only when order_no didn't match
      if (!order) {
        const numId = extractExplicitNumericId(cleanQuery, ["ORD-"]);
        if (numId) {
          order = await prisma.orders.findUnique({
            where: { id: numId },
            include: {
              customers: true,
              order_details: {
                include: {
                  products: true,
                },
              },
            },
          });
        }
      }

      if (!order) {
        return NextResponse.json(
          { status: "fail", message: `No invoice found matching '${rawQuery}'` },
          { status: 404 }
        );
      }

      // Fetch existing product returns for this order (preserving 3-decimal fractional quantities via stock_movements)
      const existingReturns = await prisma.product_returns.findMany({
        where: { order_id: order.id },
      });
      const existingReturnIds = existingReturns.map((r) => r.id);
      const returnMovements =
        existingReturnIds.length > 0
          ? await prisma.stock_movements.findMany({
              where: {
                reference_type: "SALE_RETURN",
                reference_id: { in: existingReturnIds },
              },
              select: { reference_id: true, quantity: true },
            })
          : [];
      const exactQtyByReturnId = new Map<string, number>();
      for (const mv of returnMovements) {
        if (mv.reference_id) {
          exactQtyByReturnId.set(mv.reference_id.toString(), round3(Number(mv.quantity || 0)));
        }
      }

      const returnedQtyByProduct = new Map<string, number>();
      for (const ret of existingReturns) {
        if (ret.product_id) {
          const pKey = ret.product_id.toString();
          const qtyReturned =
            exactQtyByReturnId.get(ret.id.toString()) ?? round3(parseFloat(String(ret.quantity || 0)) || 0);
          returnedQtyByProduct.set(pKey, round3((returnedQtyByProduct.get(pKey) || 0) + qtyReturned));
        }
      }

      const items = order.order_details.map((detail) => {
        const prod = detail.products;
        const pIdStr = detail.product_id.toString();
        const purchasedQty = round3(parseFloat(String(detail.quantity || 0)) || 0);
        const alreadyReturnedQty = round3(returnedQtyByProduct.get(pIdStr) || 0);
        const remainingQty = round3(Math.max(0, purchasedQty - alreadyReturnedQty));

        let code = "N/A";
        if (prod?.product_code) {
          try {
            const parsed = Array.isArray(prod.product_code)
              ? prod.product_code
              : JSON.parse(String(prod.product_code));
            code = parsed[0] || "N/A";
          } catch {
            code = String(prod.product_code);
          }
        }

        // order_details.selling_price already stores the per-unit selling price (do NOT divide by purchasedQty)
        const unitPrice = round2(parseFloat(String(detail.selling_price || 0)) || 0);
        const lineTotalSellingPrice = round2(purchasedQty * unitPrice);

        return {
          detail_id: Number(detail.id),
          product_id: Number(detail.product_id),
          product_name: prod?.product_name || "Product",
          product_code: code,
          tile_size: prod?.tile_size || null,
          pcs_per_box: prod?.pcs_per_box ? parseInt(prod.pcs_per_box, 10) : null,
          grade: prod?.grade || null,
          surface_finish: prod?.surface_finish || null,
          purchased_quantity: purchasedQty,
          already_returned_quantity: alreadyReturnedQty,
          returnable_quantity: remainingQty,
          unit_price: unitPrice,
          total_selling_price: lineTotalSellingPrice,
        };
      });

      return NextResponse.json({
        status: "success",
        data: {
          id: Number(order.id),
          order_no: order.order_no || `#ORD-${order.id}`,
          customer_id: Number(order.customer_id || 0),
          customer_name: order.customers?.customer_name || "Customer",
          customer_mobile: order.customers?.mobile || "N/A",
          invoice_date: order.invoice_date
            ? new Date(order.invoice_date).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
            : order.created_at
            ? new Date(order.created_at).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
            : "N/A",
          sub_total: parseFloat(String(order.sub_total || 0)),
          paid_amount: parseFloat(String(order.paid_amount || 0)),
          due_amount: parseFloat(String(order.due_amount || 0)),
          discount_amount: parseFloat(String(order.discount_amount || 0)),
          items,
        },
      });
    }
  } catch (error: unknown) {
    console.error("Return Search Error:", error);
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to search record") },
      { status: 500 }
    );
  }
}
