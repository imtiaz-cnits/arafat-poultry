import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { recordReceiptVoucher } from "@/lib/accounting-service";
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
    const { customer_id, business_unit_id, amount, payment_method, reference_no, date, note } = body;

    const custId = parsePositiveIntId(customer_id);
    const parsedAmount = parseFinitePositive(amount);
    if (!custId || parsedAmount === null || !payment_method || !String(payment_method).trim()) {
      return NextResponse.json(
        { status: "fail", message: "গ্রাহক, সঠিক আদায়ের পরিমাণ এবং মাধ্যম প্রদান করা আবশ্যক" },
        { status: 400 }
      );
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

    const result = await recordReceiptVoucher({
      customerId: custId,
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
        action: "RECEIPT",
        module: "Accounting",
        description: `Receipt voucher (${result.voucherNo || "Voucher"}): ৳ ${amt.toLocaleString()} via ${payment_method} from customer #${custId} (${note || "Collection"})`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      data: result,
      message: "রিসিপ্ট ভাউচার সফলভাবে সম্পন্ন হয়েছে",
    });
  } catch (error: unknown) {
    console.error("Receipt Voucher POST Error:", error);
    return NextResponse.json(
      {
        status: "fail",
        message: error instanceof Error ? error.message : "Failed to record receipt voucher",
      },
      { status: 500 }
    );
  }
}
