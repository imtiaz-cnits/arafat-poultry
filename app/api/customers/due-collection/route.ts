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
import { allocatePaymentToCustomerOrders } from "@/lib/party-ledger-service";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "customers" });
    if (authResult.errorResponse) return authResult.errorResponse;
    const userId = BigInt(authResult.user.id);

    const body = await req.json();
    const {
      customer_id,
      paid_amount,
      discount_amount,
      payment_method,
      transaction_id,
      order_id,
      note,
    } = body;

    const custId = parsePositiveIntId(customer_id);
    if (!custId) {
      return NextResponse.json(
        { status: "fail", message: "Valid customer ID is required!" },
        { status: 400 }
      );
    }

    const parsedPaid = parseFiniteNonNegative(paid_amount, 0);
    const parsedDisc = parseFiniteNonNegative(discount_amount, 0);
    if (parsedPaid === null || parsedDisc === null) {
      return NextResponse.json(
        { status: "fail", message: "Paid and discount amounts must be non-negative finite numbers!" },
        { status: 400 }
      );
    }

    const paidNum = round2(parsedPaid);
    const discNum = round2(parsedDisc);
    const totalDeduction = round2(paidNum + discNum);
    if (totalDeduction <= 0) {
      return NextResponse.json(
        { status: "fail", message: "Either paid amount or discount amount must be greater than zero!" },
        { status: 400 }
      );
    }

    let targetOrderId: bigint | null = null;
    if (order_id !== undefined && order_id !== null && order_id !== "") {
      targetOrderId = parsePositiveIntId(order_id);
      if (!targetOrderId) {
        return NextResponse.json({ status: "fail", message: "Invalid order ID!" }, { status: 400 });
      }
    }

    if (body.due_collection_date && isNaN(new Date(body.due_collection_date).getTime())) {
      return NextResponse.json({ status: "fail", message: "Invalid collection date!" }, { status: 400 });
    }
    const colDate = toDhakaDateColumn(body.due_collection_date);

    const result = await prisma.$transaction(async (tx) => {
      // Lock customer row FOR UPDATE before reading/updating balance
      const lockedCustomers = await tx.$queryRaw<
        Array<{
          id: bigint;
          customer_id: string | null;
          customer_name: string;
          previous_due_amount: string | null;
        }>
      >`SELECT id, customer_id, customer_name, previous_due_amount FROM customers WHERE id = ${custId} FOR UPDATE`;
      const customer = lockedCustomers[0];

      if (!customer) {
        throw new Error("NOT_FOUND");
      }

      const prevDue = round2(parseFloat(customer.previous_due_amount || "0") || 0);
      const newCustomerDue = round2(Math.max(0, prevDue - totalDeduction));

      // 1. Update customer previous due amount
      await tx.customers.update({
        where: { id: custId },
        data: {
          previous_due_amount: newCustomerDue.toFixed(2),
        },
      });

      // 2. Create customer_payment_details record with clean 2-decimal snapshots
      const paymentDetail = await tx.customer_payment_details.create({
        data: {
          customer_id: custId,
          paid_amount: paidNum.toFixed(2),
          discount_amount: discNum.toFixed(2),
          due_amount: newCustomerDue.toFixed(2),
          previous_due_amount: prevDue.toFixed(2),
          payment_method: payment_method || "Cash",
          transaction_id: transaction_id || null,
          payment_status: newCustomerDue <= 0 ? "Paid" : "Partial",
          due_collection_date: colDate,
          user_id: userId,
        },
      });

      // 3. Allocate payment & discount FIFO across unpaid orders
      const allocatedInvoiceNos = await allocatePaymentToCustomerOrders(tx, {
        customerId: custId,
        paidAmount: paidNum,
        discountAmount: discNum,
        targetOrderId,
        newCustomerDue,
        paymentMethod: payment_method,
        transactionId: transaction_id,
        collectionDate: colDate,
        userId,
      });

      // 4. Record Party Ledger Entry
      const invSuffix = allocatedInvoiceNos.length > 0 ? ` | ইনভয়েস: ${allocatedInvoiceNos.join(", ")}` : "";
      const ledgerNote =
        [
          `বকেয়া আদায় (${payment_method || "Cash"})`,
          discNum > 0 ? `ডিসকাউন্ট: ৳${discNum.toFixed(2)}` : "",
          note && String(note).trim() ? String(note).trim() : "",
        ]
          .filter(Boolean)
          .join(" | ") + invSuffix;

      await tx.party_ledger_entries.create({
        data: {
          party_type: "CUSTOMER",
          customer_id: custId,
          transaction_type: "PAYMENT",
          reference_type: "DUE_COLLECTION",
          reference_id: paymentDetail.id,
          reference_no: transaction_id || `DUE-${paymentDetail.id}`,
          debit: new Prisma.Decimal("0.00"),
          credit: new Prisma.Decimal(totalDeduction.toFixed(2)),
          balance: new Prisma.Decimal(newCustomerDue.toFixed(2)),
          date: colDate,
          note: ledgerNote,
          user_id: userId,
        },
      });

      // 5. Record Financial Account Inflow strictly inside the same transaction (no silent catch!)
      if (paidNum > 0) {
        const account = await getAccountByPaymentMethod(payment_method || "Cash", tx);
        if (!account) {
          throw new Error("জমার আর্থিক অ্যাকাউন্ট পাওয়া যায়নি");
        }
        await recordFinancialTransaction(
          {
            accountId: account.id,
            transactionType: "INFLOW",
            amount: paidNum,
            referenceType: "DUE_COLLECTION",
            referenceId: paymentDetail.id,
            referenceNo: transaction_id || `DUE-${paymentDetail.id}`,
            date: colDate,
            note: `Customer Due Collection from ${customer.customer_name}${invSuffix}`,
            userId,
          },
          tx
        );
      }

      return {
        newCustomerDue,
        customerName: customer.customer_name,
        customerCode: customer.customer_id,
        allocatedInvoiceNos,
      };
    });

    try {
      await recordActivity({
        req,
        userId: Number(userId),
        action: "DUE_COLLECTION",
        module: "Customers & Dues",
        entityId: String(customer_id),
        description: `Collected customer due: ৳ ${paidNum.toLocaleString()} (Discount: ৳ ${discNum.toLocaleString()}) from "${result.customerName}" (${result.customerCode}). Remaining Due: ৳ ${result.newCustomerDue}. Method: ${payment_method || "Cash"}.`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "Customer due payment collected successfully!",
      new_due_amount: result.newCustomerDue,
      allocated_invoices: result.allocatedInvoiceNos,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "";
    if (msg === "NOT_FOUND") {
      return NextResponse.json({ status: "fail", message: "Customer not found" }, { status: 404 });
    }
    console.error("Customer Due Collection Error:", error);
    return NextResponse.json(
      { status: "fail", message: msg || "Failed to collect due" },
      { status: 500 }
    );
  }
}
