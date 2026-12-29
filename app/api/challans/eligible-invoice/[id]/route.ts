import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { parsePositiveIntId } from "@/lib/financial-service";
import { getErrorMessage } from "@/lib/error-utils";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "memo" });
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const { id } = await params;
    const orderId = parsePositiveIntId(id);
    if (!orderId) {
      return NextResponse.json({ status: "fail", message: "Invalid Invoice ID" }, { status: 400 });
    }

    const order = await prisma.orders.findUnique({
      where: { id: orderId },
      include: {
        customers: true,
        order_details: {
          include: {
            products: {
              include: {
                categories: true,
                units: true,
              },
            },
          },
        },
        challans: true,
      },
    });

    if (!order) {
      return NextResponse.json({ status: "fail", message: "Invoice not found" }, { status: 404 });
    }

    // Check real invoice line items (prioritize lines pending challan dispatch, else dispatchable invoiced lines)
    const dispatchableLines = order.order_details.filter(
      (line) => parseFloat(String(line.quantity || "0")) > 0
    );
    const pendingLines = dispatchableLines.filter(
      (line) => line.stock_lifecycle_state === "PENDING_CHALLAN"
    );
    const eligibleLines = pendingLines.length > 0 ? pendingLines : dispatchableLines;

    const existingChallan = order.challans;

    let isEligible = false;
    let reason = "";

    if (existingChallan) {
      isEligible = false;
      reason = `Challan already issued (${existingChallan.challan_no})`;
    } else if (order.challan_status === "DELIVERED") {
      isEligible = false;
      reason = "Invoice delivery already completed (Legacy or Fulfilled)";
    } else if (!order.customer_id) {
      isEligible = false;
      reason = "Walk-in order without a customer record cannot generate a Delivery Challan";
    } else if (eligibleLines.length === 0) {
      isEligible = false;
      reason = "No dispatchable items found in this invoice";
    } else {
      isEligible = true;
      reason =
        pendingLines.length > 0
          ? "Ready to generate delivery Challan and deduct stock"
          : "Ready to generate delivery Challan";
    }

    return NextResponse.json({
      status: "success",
      data: {
        order_id: Number(order.id),
        order_no: order.order_no,
        invoice_date: order.invoice_date,
        sub_total: Number(order.sub_total || 0),
        paid_amount: Number(order.paid_amount || 0),
        due_amount: Number(order.due_amount || 0),
        challan_status: order.challan_status,
        customer: {
          id: order.customers?.id ? Number(order.customers.id) : null,
          name: order.customers?.customer_name || "Walking Customer",
          mobile: order.customers?.mobile || "",
          address: order.customers?.address_details || "",
        },
        is_eligible: isEligible,
        eligibility_reason: reason,
        has_existing_challan: !!existingChallan,
        existing_challan: existingChallan
          ? {
              id: Number(existingChallan.id),
              challan_no: existingChallan.challan_no,
              challan_date: existingChallan.challan_date,
              status: existingChallan.status,
            }
          : null,
        tiles_items: eligibleLines.map((line) => ({
          order_detail_id: Number(line.id),
          product_id: Number(line.product_id),
          product_name: line.products.product_name,
          quantity: Number(line.quantity),
          unit: line.products.units?.unit_name || "Box",
          tile_size: line.products.tile_size || null,
          sqft_per_box: line.products.sqft_per_box ? Number(line.products.sqft_per_box) : null,
          pcs_per_box: line.products.pcs_per_box || null,
          grade: line.products.grade || null,
          surface_finish: line.products.surface_finish || null,
          stock_lifecycle_state: line.stock_lifecycle_state,
        })),
      },
    });
  } catch (error: unknown) {
    console.error("Eligible Invoice Check Error:", error);
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Eligibility check failed") },
      { status: 500 }
    );
  }
}
