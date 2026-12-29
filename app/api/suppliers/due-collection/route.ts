import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { recordActivity } from "@/lib/audit-service";
import {
  getAccountByPaymentMethod,
  parseFiniteNonNegative,
  parsePositiveIntId,
  recordFinancialTransaction,
  round2,
  toDhakaDateColumn,
} from "@/lib/financial-service";
import { allocatePaymentToSupplierPurchases } from "@/lib/party-ledger-service";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "suppliers" });
    if (authResult.errorResponse) return authResult.errorResponse;
    const userId = BigInt(authResult.user.id);

    const body = await req.json();
    const {
      supplier_id,
      paid_amount,
      discount_amount,
      payment_method,
      transaction_id,
      due_collection_date,
      purchase_id,
      note,
    } = body;

    const suppId = parsePositiveIntId(supplier_id);
    if (!suppId) {
      return NextResponse.json(
        { status: "fail", message: "Valid supplier ID is required" },
        { status: 400 }
      );
    }

    const parsedPaid = parseFiniteNonNegative(paid_amount, 0);
    const parsedDisc = parseFiniteNonNegative(discount_amount, 0);
    if (parsedPaid === null || parsedDisc === null) {
      return NextResponse.json(
        { status: "fail", message: "Paid and discount amounts must be non-negative finite numbers" },
        { status: 400 }
      );
    }

    const paidNum = round2(parsedPaid);
    const discNum = round2(parsedDisc);
    const deduction = round2(paidNum + discNum);
    if (deduction <= 0) {
      return NextResponse.json(
        { status: "fail", message: "Either paid amount or discount amount must be greater than zero" },
        { status: 400 }
      );
    }

    let targetPurchaseId: bigint | null = null;
    if (purchase_id !== undefined && purchase_id !== null && purchase_id !== "") {
      targetPurchaseId = parsePositiveIntId(purchase_id);
      if (!targetPurchaseId) {
        return NextResponse.json({ status: "fail", message: "Invalid purchase ID" }, { status: 400 });
      }
    }

    if (due_collection_date && isNaN(new Date(due_collection_date).getTime())) {
      return NextResponse.json({ status: "fail", message: "Invalid collection date" }, { status: 400 });
    }
    const colDate = toDhakaDateColumn(due_collection_date);

    const result = await prisma.$transaction(async (tx) => {
      // Lock supplier row FOR UPDATE before computing/updating balance
      const lockedSuppliers = await tx.$queryRaw<
        Array<{ id: bigint; name: string; company: string | null; purchase_payable_amount: string | null }>
      >`SELECT id, name, company, purchase_payable_amount FROM suppliers WHERE id = ${suppId} FOR UPDATE`;
      const supplier = lockedSuppliers[0];

      if (!supplier) {
        throw new Error("NOT_FOUND");
      }

      const currentDue = round2(parseFloat(supplier.purchase_payable_amount || "0") || 0);
      const newDue = round2(Math.max(0, currentDue - deduction));

      // 1. Create due collection record with clean 2-decimal snapshots
      const collection = await tx.supplier_due_collections.create({
        data: {
          supplier_id: suppId,
          paid_amount: paidNum.toFixed(2),
          discount_amount: discNum.toFixed(2),
          due_amount: newDue.toFixed(2),
          purchase_payable_amount: currentDue.toFixed(2),
          payment_method: payment_method || "Cash",
          transaction_id: transaction_id || null,
          payment_status: newDue <= 0 ? "Paid" : "Partial",
          due_collection_date: colDate,
          user_id: userId,
        },
      });

      // 2. Update supplier balance
      await tx.suppliers.update({
        where: { id: suppId },
        data: {
          purchase_payable_amount: newDue.toFixed(2),
        },
      });

      // 3. Allocate payment & discount FIFO across unpaid purchases
      const allocatedPurchaseNos = await allocatePaymentToSupplierPurchases(tx, {
        supplierId: suppId,
        paidAmount: paidNum,
        discountAmount: discNum,
        targetPurchaseId,
        newSupplierPayable: newDue,
        paymentMethod: payment_method,
        transactionId: transaction_id,
        collectionDate: colDate,
        userId,
      });

      // 4. Record Party Ledger Entry
      const purSuffix =
        allocatedPurchaseNos.length > 0 ? ` | ক্রয় মেমো: ${allocatedPurchaseNos.join(", ")}` : "";
      const ledgerNote =
        [
          `সরবরাহকারী বকেয়া পরিশোধ (${payment_method || "Cash"})`,
          discNum > 0 ? `ডিসকাউন্ট: ৳${discNum.toFixed(2)}` : "",
          note && String(note).trim() ? String(note).trim() : "",
        ]
          .filter(Boolean)
          .join(" | ") + purSuffix;

      await tx.party_ledger_entries.create({
        data: {
          party_type: "SUPPLIER",
          supplier_id: suppId,
          transaction_type: "PAYMENT",
          reference_type: "PURCHASE_PAYMENT",
          reference_id: collection.id,
          reference_no: transaction_id || `SUP-PAY-${collection.id}`,
          debit: new Prisma.Decimal(deduction.toFixed(2)),
          credit: new Prisma.Decimal("0.00"),
          balance: new Prisma.Decimal(newDue.toFixed(2)),
          date: colDate,
          note: ledgerNote,
          user_id: userId,
        },
      });

      // 5. Record Financial Account Outflow atomically inside the same transaction (no silent catch!)
      if (paidNum > 0) {
        const account = await getAccountByPaymentMethod(payment_method || "Cash", tx);
        if (!account) {
          throw new Error("পরিশোধের আর্থিক অ্যাকাউন্ট পাওয়া যায়নি");
        }
        await recordFinancialTransaction(
          {
            accountId: account.id,
            transactionType: "OUTFLOW",
            amount: paidNum,
            referenceType: "PURCHASE_PAYMENT",
            referenceId: collection.id,
            referenceNo: transaction_id || `SUP-PAY-${collection.id}`,
            date: colDate,
            note: `Supplier Due Payment to ${supplier.name || supplier.company}${purSuffix}`,
            userId,
            allowOverdraft: true,
          },
          tx
        );
      }

      return {
        collection,
        newDue,
        supplierName: supplier.name || supplier.company || `Supplier #${suppId}`,
        allocatedPurchaseNos,
      };
    });

    try {
      await recordActivity({
        req,
        userId: Number(userId),
        action: "DUE_COLLECTION",
        module: "Suppliers",
        entityId: String(result.collection.id),
        description: `Paid supplier due ৳ ${paidNum.toLocaleString()} (Discount: ৳ ${discNum.toLocaleString()}) to "${result.supplierName}". Remaining Payable: ৳ ${result.newDue.toLocaleString()}. Method: ${payment_method || "Cash"}.`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "Supplier due payment recorded successfully",
      new_due_amount: result.newDue,
      collection_id: Number(result.collection.id),
      allocated_purchases: result.allocatedPurchaseNos,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "";
    if (msg === "NOT_FOUND") {
      return NextResponse.json({ status: "fail", message: "Supplier not found" }, { status: 404 });
    }
    console.error("Supplier Due Collection Error:", error);
    return NextResponse.json(
      { status: "fail", message: msg || "Failed to record due payment" },
      { status: 500 }
    );
  }
}
