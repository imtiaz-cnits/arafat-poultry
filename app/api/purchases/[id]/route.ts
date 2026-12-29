import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { recordActivity } from "@/lib/audit-service";
import { recordStockMovement } from "@/lib/stock-service";
import { recordPartyTransaction } from "@/lib/party-ledger-service";
import {
  getAccountByPaymentMethod,
  parseFiniteNonNegative,
  parseFinitePositive,
  parsePositiveIntId,
  recordFinancialTransaction,
  reverseAndDeleteFinancialTransactions,
  round2,
  toDhakaDateColumn,
} from "@/lib/financial-service";

export const dynamic = "force-dynamic";

function round3(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "purchases" });
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const { id } = await params;
    const purchaseId = parsePositiveIntId(id);
    if (!purchaseId) {
      return NextResponse.json({ status: "fail", message: "Invalid purchase ID" }, { status: 400 });
    }

    const purchase = await prisma.purchases.findUnique({
      where: { id: purchaseId },
      include: {
        suppliers: true,
        purchase_order_details: {
          include: {
            products: {
              include: {
                units: true,
              },
            },
          },
        },
        purchase_payment_details: true,
        users: {
          select: {
            name: true,
            email: true,
          },
        },
      },
    });

    if (!purchase) {
      return NextResponse.json({ status: "fail", message: "Purchase not found" }, { status: 404 });
    }

    return NextResponse.json({
      status: "success",
      data: {
        id: Number(purchase.id),
        purchase_id: purchase.purchase_id,
        referance_no: purchase.referance_no,
        date: purchase.date ? purchase.date.toISOString().split("T")[0] : null,
        grand_subtotal: round2(parseFloat(purchase.grand_subtotal || "0") || 0),
        delivery_charge: round2(parseFloat(String(purchase.delivery_charge || 0)) || 0),
        paid_amount: round2(parseFloat(purchase.paid_amount || "0") || 0),
        due_amount: round2(parseFloat(purchase.due_amount || "0") || 0),
        purchase_payable_amount: round2(parseFloat(purchase.purchase_payable_amount || "0") || 0),
        creator: purchase.users?.name || "Admin",
        supplier: purchase.suppliers
          ? {
              id: Number(purchase.suppliers.id),
              supplier_id: purchase.suppliers.supplier_id,
              name: purchase.suppliers.name,
              company: purchase.suppliers.company,
              mobile: purchase.suppliers.mobile,
              address: purchase.suppliers.address,
              payable_amount: round2(parseFloat(purchase.suppliers.purchase_payable_amount || "0") || 0),
            }
          : null,
        details: purchase.purchase_order_details.map((d) => ({
          id: Number(d.id),
          product_id: Number(d.product_id),
          product_name: d.products?.product_name || "N/A",
          quantity: round3(parseFloat(d.quantity || "0") || 0),
          cost_price: round2(parseFloat(d.cost_price || "0") || 0),
          subtotal: round2(parseFloat(d.subtotal || "0") || 0),
          unit: d.products?.units?.unit_name || "Pcs",
        })),
        payments: purchase.purchase_payment_details.map((pm) => ({
          id: Number(pm.id),
          paid_amount: round2(Number(pm.paid_amount || 0)),
          payment_method: pm.payment_method || "Cash",
          payment_status: pm.payment_status || "Paid",
          transaction_id: pm.transaction_id,
          date: pm.purchase_due_collection_date
            ? pm.purchase_due_collection_date.toISOString().split("T")[0]
            : null,
        })),
      },
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { status: "fail", message: error instanceof Error ? error.message : "Failed to load purchase" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth(req, { requiredRole: "admin" });
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const { id } = await params;
    const purchaseId = parsePositiveIntId(id);
    if (!purchaseId) {
      return NextResponse.json({ status: "fail", message: "Invalid purchase ID" }, { status: 400 });
    }

    // Execute atomic lookup, locks, validation, stock/ledger/financial reversal inside one transaction
    const deletedMeta = await prisma.$transaction(async (tx) => {
      const lockedPurchases = await tx.$queryRaw<
        Array<{ id: bigint; purchase_id: string; supplier_id: bigint; due_amount: string | null }>
      >`SELECT id, purchase_id, supplier_id, due_amount FROM purchases WHERE id = ${purchaseId} FOR UPDATE`;
      const lockedPur = lockedPurchases[0];
      if (!lockedPur) {
        throw new Error("NOT_FOUND");
      }

      const returnCount = await tx.purchase_returns.count({
        where: { purchase_id: purchaseId },
      });
      if (returnCount > 0) {
        throw new Error("HAS_RETURNS");
      }

      const details = await tx.purchase_order_details.findMany({
        where: { purchase_id: purchaseId },
        orderBy: { product_id: "asc" },
      });

      // Aggregate quantities per product & lock product rows in ascending ID order
      const qtyByProduct = new Map<bigint, { qty: number; unitPrice: number }>();
      for (const d of details) {
        const q = round3(parseFloat(d.quantity || "0") || 0);
        if (q <= 0) continue;
        const prev = qtyByProduct.get(d.product_id);
        qtyByProduct.set(d.product_id, {
          qty: round3((prev?.qty || 0) + q),
          unitPrice: round2(parseFloat(d.cost_price || "0") || 0),
        });
      }

      // 1. Revert product inventory atomically via recordStockMovement
      const sortedProdIds = Array.from(qtyByProduct.keys()).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
      for (const pid of sortedProdIds) {
        const info = qtyByProduct.get(pid)!;
        await recordStockMovement(
          {
            productId: pid,
            movementType: "ADJUSTMENT",
            adjustmentDirection: "OUT",
            quantity: info.qty,
            unitPrice: info.unitPrice,
            referenceType: "PURCHASE",
            referenceId: purchaseId,
            referenceNo: lockedPur.purchase_id,
            date: new Date(),
            note: `Purchase Deleted Reversal #${lockedPur.purchase_id}`,
            userId: authResult.user.id,
            allowNegativeStock: false,
          },
          tx
        );
      }

      // 2. Revert linked cash/bank financial transactions atomically (match unique purchase_id reference_no so it never collides with SUP-PAY-* IDs)
      await reverseAndDeleteFinancialTransactions(tx, {
        reference_no: lockedPur.purchase_id,
        reference_type: { in: ["PURCHASE_PAYMENT", "REFUND_RECEIVED"] },
      });

      // 3. Revert supplier payable due amount & log party_ledger_entries via recordPartyTransaction (locks supplier FOR UPDATE)
      const dueNum = round2(parseFloat(lockedPur.due_amount || "0") || 0);
      if (lockedPur.supplier_id && dueNum > 0) {
        await recordPartyTransaction(
          {
            partyType: "SUPPLIER",
            supplierId: lockedPur.supplier_id,
            transactionType: "ADJUSTMENT",
            referenceType: "PURCHASE_DELETE",
            referenceId: purchaseId,
            referenceNo: lockedPur.purchase_id,
            debit: dueNum,
            credit: 0,
            date: new Date(),
            note: `Purchase Deleted Reversal #${lockedPur.purchase_id}`,
            userId: authResult.user.id,
          },
          tx
        );
      }

      // 4. Delete payments, items, and purchase master
      await tx.purchase_payment_details.deleteMany({
        where: { purchases_id: purchaseId },
      });

      await tx.purchase_order_details.deleteMany({
        where: { purchase_id: purchaseId },
      });

      await tx.purchases.delete({
        where: { id: purchaseId },
      });

      return {
        purchaseNo: lockedPur.purchase_id,
        dueReverted: dueNum,
      };
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "DELETE",
        module: "Purchases",
        entityId: String(purchaseId),
        description: `Deleted purchase inward "${deletedMeta.purchaseNo}" (Reverted inventory & supplier due: ৳ ${deletedMeta.dueReverted})`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "Purchase record deleted and inventory/balances reverted successfully.",
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "";
    if (msg === "NOT_FOUND") {
      return NextResponse.json({ status: "fail", message: "Purchase record not found" }, { status: 404 });
    }
    if (msg === "HAS_RETURNS") {
      return NextResponse.json(
        {
          status: "fail",
          message: "এই ক্রয়ের বিপরীতে পারচেজ রিটার্ন বিদ্যমান থাকায় এটি ডিলিট করা যাবে না!",
        },
        { status: 409 }
      );
    }
    if (msg.startsWith("Insufficient stock")) {
      return NextResponse.json({ status: "fail", message: msg }, { status: 409 });
    }
    console.error("Purchase DELETE Error:", error);
    return NextResponse.json(
      { status: "fail", message: msg || "Failed to delete purchase" },
      { status: 500 }
    );
  }
}

// PUT: Update Purchase Inward (Atomic Recalculation of Stock, Supplier Ledger & Cashbook)
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "purchases" });
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const { id } = await params;
    const purchaseId = parsePositiveIntId(id);
    if (!purchaseId) {
      return NextResponse.json({ status: "fail", message: "Invalid purchase ID" }, { status: 400 });
    }

    const body = await req.json();
    const {
      supplier_id,
      referance_no,
      date,
      delivery_charge,
      paid_amount,
      payment_method,
      transaction_id,
      items, // Array of { product_id, quantity, cost_price }
    } = body;

    const newSuppId = parsePositiveIntId(supplier_id);
    if (!newSuppId) {
      return NextResponse.json(
        { status: "fail", message: "সঠিক সরবরাহকারী নির্বাচন আবশ্যক!" },
        { status: 400 }
      );
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { status: "fail", message: "ক্রয়ের তালিকায় অন্তত একটি পণ্য থাকা আবশ্যক!" },
        { status: 400 }
      );
    }

    const parsedDeliv = parseFiniteNonNegative(delivery_charge, 0);
    const parsedPaid = parseFiniteNonNegative(paid_amount, 0);
    if (parsedDeliv === null || parsedPaid === null) {
      return NextResponse.json(
        { status: "fail", message: "অবৈধ ডেলিভারি চার্জ বা পেমেন্ট পরিমাণ!" },
        { status: 400 }
      );
    }

    const normalizedItems: { productId: bigint; qty: number; costPrice: number; lineTotal: number }[] = [];
    for (const rawItem of items) {
      const prodId = parsePositiveIntId(rawItem?.product_id);
      const qtyVal = parseFinitePositive(rawItem?.quantity);
      const costVal = parseFiniteNonNegative(rawItem?.cost_price, 0);
      if (!prodId || qtyVal === null || costVal === null) {
        return NextResponse.json(
          { status: "fail", message: "প্রতিটি পণ্যের সঠিক আইডি, পরিমাণ (> ০) এবং মূল্য (>= ০) দিন!" },
          { status: 400 }
        );
      }
      const qtyRounded = round3(qtyVal);
      const costRounded = round2(costVal);
      normalizedItems.push({
        productId: prodId,
        qty: qtyRounded,
        costPrice: costRounded,
        lineTotal: round2(qtyRounded * costRounded),
      });
    }

    if (date && isNaN(new Date(date).getTime())) {
      return NextResponse.json({ status: "fail", message: "অবৈধ ক্রয়ের তারিখ!" }, { status: 400 });
    }
    const purDate = toDhakaDateColumn(date);
    const grandSub = round2(normalizedItems.reduce((s, item) => s + item.lineTotal, 0));
    const delivChg = round2(parsedDeliv);
    const netTotal = round2(grandSub + delivChg);
    const paidNum = round2(parsedPaid);
    const dueNum = round2(Math.max(0, netTotal - paidNum));

    // Execute atomic update with FOR UPDATE locks, net stock delta, party ledger & cashbook sync
    const updated = await prisma.$transaction(async (tx) => {
      const lockedPurchases = await tx.$queryRaw<
        Array<{
          id: bigint;
          purchase_id: string;
          supplier_id: bigint;
          due_amount: string | null;
          user_id: bigint;
        }>
      >`SELECT id, purchase_id, supplier_id, due_amount, user_id FROM purchases WHERE id = ${purchaseId} FOR UPDATE`;
      const existingPurchase = lockedPurchases[0];
      if (!existingPurchase) {
        throw new Error("NOT_FOUND");
      }

      const returnCount = await tx.purchase_returns.count({
        where: { purchase_id: purchaseId },
      });
      if (returnCount > 0) {
        throw new Error("HAS_RETURNS");
      }

      const oldDetails = await tx.purchase_order_details.findMany({
        where: { purchase_id: purchaseId },
      });

      // Compute old vs new quantities per product and process sorted ascending to prevent deadlocks
      const oldQtyByProd = new Map<bigint, number>();
      for (const od of oldDetails) {
        const q = round3(parseFloat(od.quantity || "0") || 0);
        oldQtyByProd.set(od.product_id, round3((oldQtyByProd.get(od.product_id) || 0) + q));
      }
      const newQtyByProd = new Map<bigint, { qty: number; costPrice: number }>();
      for (const ni of normalizedItems) {
        const prev = newQtyByProd.get(ni.productId);
        newQtyByProd.set(ni.productId, {
          qty: round3((prev?.qty || 0) + ni.qty),
          costPrice: ni.costPrice,
        });
      }

      const allProdIds = Array.from(new Set([...oldQtyByProd.keys(), ...newQtyByProd.keys()])).sort(
        (a, b) => (a < b ? -1 : a > b ? 1 : 0)
      );

      for (const pid of allProdIds) {
        const oldQ = oldQtyByProd.get(pid) || 0;
        const newEntry = newQtyByProd.get(pid);
        const newQ = newEntry?.qty || 0;
        const delta = round3(newQ - oldQ);

        if (delta > 0.0005) {
          await recordStockMovement(
            {
              productId: pid,
              movementType: "PURCHASE_INWARD",
              quantity: delta,
              unitPrice: newEntry?.costPrice || 0,
              referenceType: "PURCHASE",
              referenceId: purchaseId,
              referenceNo: existingPurchase.purchase_id,
              date: purDate,
              note: `Purchase Edit Inward #${existingPurchase.purchase_id}`,
              userId: authResult.user.id,
            },
            tx
          );
        } else if (delta < -0.0005) {
          await recordStockMovement(
            {
              productId: pid,
              movementType: "ADJUSTMENT",
              adjustmentDirection: "OUT",
              quantity: round3(Math.abs(delta)),
              unitPrice: newEntry?.costPrice || 0,
              referenceType: "PURCHASE",
              referenceId: purchaseId,
              referenceNo: existingPurchase.purchase_id,
              date: purDate,
              note: `Purchase Edit Outward #${existingPurchase.purchase_id}`,
              userId: authResult.user.id,
              allowNegativeStock: false,
            },
            tx
          );
        } else if (newEntry && newEntry.costPrice > 0) {
          // Lock product row and refresh cost price safely (excluding EGG_UNIFIED)
          const lockedProds = await tx.$queryRaw<
            Array<{ id: bigint; surface_finish: string | null }>
          >`SELECT id, surface_finish FROM products WHERE id = ${pid} FOR UPDATE`;
          const pRow = lockedProds[0];
          const sf = String(pRow?.surface_finish || "");
          if (pRow && sf !== "EGG_UNIFIED" && !sf.startsWith("EGG_GRADE:") && sf !== "EGG_BROKEN") {
            await tx.products.update({
              where: { id: pid },
              data: { cost_price: newEntry.costPrice.toFixed(2) },
            });
          }
        }
      }

      // 2. Sync supplier payable & party_ledger_entries via recordPartyTransaction (sorted locks)
      const oldDue = round2(parseFloat(existingPurchase.due_amount || "0") || 0);
      let newPayableAfter = 0;

      if (existingPurchase.supplier_id !== newSuppId) {
        const suppPair = [existingPurchase.supplier_id, newSuppId].sort((a, b) =>
          a < b ? -1 : a > b ? 1 : 0
        );
        for (const sid of suppPair) {
          await tx.$queryRaw`SELECT id FROM suppliers WHERE id = ${sid} FOR UPDATE`;
        }
        if (oldDue > 0) {
          await recordPartyTransaction(
            {
              partyType: "SUPPLIER",
              supplierId: existingPurchase.supplier_id,
              transactionType: "ADJUSTMENT",
              referenceType: "PURCHASE_EDIT",
              referenceId: purchaseId,
              referenceNo: existingPurchase.purchase_id,
              debit: oldDue,
              credit: 0,
              date: purDate,
              note: `Purchase #${existingPurchase.purchase_id} reassigned to another supplier`,
              userId: authResult.user.id,
            },
            tx
          );
        }
        const appliedRes = await recordPartyTransaction(
          {
            partyType: "SUPPLIER",
            supplierId: newSuppId,
            transactionType: "INVOICE",
            referenceType: "PURCHASE_EDIT",
            referenceId: purchaseId,
            referenceNo: existingPurchase.purchase_id,
            credit: dueNum,
            debit: 0,
            date: purDate,
            note: `Purchase #${existingPurchase.purchase_id} updated`,
            userId: authResult.user.id,
          },
          tx
        );
        newPayableAfter = appliedRes.newBalance;
      } else {
        const dueDelta = round2(dueNum - oldDue);
        if (dueDelta > 0) {
          const res = await recordPartyTransaction(
            {
              partyType: "SUPPLIER",
              supplierId: newSuppId,
              transactionType: "ADJUSTMENT",
              referenceType: "PURCHASE_EDIT",
              referenceId: purchaseId,
              referenceNo: existingPurchase.purchase_id,
              credit: dueDelta,
              debit: 0,
              date: purDate,
              note: `Purchase #${existingPurchase.purchase_id} due increased`,
              userId: authResult.user.id,
            },
            tx
          );
          newPayableAfter = res.newBalance;
        } else if (dueDelta < 0) {
          const res = await recordPartyTransaction(
            {
              partyType: "SUPPLIER",
              supplierId: newSuppId,
              transactionType: "ADJUSTMENT",
              referenceType: "PURCHASE_EDIT",
              referenceId: purchaseId,
              referenceNo: existingPurchase.purchase_id,
              debit: Math.abs(dueDelta),
              credit: 0,
              date: purDate,
              note: `Purchase #${existingPurchase.purchase_id} due reduced`,
              userId: authResult.user.id,
            },
            tx
          );
          newPayableAfter = res.newBalance;
        } else {
          const lockedSupps = await tx.$queryRaw<
            Array<{ purchase_payable_amount: string | null }>
          >`SELECT purchase_payable_amount FROM suppliers WHERE id = ${newSuppId} FOR UPDATE`;
          if (!lockedSupps[0]) {
            throw new Error("নির্বাচিত সরবরাহকারী পাওয়া যায়নি!");
          }
          newPayableAfter = round2(parseFloat(lockedSupps[0].purchase_payable_amount || "0") || 0);
        }
      }

      // 3. Update purchase master & details
      const updatedPur = await tx.purchases.update({
        where: { id: purchaseId },
        data: {
          supplier_id: newSuppId,
          referance_no: referance_no ? String(referance_no).trim() : null,
          grand_subtotal: grandSub.toFixed(2),
          delivery_charge: new Prisma.Decimal(delivChg.toFixed(2)),
          paid_amount: paidNum.toFixed(2),
          due_amount: dueNum.toFixed(2),
          purchase_payable_amount: newPayableAfter.toFixed(2),
          date: purDate,
        },
      });

      await tx.purchase_order_details.deleteMany({
        where: { purchase_id: purchaseId },
      });

      for (const item of normalizedItems) {
        await tx.purchase_order_details.create({
          data: {
            purchase_id: purchaseId,
            product_id: item.productId,
            quantity: item.qty.toFixed(3),
            cost_price: item.costPrice.toFixed(2),
            subtotal: item.lineTotal.toFixed(2),
            user_id: existingPurchase.user_id,
          },
        });
      }

      // 4. Sync purchase_payment_details (Decimal) & financial_transactions/financial_accounts
      await tx.purchase_payment_details.deleteMany({
        where: { purchases_id: purchaseId },
      });

      if (paidNum > 0) {
        await tx.purchase_payment_details.create({
          data: {
            purchases_id: purchaseId,
            paid_amount: new Prisma.Decimal(paidNum.toFixed(2)),
            payment_method: payment_method || "Cash",
            transaction_id: transaction_id || null,
            purchase_due_collection_date: purDate,
            payment_status: dueNum <= 0 ? "Paid" : "Partial",
            user_id: existingPurchase.user_id,
          },
        });
      }

      await reverseAndDeleteFinancialTransactions(tx, {
        reference_no: existingPurchase.purchase_id,
        reference_type: { in: ["PURCHASE_PAYMENT", "REFUND_RECEIVED"] },
      });

      if (paidNum > 0) {
        const finAcc = await getAccountByPaymentMethod(payment_method || "Cash", tx);
        if (!finAcc) {
          throw new Error("আর্থিক অ্যাকাউন্ট পাওয়া যায়নি!");
        }
        await recordFinancialTransaction(
          {
            accountId: finAcc.id,
            transactionType: "OUTFLOW",
            amount: paidNum,
            referenceType: "PURCHASE_PAYMENT",
            referenceId: purchaseId,
            referenceNo: existingPurchase.purchase_id,
            date: purDate,
            note: `Purchase Payment Updated #${existingPurchase.purchase_id} (${payment_method || "Cash"})`,
            userId: authResult.user.id,
            allowOverdraft: true,
          },
          tx
        );
      }

      return { id: updatedPur.id, purchaseNo: existingPurchase.purchase_id };
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "UPDATE",
        module: "Purchases",
        entityId: String(purchaseId),
        description: `Updated purchase invoice #${updated.purchaseNo}: Subtotal ৳${grandSub}, Paid ৳${paidNum}, Due ৳${dueNum}`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "ক্রয় ও স্টক ইন সফলভাবে আপডেট করা হয়েছে!",
      data: { id: Number(updated.id) },
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "";
    if (msg === "NOT_FOUND") {
      return NextResponse.json(
        { status: "fail", message: "ক্রয় মেমোটি পাওয়া যায়নি!" },
        { status: 404 }
      );
    }
    if (msg === "HAS_RETURNS") {
      return NextResponse.json(
        {
          status: "fail",
          message: "এই ক্রয়ের বিপরীতে পারচেজ রিটার্ন বিদ্যমান থাকায় এটি এডিট করা যাবে না!",
        },
        { status: 409 }
      );
    }
    if (msg.startsWith("Insufficient stock")) {
      return NextResponse.json({ status: "fail", message: msg }, { status: 409 });
    }
    console.error("Purchase PUT Error:", error);
    return NextResponse.json(
      { status: "fail", message: msg || "Failed to update purchase" },
      { status: 500 }
    );
  }
}
