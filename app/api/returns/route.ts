import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { recordActivity } from "@/lib/audit-service";
import { lockProductsAscending } from "@/lib/challan-service";
import { recordStockMovement } from "@/lib/stock-service";
import { recordPartyTransaction } from "@/lib/party-ledger-service";
import { round2 } from "@/lib/financial-service";
import { getErrorMessage } from "@/lib/error-utils";

export const dynamic = "force-dynamic";

function round3(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

// GET: All Returns (Sales Return or Purchase Return)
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

    const search = searchParams.get("search")?.trim().toLowerCase();

    if (type === "purchase") {
      // Purchase Returns
      const returns = await prisma.purchase_returns.findMany({
        orderBy: { id: "desc" },
        include: {
          suppliers: {
            select: {
              id: true,
              name: true,
              company: true,
              mobile: true,
            },
          },
          purchases: {
            select: {
              id: true,
              purchase_id: true,
              referance_no: true,
            },
          },
          products: {
            select: {
              id: true,
              product_name: true,
              product_code: true,
              tile_size: true,
              pcs_per_box: true,
              unit_id: true,
            },
          },
        },
      });

      const purchaseReturnIds = returns.map((r) => r.id);
      const returnMovements =
        purchaseReturnIds.length > 0
          ? await prisma.stock_movements.findMany({
              where: {
                reference_type: "PURCHASE_RETURN",
                reference_id: { in: purchaseReturnIds },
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

      let formatted = returns.map((r) => {
        let code = "N/A";
        if (r.products?.product_code) {
          try {
            const parsed = Array.isArray(r.products.product_code)
              ? r.products.product_code
              : JSON.parse(String(r.products.product_code));
            code = parsed[0] || "N/A";
          } catch {
            code = String(r.products.product_code);
          }
        }

        const pNo = r.purchases?.purchase_id
          ? (String(r.purchases.purchase_id).startsWith("#")
              ? r.purchases.purchase_id
              : `#${r.purchases.purchase_id}`)
          : `#PurID${String(r.purchase_id).padStart(5, "0")}`;

        const exactQty = exactQtyByReturnId.get(r.id.toString()) ?? round3(parseFloat(String(r.quantity || 0)) || 0);

        return {
          id: Number(r.id),
          type: "purchase",
          record_no: pNo,
          purchase_id: Number(r.purchase_id),
          supplier_id: r.supplier_id ? Number(r.supplier_id) : (r.suppliers?.id ? Number(r.suppliers.id) : null),
          party_name: r.suppliers?.name || r.suppliers?.company || "Supplier",
          party_mobile: r.suppliers?.mobile || "",
          product_id: Number(r.product_id),
          product_name: r.products?.product_name || "Product",
          product_code: code,
          tile_size: r.products?.tile_size || null,
          pcs_per_box: r.products?.pcs_per_box ? parseInt(r.products.pcs_per_box, 10) : null,
          quantity: exactQty,
          amount: round2(parseFloat(String(r.amount || 0)) || 0),
          discount_amount: round2(parseFloat(String(r.discount_amount || 0)) || 0),
          due_amount: round2(parseFloat(String(r.due_amount || 0)) || 0),
          date: r.date ? new Date(r.date).toISOString().split("T")[0] : "",
          created_at: r.created_at || null,
        };
      });

      if (search) {
        formatted = formatted.filter(
          (r) =>
            r.record_no.toLowerCase().includes(search) ||
            r.party_name.toLowerCase().includes(search) ||
            r.party_mobile.includes(search) ||
            r.product_name.toLowerCase().includes(search) ||
            r.product_code.toLowerCase().includes(search)
        );
      }

      const totalReturnAmount = round2(formatted.reduce((sum, r) => sum + r.amount, 0));
      const totalQtyReturned = round3(formatted.reduce((sum, r) => sum + r.quantity, 0));

      return NextResponse.json({
        status: "success",
        type: "purchase",
        summary: {
          total_records: formatted.length,
          total_amount: totalReturnAmount,
          total_quantity: totalQtyReturned,
        },
        data: formatted,
      });
    } else {
      // Sales Returns
      const returns = await prisma.product_returns.findMany({
        orderBy: { id: "desc" },
        include: {
          customers: {
            select: {
              id: true,
              customer_name: true,
              mobile: true,
            },
          },
          orders: {
            select: {
              id: true,
              order_no: true,
            },
          },
        },
      });

      // Fetch product info for product_ids in batch
      const productIds = Array.from(
        new Set(returns.map((r) => r.product_id).filter((id): id is bigint => id !== null))
      );
      const productsMap = new Map<
        string,
        {
          id: bigint;
          product_name: string;
          product_code: Prisma.JsonValue;
          tile_size: string | null;
          pcs_per_box: string | null;
        }
      >();
      if (productIds.length > 0) {
        const prods = await prisma.products.findMany({
          where: { id: { in: productIds } },
          select: {
            id: true,
            product_name: true,
            product_code: true,
            tile_size: true,
            pcs_per_box: true,
          },
        });
        for (const p of prods) {
          productsMap.set(p.id.toString(), p);
        }
      }

      const saleReturnIds = returns.map((r) => r.id);
      const saleReturnMovements =
        saleReturnIds.length > 0
          ? await prisma.stock_movements.findMany({
              where: {
                reference_type: "SALE_RETURN",
                reference_id: { in: saleReturnIds },
              },
              select: { reference_id: true, quantity: true },
            })
          : [];
      const exactQtyByReturnId = new Map<string, number>();
      for (const mv of saleReturnMovements) {
        if (mv.reference_id) {
          exactQtyByReturnId.set(mv.reference_id.toString(), round3(Number(mv.quantity || 0)));
        }
      }

      let formatted = returns.map((r) => {
        const prod = r.product_id ? productsMap.get(r.product_id.toString()) : null;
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

        const oNo = r.orders?.order_no
          ? (String(r.orders.order_no).startsWith("#")
              ? r.orders.order_no
              : `#${r.orders.order_no}`)
          : `#ORD-${r.order_id}`;

        const exactQty = exactQtyByReturnId.get(r.id.toString()) ?? round3(parseFloat(String(r.quantity || 0)) || 0);

        return {
          id: Number(r.id),
          type: "sales",
          record_no: oNo,
          order_id: Number(r.order_id),
          customer_id: r.customer_id ? Number(r.customer_id) : (r.customers?.id ? Number(r.customers.id) : null),
          party_name: r.customers?.customer_name || "Customer",
          party_mobile: r.customers?.mobile || "",
          product_id: r.product_id ? Number(r.product_id) : null,
          product_name: prod?.product_name || "Returned Product",
          product_code: code,
          tile_size: prod?.tile_size || null,
          pcs_per_box: prod?.pcs_per_box ? parseInt(prod.pcs_per_box, 10) : null,
          quantity: exactQty,
          amount: round2(parseFloat(String(r.amount || 0)) || 0),
          discount_amount: round2(parseFloat(String(r.discount_amount || 0)) || 0),
          due_amount: round2(parseFloat(String(r.due_amount || 0)) || 0),
          date: r.date,
          created_at: r.created_at,
        };
      });

      if (search) {
        formatted = formatted.filter(
          (r) =>
            r.record_no.toLowerCase().includes(search) ||
            r.party_name.toLowerCase().includes(search) ||
            r.party_mobile.includes(search) ||
            r.product_name.toLowerCase().includes(search) ||
            r.product_code.toLowerCase().includes(search)
        );
      }

      const totalReturnAmount = round2(formatted.reduce((sum, r) => sum + r.amount, 0));
      const totalQtyReturned = round3(formatted.reduce((sum, r) => sum + r.quantity, 0));

      return NextResponse.json({
        status: "success",
        type: "sales",
        summary: {
          total_records: formatted.length,
          total_amount: totalReturnAmount,
          total_quantity: totalQtyReturned,
        },
        data: formatted,
      });
    }
  } catch (error: unknown) {
    console.error("Returns GET Error:", error);
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to load returns") },
      { status: 500 }
    );
  }
}

// POST: Record New Return (Sales Return or Purchase Return)
export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }
    const userId = Number(authResult.user.id);

    const body = await req.json();
    const { type = "sales", date, return_date, note, products } = body;

    const requiredPerm = type === "purchase" ? "purchases" : "memo";
    const userRole = String(authResult.user.role || "").toLowerCase();
    const userPerms = (authResult.user.permissions || {}) as Record<string, boolean>;
    if (userRole !== "admin" && userRole !== "super_admin" && !userPerms[requiredPerm]) {
      return NextResponse.json(
        { status: "fail", message: `Forbidden: Missing '${requiredPerm}' permission.` },
        { status: 403 }
      );
    }

    const rawReturnDate = date || return_date;
    const returnDateStr = rawReturnDate
      ? String(rawReturnDate).trim().slice(0, 10)
      : new Date().toISOString().split("T")[0];
    const parsedReturnDate = new Date(returnDateStr);
    if (isNaN(parsedReturnDate.getTime())) {
      return NextResponse.json(
        { status: "fail", message: "Invalid return date format." },
        { status: 400 }
      );
    }

    if (!products || !Array.isArray(products) || products.length === 0) {
      return NextResponse.json(
        { status: "fail", message: "Please select at least one product with return quantity > 0." },
        { status: 400 }
      );
    }

    const normalizedItems: Array<{
      detailId: bigint;
      productId: bigint;
      quantity: number;
    }> = [];
    for (const item of products) {
      const rawQty = Number(item?.quantity ?? 0);
      if (!Number.isFinite(rawQty) || rawQty < 0) {
        return NextResponse.json(
          { status: "fail", message: "Return quantities must be finite non-negative numbers." },
          { status: 400 }
        );
      }
      const returnQty = round3(rawQty);
      if (returnQty <= 0) continue;
      const rawDetailId = item?.order_detail_id || item?.purchase_order_detail_id || item?.detail_id;
      const rawProdId = item?.product_id;
      if (!rawDetailId || !rawProdId) {
        return NextResponse.json(
          { status: "fail", message: "Each return item must include detail_id and product_id." },
          { status: 400 }
        );
      }
      normalizedItems.push({
        detailId: BigInt(rawDetailId),
        productId: BigInt(rawProdId),
        quantity: returnQty,
      });
    }

    if (normalizedItems.length === 0) {
      return NextResponse.json(
        { status: "fail", message: "Please select at least one product with return quantity > 0." },
        { status: 400 }
      );
    }

    if (type === "purchase") {
      // Process Purchase Return inside an atomic transaction with FOR UPDATE row locks
      const { purchase_id, supplier_id } = body;
      if (!purchase_id) {
        return NextResponse.json(
          { status: "fail", message: "Purchase record is required!" },
          { status: 400 }
        );
      }
      const purchaseIdBig = BigInt(purchase_id);

      const result = await prisma.$transaction(async (tx) => {
        // 1. Lock parent purchase row FOR UPDATE
        const lockedPurchases = await tx.$queryRaw<
          Array<{
            id: bigint;
            purchase_id: string;
            supplier_id: bigint;
            return_adjustment_amount: Prisma.Decimal | string | number | null;
            due_amount: string | null;
          }>
        >`SELECT id, purchase_id, supplier_id, return_adjustment_amount, due_amount FROM purchases WHERE id = ${purchaseIdBig} FOR UPDATE`;
        const lockedPurchase = lockedPurchases[0];
        if (!lockedPurchase) {
          throw Object.assign(new Error("Purchase record not found!"), { statusCode: 404 });
        }

        const purchaseDetails = await tx.purchase_order_details.findMany({
          where: { purchase_id: purchaseIdBig },
        });

        // 2. Load prior purchase returns inside the transaction AFTER locking parent purchase
        const existingReturns = await tx.purchase_returns.findMany({
          where: { purchase_id: purchaseIdBig },
        });
        const existingIds = existingReturns.map((r) => r.id);
        const existingMovements =
          existingIds.length > 0
            ? await tx.stock_movements.findMany({
                where: { reference_type: "PURCHASE_RETURN", reference_id: { in: existingIds } },
                select: { reference_id: true, quantity: true },
              })
            : [];
        const exactQtyByRetId = new Map<string, number>();
        for (const mv of existingMovements) {
          if (mv.reference_id) {
            exactQtyByRetId.set(mv.reference_id.toString(), round3(Number(mv.quantity || 0)));
          }
        }

        const returnedQtyByProduct = new Map<string, number>();
        for (const ret of existingReturns) {
          const pKey = ret.product_id.toString();
          const prevQty = exactQtyByRetId.get(ret.id.toString()) ?? round3(parseFloat(String(ret.quantity || 0)) || 0);
          returnedQtyByProduct.set(pKey, round3((returnedQtyByProduct.get(pKey) || 0) + prevQty));
        }

        // 3. Lock affected product rows in ascending ID order
        await lockProductsAscending(
          normalizedItems.map((i) => i.productId),
          tx
        );

        const pNo = lockedPurchase.purchase_id
          ? (String(lockedPurchase.purchase_id).startsWith("#")
              ? lockedPurchase.purchase_id
              : `#${lockedPurchase.purchase_id}`)
          : `#PurID${String(purchaseIdBig).padStart(5, "0")}`;

        let totalReturnAmount = 0;

        for (const item of normalizedItems) {
          const detail = purchaseDetails.find(
            (d) => d.id === item.detailId && d.product_id === item.productId
          );
          if (!detail) {
            throw Object.assign(new Error("Product detail record not found in original purchase."), { statusCode: 400 });
          }

          const purchasedQty = round3(parseFloat(String(detail.quantity || 0)) || 0);
          const alreadyReturned = round3(returnedQtyByProduct.get(item.productId.toString()) || 0);
          const eligibleQty = round3(Math.max(0, purchasedQty - alreadyReturned));

          if (item.quantity > eligibleQty + 0.0005) {
            throw Object.assign(
              new Error(
                `Return quantity (${item.quantity}) exceeds remaining returnable quantity (${eligibleQty}) for item.`
              ),
              { statusCode: 400 }
            );
          }

          const costPrice = round2(parseFloat(String(detail.cost_price || 0)) || 0);
          const returnAmount = round2(item.quantity * costPrice);
          const targetSuppId = BigInt(supplier_id || lockedPurchase.supplier_id);

          // Record purchase_returns row (schema column quantity is Int; exact fractional qty stored in stock_movements)
          const createdRet = await tx.purchase_returns.create({
            data: {
              purchase_id: purchaseIdBig,
              supplier_id: targetSuppId,
              product_id: item.productId,
              user_id: BigInt(userId),
              quantity: Math.max(1, Math.round(item.quantity)),
              amount: returnAmount,
              due_amount: returnAmount,
              date: parsedReturnDate,
            },
          });

          // Deduct stock atomically via stock_movements
          await recordStockMovement(
            {
              productId: item.productId,
              movementType: "PURCHASE_RETURN_OUTWARD",
              quantity: item.quantity,
              unitPrice: costPrice,
              referenceType: "PURCHASE_RETURN",
              referenceId: createdRet.id,
              referenceNo: pNo,
              date: parsedReturnDate,
              note: `Purchase Return on ${pNo}: -${item.quantity}${note ? ` | ${String(note).trim()}` : ""}`,
              userId,
            },
            tx
          );

          totalReturnAmount = round2(totalReturnAmount + returnAmount);
          returnedQtyByProduct.set(item.productId.toString(), round3(alreadyReturned + item.quantity));
        }

        // 4. Update parent purchase record
        const curReturnAdj = round2(parseFloat(String(lockedPurchase.return_adjustment_amount || 0)) || 0);
        const curDue = round2(parseFloat(String(lockedPurchase.due_amount || 0)) || 0);
        const newDue = round2(Math.max(0, curDue - totalReturnAmount));

        await tx.purchases.update({
          where: { id: purchaseIdBig },
          data: {
            return_adjustment_amount: round2(curReturnAdj + totalReturnAmount),
            due_amount: newDue.toFixed(2),
          },
        });

        // 5. Synchronize supplier payable & party_ledger_entries via recordPartyTransaction (FOR UPDATE)
        const targetSupplierId = BigInt(supplier_id || lockedPurchase.supplier_id);
        if (totalReturnAmount > 0) {
          await recordPartyTransaction(
            {
              partyType: "SUPPLIER",
              supplierId: targetSupplierId,
              transactionType: "PURCHASE_RETURN",
              referenceType: "PURCHASE_RETURN",
              referenceId: purchaseIdBig,
              referenceNo: pNo,
              debit: totalReturnAmount,
              credit: 0,
              date: parsedReturnDate,
              note: `Purchase Return on ${pNo}${note ? ` | ${String(note).trim()}` : ""}`,
              userId,
            },
            tx
          );
        }

        return { totalReturnAmount, pNo };
      });

      try {
        await recordActivity({
          req,
          userId,
          action: "RETURN",
          module: "Purchases",
          entityId: String(purchase_id),
          description: `Processed purchase return on "${result.pNo}" for ৳ ${result.totalReturnAmount.toFixed(2)} to supplier`,
        });
      } catch {}

      return NextResponse.json({
        status: "success",
        message: "Purchase return processed and stock deducted successfully!",
        data: { totalReturnAmount: result.totalReturnAmount },
      });
    } else {
      // Process Sales Return inside an atomic transaction with FOR UPDATE row locks
      const { order_id, customer_id } = body;
      if (!order_id) {
        return NextResponse.json(
          { status: "fail", message: "Invoice / Order record is required!" },
          { status: 400 }
        );
      }
      const orderIdBig = BigInt(order_id);

      const result = await prisma.$transaction(async (tx) => {
        // 1. Lock parent order row FOR UPDATE
        const lockedOrders = await tx.$queryRaw<
          Array<{
            id: bigint;
            order_no: string | null;
            customer_id: bigint | null;
            sub_total: Prisma.Decimal | string | number | null;
            discount_amount: Prisma.Decimal | string | number | null;
            return_adjustment_amount: Prisma.Decimal | string | number | null;
            due_amount: Prisma.Decimal | string | number | null;
          }>
        >`SELECT id, order_no, customer_id, sub_total, discount_amount, return_adjustment_amount, due_amount FROM orders WHERE id = ${orderIdBig} FOR UPDATE`;
        const lockedOrder = lockedOrders[0];
        if (!lockedOrder) {
          throw Object.assign(new Error("Order not found!"), { statusCode: 404 });
        }

        const resolvedCustomerId = customer_id || lockedOrder.customer_id;
        if (!resolvedCustomerId) {
          throw Object.assign(new Error("Customer reference is missing on this order."), { statusCode: 400 });
        }
        const targetCustomerId = BigInt(resolvedCustomerId);

        const orderDetails = await tx.order_details.findMany({
          where: { order_id: orderIdBig },
        });

        // 2. Load prior product returns inside transaction AFTER locking parent order
        const existingReturns = await tx.product_returns.findMany({
          where: { order_id: orderIdBig },
        });
        const existingIds = existingReturns.map((r) => r.id);
        const existingMovements =
          existingIds.length > 0
            ? await tx.stock_movements.findMany({
                where: { reference_type: "SALE_RETURN", reference_id: { in: existingIds } },
                select: { reference_id: true, quantity: true },
              })
            : [];
        const exactQtyByRetId = new Map<string, number>();
        for (const mv of existingMovements) {
          if (mv.reference_id) {
            exactQtyByRetId.set(mv.reference_id.toString(), round3(Number(mv.quantity || 0)));
          }
        }

        const returnedQtyByProduct = new Map<string, number>();
        for (const ret of existingReturns) {
          if (ret.product_id) {
            const pKey = ret.product_id.toString();
            const prevQty = exactQtyByRetId.get(ret.id.toString()) ?? round3(parseFloat(String(ret.quantity || 0)) || 0);
            returnedQtyByProduct.set(pKey, round3((returnedQtyByProduct.get(pKey) || 0) + prevQty));
          }
        }

        // 3. Lock affected product rows in ascending ID order
        await lockProductsAscending(
          normalizedItems.map((i) => i.productId),
          tx
        );

        const totalOrderQty = orderDetails.reduce(
          (sum, d) => sum + round3(parseFloat(String(d.quantity || 0)) || 0),
          0
        );
        const totalOrderSubTotal = round2(parseFloat(String(lockedOrder.sub_total || 0)) || 0);
        const totalOrderDiscount = round2(parseFloat(String(lockedOrder.discount_amount || 0)) || 0);
        const curDue = round2(parseFloat(String(lockedOrder.due_amount || 0)) || 0);
        const oNo = lockedOrder.order_no || `#ORD-${orderIdBig}`;

        let totalReturnAmount = 0;
        let totalDiscountToReduce = 0;
        let totalDueToReduce = 0;
        let remainingOrderDue = curDue;

        for (const item of normalizedItems) {
          const detail = orderDetails.find(
            (d) => d.id === item.detailId && d.product_id === item.productId
          );
          if (!detail) {
            throw Object.assign(new Error("Order detail line item not found for product."), { statusCode: 400 });
          }

          const purchasedQty = round3(parseFloat(String(detail.quantity || 0)) || 0);
          const alreadyReturned = round3(returnedQtyByProduct.get(item.productId.toString()) || 0);
          const eligibleQty = round3(Math.max(0, purchasedQty - alreadyReturned));

          if (item.quantity > eligibleQty + 0.0005) {
            throw Object.assign(
              new Error(
                `Return quantity (${item.quantity}) exceeds remaining purchased quantity (${eligibleQty}) for product.`
              ),
              { statusCode: 400 }
            );
          }

          // order_details.selling_price already stores the per-unit selling price
          const unitPrice = round2(parseFloat(String(detail.selling_price || 0)) || 0);
          const returnAmount = round2(item.quantity * unitPrice);

          // Proportional discount allocation (by value if sub_total > 0, fallback to quantity)
          const discountShare =
            totalOrderSubTotal > 0
              ? round2((returnAmount * totalOrderDiscount) / totalOrderSubTotal)
              : totalOrderQty > 0
              ? round2((item.quantity * totalOrderDiscount) / totalOrderQty)
              : 0;
          const discountToReduce = round2(Math.min(returnAmount, discountShare));
          const netLineCredit = round2(Math.max(0, returnAmount - discountToReduce));
          const dueToReduce = round2(Math.min(remainingOrderDue, netLineCredit));
          remainingOrderDue = round2(Math.max(0, remainingOrderDue - dueToReduce));

          // 1. Create product_returns record (schema column quantity is Int; exact fractional qty stored in stock_movements)
          const createdRet = await tx.product_returns.create({
            data: {
              order_id: orderIdBig,
              customer_id: targetCustomerId,
              product_id: item.productId,
              quantity: Math.max(1, Math.round(item.quantity)),
              amount: returnAmount.toFixed(2),
              discount_amount: discountToReduce.toFixed(2),
              due_amount: dueToReduce.toFixed(2),
              date: returnDateStr,
              user_id: BigInt(userId),
            },
          });

          // 2. Restore stock via atomic stock movement ledger (SALE_RETURN_INWARD)
          await recordStockMovement(
            {
              productId: item.productId,
              movementType: "SALE_RETURN_INWARD",
              quantity: item.quantity,
              unitPrice,
              referenceType: "SALE_RETURN",
              referenceId: createdRet.id,
              referenceNo: oNo,
              date: parsedReturnDate,
              note: `Sales Return on ${oNo}: +${item.quantity}${note ? ` | ${String(note).trim()}` : ""}`,
              userId,
            },
            tx
          );

          totalReturnAmount = round2(totalReturnAmount + returnAmount);
          totalDiscountToReduce = round2(totalDiscountToReduce + discountToReduce);
          totalDueToReduce = round2(totalDueToReduce + dueToReduce);
          returnedQtyByProduct.set(item.productId.toString(), round3(alreadyReturned + item.quantity));
        }

        const netReturnCredit = round2(Math.max(0, totalReturnAmount - totalDiscountToReduce));

        // 3. Update parent order return adjustment and remaining due
        const curReturnAdj = round2(parseFloat(String(lockedOrder.return_adjustment_amount || 0)) || 0);
        const newReturnAdj = round2(curReturnAdj + netReturnCredit);
        const newDue = round2(Math.max(0, curDue - totalDueToReduce));

        await tx.orders.update({
          where: { id: orderIdBig },
          data: {
            return_adjustment_amount: newReturnAdj,
            due_amount: newDue,
          },
        });

        // 4. Synchronize customer previous_due_amount & party_ledger_entries via recordPartyTransaction (FOR UPDATE)
        if (netReturnCredit > 0) {
          await recordPartyTransaction(
            {
              partyType: "CUSTOMER",
              customerId: targetCustomerId,
              transactionType: "SALE_RETURN",
              referenceType: "SALE_RETURN",
              referenceId: orderIdBig,
              referenceNo: oNo,
              debit: 0,
              credit: netReturnCredit,
              date: parsedReturnDate,
              note: `Sales Return on ${oNo}${note ? ` | ${String(note).trim()}` : ""}`,
              userId,
            },
            tx
          );
        }

        return {
          orderNo: oNo,
          totalReturnAmount,
          netReturnCredit,
          totalDueToReduce,
        };
      });

      try {
        await recordActivity({
          req,
          userId,
          action: "RETURN",
          module: "POS / Sales",
          entityId: String(order_id),
          description: `Processed customer sales return for invoice "${result.orderNo}": ৳ ${result.totalReturnAmount.toFixed(2)} returned (net ৳ ${result.netReturnCredit.toFixed(2)}), ৳ ${result.totalDueToReduce.toFixed(2)} due adjusted.`,
        });
      } catch {}

      return NextResponse.json({
        status: "success",
        message: "Sales return successfully processed and inventory restored!",
        data: {
          totalReturnAmount: result.totalReturnAmount,
          netReturnCredit: result.netReturnCredit,
          totalDueToReduce: result.totalDueToReduce,
        },
      });
    }
  } catch (error: unknown) {
    console.error("Return Create Error:", error);
    const maybeStatus =
      error && typeof error === "object" && "statusCode" in error
        ? (error as { statusCode?: unknown }).statusCode
        : undefined;
    const status = typeof maybeStatus === "number" ? maybeStatus : 500;
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to process return") },
      { status }
    );
  }
}
