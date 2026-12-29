import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { recordPaymentVoucher } from "@/lib/accounting-service";
import { recordActivity } from "@/lib/audit-service";
import { parseFinitePositive, parsePositiveIntId, round2 } from "@/lib/financial-service";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "reports" });
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const body = await req.json();
    const {
      voucher_type,
      supplier_id,
      expense_type_id,
      business_unit_id,
      amount,
      payment_method,
      reference_no,
      date,
      note,
    } = body;

    const parsedAmount = parseFinitePositive(amount);
    if (parsedAmount === null || !payment_method || !String(payment_method).trim()) {
      return NextResponse.json(
        { status: "fail", message: "পরিশোধের সঠিক টাকার পরিমাণ এবং মাধ্যম প্রদান করা আবশ্যক" },
        { status: 400 }
      );
    }

    const voucherTypeNormalized = voucher_type === "EXPENSE" ? "EXPENSE" : "SUPPLIER_PAYMENT";
    const parsedSuppId =
      supplier_id !== undefined && supplier_id !== null && supplier_id !== ""
        ? parsePositiveIntId(supplier_id)
        : null;
    if (supplier_id !== undefined && supplier_id !== null && supplier_id !== "" && !parsedSuppId) {
      return NextResponse.json({ status: "fail", message: "অবৈধ সরবরাহকারী আইডি" }, { status: 400 });
    }
    if (voucherTypeNormalized === "SUPPLIER_PAYMENT" && !parsedSuppId) {
      return NextResponse.json(
        { status: "fail", message: "সাপ্লায়ার পেমেন্ট ভাউচারের জন্য সরবরাহকারী নির্বাচন আবশ্যক" },
        { status: 400 }
      );
    }

    const parsedExpTypeId =
      expense_type_id !== undefined && expense_type_id !== null && expense_type_id !== ""
        ? parsePositiveIntId(expense_type_id)
        : null;
    if (
      expense_type_id !== undefined &&
      expense_type_id !== null &&
      expense_type_id !== "" &&
      !parsedExpTypeId
    ) {
      return NextResponse.json({ status: "fail", message: "অবৈধ খরচের ধরন আইডি" }, { status: 400 });
    }

    const parsedBuId =
      business_unit_id !== undefined && business_unit_id !== null && business_unit_id !== ""
        ? parsePositiveIntId(business_unit_id)
        : null;
    if (
      business_unit_id !== undefined &&
      business_unit_id !== null &&
      business_unit_id !== "" &&
      !parsedBuId
    ) {
      return NextResponse.json({ status: "fail", message: "অবৈধ বিজনেস ইউনিট আইডি" }, { status: 400 });
    }

    const amt = round2(parsedAmount);
    const parsedDate = date ? new Date(date) : new Date();
    if (isNaN(parsedDate.getTime())) {
      return NextResponse.json({ status: "fail", message: "অবৈধ তারিখ" }, { status: 400 });
    }

    const result = await recordPaymentVoucher({
      voucherType: voucherTypeNormalized,
      supplierId: parsedSuppId,
      expenseTypeId: parsedExpTypeId,
      businessUnitId: parsedBuId,
      amount: amt,
      paymentMethod: String(payment_method).trim(),
      referenceNo: reference_no ? String(reference_no).trim() : null,
      date: parsedDate,
      note,
      userId: authResult.user.id,
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "PAYMENT",
        module: "Accounting",
        description: `Payment voucher (${result.voucherNo || "Voucher"}): ৳ ${amt.toLocaleString()} via ${payment_method} (${note || voucherTypeNormalized})`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      data: result,
      message: "পেমেন্ট ভাউচার সফলভাবে সম্পন্ন হয়েছে",
    });
  } catch (error: unknown) {
    console.error("Payment Voucher POST Error:", error);
    return NextResponse.json(
      {
        status: "fail",
        message: error instanceof Error ? error.message : "Failed to record payment voucher",
      },
      { status: 500 }
    );
  }
}
