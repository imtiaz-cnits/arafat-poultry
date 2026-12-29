import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { isAdminRole } from "@/lib/roles";
import { round2 } from "@/lib/financial-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) return authResult.errorResponse;
    const perms = (authResult.user.permissions || {}) as Record<string, boolean>;
    if (!isAdminRole(authResult.user.role) && !perms.memo && !perms["sales-portal"]) {
      return NextResponse.json(
        { status: "fail", message: "Forbidden: Missing memo or sales-portal permission." },
        { status: 403 }
      );
    }
    const { searchParams } = new URL(req.url);
    const invoiceId = searchParams.get("id")?.trim();

    if (invoiceId && !/^\d+$/.test(invoiceId)) {
      return NextResponse.json(
        { status: "error", message: "Invalid invoice ID" },
        { status: 400 }
      );
    }

    const orderInclude = {
      customers: true,
      users: true,
      order_details: {
        include: {
          products: true,
        },
      },
      order_payment_details: {
        orderBy: { id: "desc" as const },
        take: 1,
      },
    };

    const order = invoiceId
      ? await prisma.orders.findUnique({
          where: { id: BigInt(invoiceId) },
          include: orderInclude,
        })
      : await prisma.orders.findFirst({
          orderBy: { id: "desc" },
          include: orderInclude,
        });

    if (!order) {
      return NextResponse.json({ status: "error", message: "Order not found" }, { status: 404 });
    }

    const customer = order.customers || {
      customer_name: "Walking Customer",
      mobile: "N/A",
      address_details: "Counter",
      previous_due_amount: "0",
    };

    const orderDue = round2(Math.max(0, Number(order.due_amount || 0)));
    // Registered customer balance (customers.previous_due_amount) is the single source of truth
    // and already includes this order's remaining due_amount when open. Never double-count or mix walk-in orders.
    const actualPreviousDue = order.customer_id
      ? round2(Math.max(0, (parseFloat(String(customer.previous_due_amount || "0")) || 0) - orderDue))
      : 0;

    const latestPayment = order.order_payment_details?.[0];

    const details = order.order_details.map((d) => {
      const qty = parseFloat(String(d.quantity || "0")) || 0;
      const price = round2(parseFloat(String(d.selling_price || d.price || "0")) || 0);
      const name = d.products?.product_name || "N/A";

      return {
        product_name: name,
        tile_size: d.products?.tile_size || null,
        grade: d.products?.grade || null,
        surface_finish: d.products?.surface_finish || null,
        sqft_per_box: d.products?.sqft_per_box ? parseFloat(String(d.products.sqft_per_box)) : null,
        quantity: qty,
        price,
        total: round2(price * qty),
      };
    });

    const rows = {
      id: Number(order.id),
      order_no: order.order_no,
      invoice_date: order.invoice_date
        ? new Date(order.invoice_date).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" })
        : new Date(order.created_at).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" }),
      order_note: order.order_note,
      sub_total: round2(Number(order.sub_total || 0)),
      discount_amount: round2(Number(order.discount_amount || 0)),
      delivery_charge: round2(Number(order.delivery_charge || 0)),
      return_adjustment_amount: round2(Number(order.return_adjustment_amount || 0)),
      paid_amount: round2(Number(order.paid_amount || 0)),
      due_amount: orderDue,
      previous_due_amount: actualPreviousDue,
      payment_method: latestPayment?.payment_method || "Cash",
      transaction_id: latestPayment?.transaction_id || null,
      customer: {
        customer_name: customer.customer_name,
        mobile: customer.mobile,
        address_details: customer.address_details || ("address" in customer ? customer.address : "") || "",
      },
      cashier: order.users?.name || "Admin",
      details,
    };

    return NextResponse.json({ status: "success", rows });
  } catch (error: unknown) {
    console.error("Print Receipt Error:", error);
    return NextResponse.json(
      { status: "error", message: error instanceof Error ? error.message : "Failed to load receipt" },
      { status: 500 }
    );
  }
}
