import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { getErrorMessage } from "@/lib/error-utils";
import { recordStockMovement } from "@/lib/stock-service";
import { recordPartyTransaction } from "@/lib/party-ledger-service";
import {
  recordFinancialTransaction,
  getAccountByPaymentMethod,
  parsePositiveIntId,
  parseFinitePositive,
  parseFiniteNonNegative,
  round2,
} from "@/lib/financial-service";
import { logAudit } from "@/lib/audit-service";

export const dynamic = "force-dynamic";

function generatePurchaseNumber(): string {
  const d = new Date();
  const dateStr = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `PUR-${dateStr}-${randomSuffix}`;
}

// GET: All Purchases (Latest first, Rule 4.1)
export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "purchases" });
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim().toLowerCase();
    const supplierId = searchParams.get("supplier_id");
    const limitParam = searchParams.get("limit");
    let limit: number | undefined;
    if (limitParam && limitParam !== "all") {
      const parsedLimit = Number(limitParam);
      if (!Number.isInteger(parsedLimit) || parsedLimit <= 0) {
        return NextResponse.json(
          { status: "fail", message: "Invalid limit parameter" },
          { status: 400 }
        );
      }
      limit = Math.min(parsedLimit, 1000);
    }

    const where: Prisma.purchasesWhereInput = {};
    if (supplierId !== null && supplierId !== "") {
      const parsedSuppId = parsePositiveIntId(supplierId);
      if (!parsedSuppId) {
        return NextResponse.json(
          { status: "fail", message: "Invalid supplier_id parameter" },
          { status: 400 }
        );
      }
      where.supplier_id = parsedSuppId;
    }

    if (search) {
      where.OR = [
        { purchase_id: { contains: search } },
        { referance_no: { contains: search } },
        { suppliers: { name: { contains: search } } },
        { suppliers: { company: { contains: search } } },
      ];
    }

    const purchases = await prisma.purchases.findMany({
      where,
      ...(!search && limit ? { take: limit } : {}),
      orderBy: { id: "desc" },
      include: {
        suppliers: {
          select: {
            id: true,
            supplier_id: true,
            name: true,
            company: true,
            mobile: true,
          },
        },
        purchase_order_details: {
          include: {
            products: {
              select: {
                id: true,
                product_name: true,
                tile_size: true,
                sqft_per_box: true,
                pcs_per_box: true,
                grade: true,
                surface_finish: true,
                units: true,
              },
            },
          },
        },
        purchase_payment_details: true,
      },
    });

    let formatted = purchases.map((p) => {
      const itemsCount = p.purchase_order_details.reduce(
        (sum, item) => sum + parseFloat(item.quantity || "0"),
        0
      );

      return {
        id: Number(p.id),
        purchase_id: p.purchase_id,
        referance_no: p.referance_no,
        date: p.date ? p.date.toISOString().split("T")[0] : null,
        grand_subtotal: parseFloat(p.grand_subtotal || "0"),
        delivery_charge: parseFloat(String(p.delivery_charge || 0)),
        paid_amount: parseFloat(p.paid_amount || "0"),
        due_amount: parseFloat(p.due_amount || "0"),
        attach_document: p.attach_document,
        supplier_id: Number(p.supplier_id),
        supplier: p.suppliers
          ? {
              id: Number(p.suppliers.id),
              name: p.suppliers.name,
              company: p.suppliers.company,
              mobile: p.suppliers.mobile,
            }
          : null,
        total_items: itemsCount,
        details: p.purchase_order_details.map((d) => ({
          id: Number(d.id),
          product_id: Number(d.product_id),
          product_name: d.products?.product_name || "N/A",
          tile_size: d.products?.tile_size || null,
          sqft_per_box: d.products?.sqft_per_box ? parseFloat(d.products.sqft_per_box) : null,
          pcs_per_box: d.products?.pcs_per_box ? parseInt(d.products.pcs_per_box) : null,
          grade: d.products?.grade || null,
          surface_finish: d.products?.surface_finish || null,
          quantity: parseFloat(d.quantity || "0"),
          cost_price: parseFloat(d.cost_price || "0"),
          subtotal: parseFloat(d.subtotal || "0"),
          unit: d.products?.units?.unit_name || "Pcs",
        })),
        payments: p.purchase_payment_details.map((pm) => ({
          id: Number(pm.id),
          paid_amount: Number(pm.paid_amount || 0),
          payment_method: pm.payment_method || "Cash",
          payment_status: pm.payment_status || "Paid",
          transaction_id: pm.transaction_id,
        })),
      };
    });

    if (search) {
      formatted = formatted.filter(
        (p) =>
          p.purchase_id.toLowerCase().includes(search) ||
          (p.referance_no && p.referance_no.toLowerCase().includes(search)) ||
          (p.supplier && p.supplier.name.toLowerCase().includes(search)) ||
          (p.supplier && p.supplier.company.toLowerCase().includes(search))
      );
    }

    if (limit && formatted.length > limit) {
      formatted = formatted.slice(0, limit);
    }

    return NextResponse.json({
      status: "success",
      data: formatted,
    });
  } catch (error: unknown) {
    console.error("Purchases GET Error:", error);
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to load purchases") },
      { status: 500 }
    );
  }
}

// POST: Create Purchase Inward (Atomic Transaction & Stock Increment)
export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "purchases" });
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }
    const user = authResult.user;
    const userId = Number(user.id);

    const body = await req.json();
    const {
      supplier_id,
      referance_no,
      date,
      delivery_charge,
      paid_amount,
      payment_method,
      transaction_id,
      items, // Array of { product_id, quantity, cost_price, subtotal }
    } = body;

    if (!supplier_id) {
      return NextResponse.json(
        { status: "fail", message: "Supplier selection is required!" },
        { status: 400 }
      );
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { status: "fail", message: "Purchase items list cannot be empty!" },
        { status: 400 }
      );
    }

    const suppId = parsePositiveIntId(supplier_id);
    if (!suppId) {
      return NextResponse.json(
        { status: "fail", message: "Invalid supplier ID!" },
        { status: 400 }
      );
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { status: "fail", message: "Purchase items list cannot be empty!" },
        { status: 400 }
      );
    }

    const purDate = date ? new Date(date) : new Date();
    if (isNaN(purDate.getTime())) {
      return NextResponse.json(
        { status: "fail", message: "Invalid purchase date!" },
        { status: 400 }
      );
    }

    const delivChg = parseFiniteNonNegative(delivery_charge, 0);
    if (delivChg === null) {
      return NextResponse.json(
        { status: "fail", message: "Delivery charge must be a non-negative finite number" },
        { status: 400 }
      );
    }

    const paidRaw = parseFiniteNonNegative(paid_amount, 0);
    if (paidRaw === null) {
      return NextResponse.json(
        { status: "fail", message: "Paid amount must be a non-negative finite number" },
        { status: 400 }
      );
    }

    const validatedItems: Array<{
      productId: bigint;
      quantity: number;
      costPrice: number;
      lineTotal: number;
    }> = [];

    for (const rawItem of items) {
      if (!rawItem || typeof rawItem !== "object") {
        return NextResponse.json(
          { status: "fail", message: "Invalid purchase item payload" },
          { status: 400 }
        );
      }
      const pId = parsePositiveIntId(rawItem.product_id);
      const qtyNum = parseFinitePositive(rawItem.quantity);
      const costNum = parseFiniteNonNegative(rawItem.cost_price, 0);
      if (!pId || qtyNum === null || costNum === null) {
        return NextResponse.json(
          {
            status: "fail",
            message: "Each purchase item requires valid product_id, positive quantity, and non-negative cost_price",
          },
          { status: 400 }
        );
      }
      const lineTotal = round2(qtyNum * round2(costNum));
      validatedItems.push({
        productId: pId,
        quantity: Math.round((qtyNum + Number.EPSILON) * 1000) / 1000,
        costPrice: round2(costNum),
        lineTotal,
      });
    }

    const serverGrandSubtotal = round2(
      validatedItems.reduce((sum, item) => sum + item.lineTotal, 0)
    );
    const serverDeliveryCharge = round2(delivChg);
    const serverTotalBill = round2(serverGrandSubtotal + serverDeliveryCharge);
    const serverPaidAmount = round2(paidRaw);
    const serverDueAmount = round2(Math.max(0, serverTotalBill - serverPaidAmount));

    const purchaseCode = generatePurchaseNumber();
    const sortedProductIds = Array.from(
      new Set(validatedItems.map((it) => it.productId))
    ).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

    const result = await prisma.$transaction(async (tx) => {
      // Lock affected product rows and supplier row in ascending order
      for (const pid of sortedProductIds) {
        await tx.$queryRawUnsafe("SELECT id, quantity FROM products WHERE id = ? FOR UPDATE", pid);
      }

      const lockedSupp = await tx.$queryRaw<
        Array<{ id: bigint; purchase_payable_amount: string | null }>
      >`SELECT id, purchase_payable_amount FROM suppliers WHERE id = ${suppId} FOR UPDATE`;
      const supplier = lockedSupp[0];

      if (!supplier) {
        throw new Error("Selected supplier does not exist!");
      }

      const prevPayable = parseFloat(supplier.purchase_payable_amount || "0") || 0;
      const totalPayable = round2(Math.max(0, prevPayable + serverTotalBill - serverPaidAmount));

      // 2. Create Purchase Record using server-recalculated rounded totals
      const newPurchase = await tx.purchases.create({
        data: {
          purchase_id: purchaseCode,
          referance_no: referance_no ? String(referance_no).trim() : null,
          grand_subtotal: String(serverGrandSubtotal),
          delivery_charge: serverDeliveryCharge,
          paid_amount: String(serverPaidAmount),
          due_amount: String(serverDueAmount),
          purchase_payable_amount: String(totalPayable),
          date: purDate,
          supplier_id: suppId,
          user_id: BigInt(userId),
        },
      });

      // 3. Insert Purchase Order Details & Increment Stock
      for (const item of validatedItems) {
        await tx.purchase_order_details.create({
          data: {
            purchase_id: newPurchase.id,
            product_id: item.productId,
            quantity: String(item.quantity),
            cost_price: String(item.costPrice),
            subtotal: String(item.lineTotal),
            user_id: BigInt(userId),
          },
        });

        // Atomic Stock Movement Engine: Add stock and record in stock_movements
        await recordStockMovement(
          {
            productId: item.productId,
            movementType: "PURCHASE_INWARD",
            quantity: item.quantity,
            unitPrice: item.costPrice,
            referenceType: "PURCHASE",
            referenceId: newPurchase.id,
            referenceNo: purchaseCode,
            date: purDate,
            note: `Purchase Inward Bill #${purchaseCode}`,
            userId,
          },
          tx
        );
      }

      // 4. Create Purchase Payment Details
      await tx.purchase_payment_details.create({
        data: {
          purchases_id: newPurchase.id,
          paid_amount: serverPaidAmount,
          payment_method: payment_method || "Cash",
          payment_status: serverDueAmount <= 0 ? "Paid" : serverPaidAmount > 0 ? "Partial" : "Due",
          transaction_id: transaction_id || null,
          purchase_due_collection_date: purDate,
          user_id: BigInt(userId),
        },
      });

      // 5. Update Supplier Party Ledger & Payable Balance
      await recordPartyTransaction(
        {
          partyType: "SUPPLIER",
          supplierId: suppId,
          transactionType: "INVOICE",
          referenceType: "PURCHASE",
          referenceId: newPurchase.id,
          referenceNo: purchaseCode,
          credit: serverTotalBill,
          debit: serverPaidAmount,
          date: purDate,
          note: `Purchase Bill #${purchaseCode}`,
          userId,
        },
        tx
      );

      // 6. Record Financial Outflow if payment made
      if (serverPaidAmount > 0) {
        const financialAccount = await getAccountByPaymentMethod(payment_method, tx);
        if (financialAccount) {
          await recordFinancialTransaction(
            {
              accountId: financialAccount.id,
              transactionType: "OUTFLOW",
              amount: serverPaidAmount,
              referenceType: "PURCHASE_PAYMENT",
              referenceId: newPurchase.id,
              referenceNo: purchaseCode,
              date: purDate,
              note: `Payment made to supplier for Purchase #${purchaseCode} (${payment_method || "Cash"})`,
              userId,
            },
            tx
          );
        }
      }

      // 7. Record Audit Log
      await logAudit(
        {
          userId,
          action: "CREATE",
          entityType: "Purchases",
          entityId: String(newPurchase.id),
          newValues: {
            description: `Recorded purchase inward "${purchaseCode}" for ৳ ${serverTotalBill.toLocaleString()} (Paid: ৳ ${serverPaidAmount}, Due: ৳ ${serverDueAmount.toLocaleString()})`,
            purchase_id: purchaseCode,
            total: serverTotalBill,
            paid: serverPaidAmount,
            supplier_id,
          },
        },
        tx
      );

      return newPurchase;
    });

    return NextResponse.json({
      status: "success",
      message: "Purchase inward recorded and stock updated successfully!",
      id: Number(result.id),
      purchase_id: result.purchase_id,
    });
  } catch (error: unknown) {
    console.error("Purchase Inward Error:", error);
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to record purchase") },
      { status: 500 }
    );
  }
}
