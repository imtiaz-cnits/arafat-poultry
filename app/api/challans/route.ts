import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { getErrorMessage } from "@/lib/error-utils";
import { requireAuth } from "@/lib/auth";
import {
  getBangladeshDate,
  generateChallanNumber,
  lockProductsAscending,
} from "@/lib/challan-service";
import { parseFinitePositive, parsePositiveIntId } from "@/lib/financial-service";
import { recordStockMovement } from "@/lib/stock-service";
import { recordActivity } from "@/lib/audit-service";

export const dynamic = "force-dynamic";

// GET: List and filter saved Challans
export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "memo" });
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim().toLowerCase();
    const date = searchParams.get("date");
    const pageRaw = Number(searchParams.get("page") || "1");
    const limitRaw = Number(searchParams.get("limit") || "15");
    const page = Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1;
    const limit = Number.isInteger(limitRaw) && limitRaw >= 1 ? Math.min(limitRaw, 200) : 15;
    const skip = (page - 1) * limit;

    const where: Prisma.challansWhereInput = {};

    if (date) {
      const parsedDate = new Date(date);
      if (isNaN(parsedDate.getTime())) {
        return NextResponse.json(
          { status: "fail", message: "Invalid date filter" },
          { status: 400 }
        );
      }
      where.challan_date = parsedDate;
    }

    if (search) {
      where.OR = [
        { challan_no: { contains: search } },
        { orders: { order_no: { contains: search } } },
        { customers: { customer_name: { contains: search } } },
        { customers: { mobile: { contains: search } } },
        { driver_name: { contains: search } },
        { vehicle_no: { contains: search } },
      ];
    }

    const [total, challans] = await Promise.all([
      prisma.challans.count({ where }),
      prisma.challans.findMany({
        where,
        orderBy: { id: "desc" },
        skip,
        take: limit,
        include: {
          orders: {
            select: {
              id: true,
              order_no: true,
              sub_total: true,
              invoice_date: true,
            },
          },
          customers: {
            select: {
              id: true,
              customer_name: true,
              customer_id: true,
              mobile: true,
              address_details: true,
            },
          },
          users: {
            select: {
              id: true,
              name: true,
            },
          },
          challan_items: {
            include: {
              products: {
                select: {
                  tile_size: true,
                  sqft_per_box: true,
                  pcs_per_box: true,
                  grade: true,
                },
              },
            },
          },
        },
      }),
    ]);

    const formatted = challans.map((c) => ({
      id: Number(c.id),
      challan_no: c.challan_no,
      order_id: Number(c.order_id),
      order_no: c.orders?.order_no || `ORD-${c.order_id}`,
      invoice_date: c.orders?.invoice_date || null,
      challan_date: c.challan_date,
      customer_id: Number(c.customer_id),
      customer_name: c.customers?.customer_name || "N/A",
      customer_mobile: c.customers?.mobile || "",
      customer_address: c.customers?.address_details || "",
      delivery_address: c.delivery_address || c.customers?.address_details || "",
      driver_name: c.driver_name || "",
      driver_phone: c.driver_phone || "",
      vehicle_no: c.vehicle_no || "",
      status: c.status,
      note: c.note,
      created_by: c.users?.name || "System",
      created_at: c.created_at,
      total_items: c.challan_items.length,
      total_quantity: c.challan_items.reduce((acc, it) => acc + Number(it.quantity || 0), 0),
      items: c.challan_items.map((it) => ({
        id: Number(it.id),
        order_detail_id: it.order_detail_id ? Number(it.order_detail_id) : null,
        product_id: Number(it.product_id),
        product_name: it.product_name,
        product_code: it.product_code || "",
        quantity: Number(it.quantity),
        unit: it.unit || "Box",
        tile_size: it.products?.tile_size || null,
        sqft_per_box: it.products?.sqft_per_box ? Number(it.products.sqft_per_box) : null,
        pcs_per_box: it.products?.pcs_per_box || null,
        grade: it.products?.grade || null,
      })),
    }));

    return NextResponse.json({
      status: "success",
      pagination: {
        total,
        page,
        limit,
        total_pages: Math.ceil(total / limit),
      },
      data: formatted,
    });
  } catch (error: unknown) {
    console.error("Challans GET Error:", error);
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to load challans") },
      { status: 500 }
    );
  }
}

// POST: Atomically Generate Delivery Challan for Tiles lines & Deduct Stock
export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "memo" });
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }
    const userId = Number(authResult.user.id);

    const body = await req.json();
    const {
      order_id,
      challan_date,
      delivery_address,
      driver_name,
      driver_phone,
      vehicle_no,
      note,
    } = body;

    if (!order_id) {
      return NextResponse.json(
        { status: "fail", message: "Order ID is required to generate a Challan!" },
        { status: 400 }
      );
    }

    const orderIdBigInt = parsePositiveIntId(order_id);
    if (!orderIdBigInt) {
      return NextResponse.json(
        { status: "fail", message: "Valid Order ID is required to generate a Challan!" },
        { status: 400 }
      );
    }

    const bstDate = challan_date ? new Date(challan_date) : getBangladeshDate();
    if (isNaN(bstDate.getTime())) {
      return NextResponse.json(
        { status: "fail", message: "Invalid challan_date!" },
        { status: 400 }
      );
    }

    // Atomic transaction: Row locking, validation, Challan creation & stock deduction for pending lines
    const result = await prisma.$transaction(async (tx) => {
      // 1. Lock the order row to prevent concurrent duplicate Challan generations
      const lockedOrders = await tx.$queryRaw<
        Array<{ id: bigint; order_no: string | null; customer_id: bigint | null; challan_status: string | null }>
      >`SELECT id, order_no, customer_id, challan_status FROM orders WHERE id = ${orderIdBigInt} FOR UPDATE`;
      const order = lockedOrders[0];

      const makeHttpError = (message: string, statusCode: number) =>
        Object.assign(new Error(message), { statusCode });

      if (!order) {
        throw makeHttpError(`Order #${order_id} does not exist!`, 404);
      }

      if (!order.customer_id) {
        throw makeHttpError("Walk-in order without a customer cannot generate a Delivery Challan", 400);
      }

      // Check if Challan already exists or order already delivered
      const existingChallan = await tx.challans.findFirst({
        where: { order_id: orderIdBigInt },
        select: { id: true, challan_no: true },
      });

      if (existingChallan || order.challan_status === "DELIVERED") {
        const chlNo = existingChallan?.challan_no || "Already Issued";
        throw makeHttpError(`Delivery Challan (${chlNo}) has already been generated for this invoice!`, 409);
      }

      // 2. Fetch order lines (prefer PENDING_CHALLAN lines if present, otherwise dispatchable invoiced lines)
      const allLines = await tx.order_details.findMany({
        where: {
          order_id: orderIdBigInt,
        },
        include: {
          products: {
            include: {
              units: true,
            },
          },
        },
      });

      const pendingLines = allLines.filter(
        (line) =>
          line.stock_lifecycle_state === "PENDING_CHALLAN" &&
          parseFloat(String(line.quantity || "0")) > 0
      );
      const targetLines =
        pendingLines.length > 0
          ? pendingLines
          : allLines.filter((line) => parseFloat(String(line.quantity || "0")) > 0);

      if (targetLines.length === 0) {
        throw makeHttpError("This invoice has no dispatchable items to generate a delivery Challan!", 400);
      }

      // 3. Lock all affected product rows in ascending ID order
      const productIds = targetLines.map((line) => Number(line.product_id));
      await lockProductsAscending(productIds, tx);

      // 4. Validate requested item quantities & physical stock for PENDING_CHALLAN lines
      interface ChallanCustomItem {
        order_detail_id?: number | string;
        quantity?: number | string;
      }
      const customItems: ChallanCustomItem[] | null = Array.isArray(body.items) ? body.items : null;
      const dispatchQuantities = new Map<bigint, number>();

      for (const line of targetLines) {
        const lineQty = parseFloat(String(line.quantity || "0"));
        const lineCustom = customItems?.find(
          (ci) => Number(ci.order_detail_id) === Number(line.id)
        );

        let requiredQty = lineQty;
        if (lineCustom && lineCustom.quantity !== undefined) {
          const parsedQty = parseFinitePositive(lineCustom.quantity);
          if (parsedQty === null || parsedQty > lineQty) {
            const prodName = line.products?.product_name || `Product #${line.product_id}`;
            throw makeHttpError(
              `Invalid challan quantity for "${prodName}". Must be > 0 and at most invoiced quantity (${lineQty}).`,
              400
            );
          }
          requiredQty = Math.round((parsedQty + Number.EPSILON) * 1000) / 1000;
        }
        dispatchQuantities.set(line.id, requiredQty);

        if (line.stock_lifecycle_state === "PENDING_CHALLAN") {
          const lockedProd = await tx.$queryRaw<
            Array<{ id: bigint; product_name: string | null; quantity: string | null }>
          >`SELECT id, product_name, quantity FROM products WHERE id = ${BigInt(line.product_id)}`;
          const currentProd = lockedProd[0];
          const physicalStock = parseFloat(currentProd?.quantity || "0") || 0;
          if (physicalStock < requiredQty) {
            const prodName = currentProd?.product_name || `Product #${line.product_id}`;
            throw makeHttpError(
              `Insufficient physical warehouse stock to dispatch "${prodName}". Current In-Stock: ${physicalStock}, Required for Delivery: ${requiredQty}`,
              400
            );
          }
        }
      }

      // 5. Generate unique Challan number and create challans record
      const challanNumber = generateChallanNumber();

      const newChallan = await tx.challans.create({
        data: {
          challan_no: challanNumber,
          order_id: orderIdBigInt,
          customer_id: BigInt(order.customer_id),
          challan_date: bstDate,
          delivery_address: delivery_address ? String(delivery_address).trim() : null,
          driver_name: driver_name ? String(driver_name).trim() : null,
          driver_phone: driver_phone ? String(driver_phone).trim() : null,
          vehicle_no: vehicle_no ? String(vehicle_no).trim() : null,
          status: "DELIVERED",
          note: note ? String(note).trim() : null,
          user_id: BigInt(userId),
        },
      });

      // 6. Snapshot items into challan_items and deduct warehouse stock ONLY for PENDING_CHALLAN lines
      for (const line of targetLines) {
        const prod = line.products;
        const requiredQty = dispatchQuantities.get(line.id) || parseFloat(String(line.quantity || "0"));

        let primaryCode = "";
        if (prod.product_code) {
          try {
            const parsed = Array.isArray(prod.product_code)
              ? prod.product_code
              : JSON.parse(String(prod.product_code));
            primaryCode = Array.isArray(parsed) ? parsed[0] || "" : String(parsed);
          } catch {
            primaryCode = String(prod.product_code);
          }
        }

        // Create snapshot item
        await tx.challan_items.create({
          data: {
            challan_id: newChallan.id,
            order_detail_id: line.id,
            product_id: line.product_id,
            product_name: prod.product_name,
            product_code: primaryCode || null,
            quantity: requiredQty,
            unit: prod.units?.unit_name || "Pcs",
          },
        });

        if (line.stock_lifecycle_state === "PENDING_CHALLAN") {
          await recordStockMovement(
            {
              productId: line.product_id,
              movementType: "SALE_OUTWARD",
              quantity: requiredQty,
              unitPrice: parseFloat(String(line.selling_price || line.price || "0")) || 0,
              referenceType: "ORDER",
              referenceId: orderIdBigInt,
              referenceNo: challanNumber,
              date: bstDate,
              note: `Challan Delivery #${challanNumber} for Order #${order.order_no || order.id}`,
              userId,
            },
            tx
          );

          await tx.order_details.update({
            where: { id: line.id },
            data: { stock_lifecycle_state: "DEDUCTED_AT_CHALLAN" },
          });
        }
      }

      // 7. Update parent invoice challan_status to DELIVERED
      await tx.orders.update({
        where: { id: orderIdBigInt },
        data: { challan_status: "DELIVERED" },
      });

      return newChallan;
    });

    try {
      await recordActivity({
        req,
        userId,
        action: "CREATE",
        module: "Challans",
        entityId: String(result.id),
        description: `Generated delivery challan "${result.challan_no}" for order #${order_id}`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "Delivery Challan generated successfully and stock deducted",
      challan_id: Number(result.id),
      challan_no: result.challan_no,
    });
  } catch (error: unknown) {
    console.error("Challan Generation Error:", error);
    const maybeStatus =
      error && typeof error === "object" && "statusCode" in error
        ? (error as { statusCode?: unknown }).statusCode
        : undefined;
    const statusCode = typeof maybeStatus === "number" ? maybeStatus : 500;
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Challan generation failed") },
      { status: statusCode }
    );
  }
}
