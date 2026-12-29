import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { parseFiniteNonNegative, parsePositiveIntId, round2 } from "@/lib/financial-service";
import { recordActivity } from "@/lib/audit-service";
import { getErrorMessage } from "@/lib/error-utils";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) return authResult.errorResponse;
    const { id } = await params;
    const prodId = parsePositiveIntId(id);
    if (!prodId) {
      return NextResponse.json({ status: "fail", message: "Invalid product ID" }, { status: 400 });
    }
    const product = await prisma.products.findUnique({
      where: { id: prodId },
      include: {
        categories: true,
        brands: true,
        units: true,
        sub_categories: true,
      },
    });

    if (!product) {
      return NextResponse.json({ status: "fail", message: "Product not found" }, { status: 404 });
    }

    return NextResponse.json({
      status: "success",
      data: {
        ...product,
        id: Number(product.id),
      },
    });
  } catch (error: unknown) {
    return NextResponse.json({ status: "fail", message: getErrorMessage(error) }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "stock" });
    if (authResult.errorResponse) return authResult.errorResponse;
    const userId = Number(authResult.user.id);
    const { id } = await params;
    const prodId = parsePositiveIntId(id);
    if (!prodId) {
      return NextResponse.json({ status: "fail", message: "Invalid product ID" }, { status: 400 });
    }
    const body = await req.json();

    if (body.product_name !== undefined && (typeof body.product_name !== "string" || !body.product_name.trim())) {
      return NextResponse.json({ status: "fail", message: "Product name cannot be empty" }, { status: 400 });
    }

    let costPriceStr: string | undefined;
    if (body.cost_price !== undefined && body.cost_price !== null && body.cost_price !== "") {
      const parsedCost = parseFiniteNonNegative(body.cost_price);
      if (parsedCost === null) {
        return NextResponse.json({ status: "fail", message: "Cost price must be a non-negative number" }, { status: 400 });
      }
      costPriceStr = String(round2(parsedCost));
    }

    let sellPriceStr: string | undefined;
    if (body.sell_price !== undefined && body.sell_price !== null && body.sell_price !== "") {
      const parsedSell = parseFiniteNonNegative(body.sell_price);
      if (parsedSell === null) {
        return NextResponse.json({ status: "fail", message: "Sell price must be a non-negative number" }, { status: 400 });
      }
      sellPriceStr = String(round2(parsedSell));
    }

    let quantityStr: string | undefined;
    if (body.quantity !== undefined && body.quantity !== null && body.quantity !== "") {
      const parsedQty = parseFiniteNonNegative(body.quantity);
      if (parsedQty === null) {
        return NextResponse.json({ status: "fail", message: "Quantity must be a non-negative number" }, { status: 400 });
      }
      quantityStr = String(Math.round((parsedQty + Number.EPSILON) * 1000) / 1000);
    }

    let parsedBrandId: bigint | undefined;
    if (body.brand_id !== undefined && body.brand_id !== null && body.brand_id !== "") {
      const bId = parsePositiveIntId(body.brand_id);
      if (!bId) return NextResponse.json({ status: "fail", message: "Invalid brand_id" }, { status: 400 });
      parsedBrandId = bId;
    }

    let parsedCategoryId: bigint | undefined;
    if (body.category_id !== undefined && body.category_id !== null && body.category_id !== "") {
      const cId = parsePositiveIntId(body.category_id);
      if (!cId) return NextResponse.json({ status: "fail", message: "Invalid category_id" }, { status: 400 });
      parsedCategoryId = cId;
    }

    let parsedSubCategoryId: bigint | null | undefined;
    if (body.sub_category_id !== undefined) {
      if (body.sub_category_id === null || body.sub_category_id === "") {
        parsedSubCategoryId = null;
      } else {
        const scId = parsePositiveIntId(body.sub_category_id);
        if (!scId) return NextResponse.json({ status: "fail", message: "Invalid sub_category_id" }, { status: 400 });
        parsedSubCategoryId = scId;
      }
    }

    let parsedUnitId: bigint | undefined;
    if (body.unit_id !== undefined && body.unit_id !== null && body.unit_id !== "") {
      const uId = parsePositiveIntId(body.unit_id);
      if (!uId) return NextResponse.json({ status: "fail", message: "Invalid unit_id" }, { status: 400 });
      parsedUnitId = uId;
    }

    const updated = await prisma.products.update({
      where: { id: prodId },
      data: {
        product_name: typeof body.product_name === "string" ? body.product_name.trim() : undefined,
        product_code: body.product_code !== undefined ? body.product_code : undefined,
        cost_price: costPriceStr,
        sell_price: sellPriceStr,
        quantity: quantityStr,
        tile_size: body.tile_size !== undefined ? (body.tile_size ? String(body.tile_size).trim() : null) : undefined,
        sqft_per_box: body.sqft_per_box !== undefined ? (body.sqft_per_box ? String(body.sqft_per_box).trim() : null) : undefined,
        pcs_per_box: body.pcs_per_box !== undefined ? (body.pcs_per_box ? String(body.pcs_per_box).trim() : null) : undefined,
        grade: body.grade !== undefined ? (body.grade ? String(body.grade).trim() : null) : undefined,
        surface_finish: body.surface_finish !== undefined ? (body.surface_finish ? String(body.surface_finish).trim() : null) : undefined,
        door_side: body.door_side !== undefined ? (body.door_side ? String(body.door_side).trim() : null) : undefined,
        brand_id: parsedBrandId,
        category_id: parsedCategoryId,
        sub_category_id: parsedSubCategoryId,
        unit_id: parsedUnitId,
        img_url: body.img_url !== undefined ? body.img_url : undefined,
        status: body.status !== undefined ? body.status : undefined,
      },
    });

    try {
      await recordActivity({
        req,
        userId,
        action: "UPDATE",
        module: "Products",
        entityId: String(updated.id),
        description: `Updated product "${updated.product_name}" (Code: ${updated.product_code || "-"}, Sell Price: ৳ ${updated.sell_price})`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "Product updated successfully",
      data: {
        ...updated,
        id: Number(updated.id),
        brand_id: Number(updated.brand_id),
        category_id: Number(updated.category_id),
        sub_category_id: updated.sub_category_id ? Number(updated.sub_category_id) : null,
        unit_id: updated.unit_id ? Number(updated.unit_id) : null,
        user_id: Number(updated.user_id),
      },
    });

  } catch (error: unknown) {
    return NextResponse.json({ status: "fail", message: getErrorMessage(error) }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth(req, {
      requiredRole: ["admin", "manager"],
      requiredPermission: "stock",
    });
    if (authResult.errorResponse) return authResult.errorResponse;
    const userId = Number(authResult.user.id);
    const { id } = await params;
    const prodId = parsePositiveIntId(id);
    if (!prodId) {
      return NextResponse.json({ status: "fail", message: "Invalid product ID" }, { status: 400 });
    }
    const { searchParams } = new URL(req.url);
    const unlinkOnly = searchParams.get("unlink_only") === "1";

    const [orderCount, purchaseCount, returnCount, challanCount] = await Promise.all([
      prisma.order_details.count({ where: { product_id: prodId } }),
      prisma.purchase_order_details.count({ where: { product_id: prodId } }),
      prisma.product_returns.count({ where: { product_id: prodId } }),
      prisma.challan_items.count({ where: { product_id: prodId } }),
    ]);

    const existingProduct = await prisma.products.findUnique({
      where: { id: prodId },
      select: { id: true, product_name: true, product_code: true },
    });

    if (orderCount > 0 || purchaseCount > 0 || returnCount > 0 || challanCount > 0) {
      if (unlinkOnly) {
        // Soft-remove from active products & unlink from shed stock while preserving past invoice references
        await prisma.products.update({
          where: { id: prodId },
          data: {
            status: "deleted",
            surface_finish: null,
            quantity: "0",
          },
        });
        return NextResponse.json({
          status: "success",
          message: "প্রোডাক্ট তালিকা থেকে সফলভাবে মুছে ফেলা হয়েছে",
        });
      }

      return NextResponse.json(
        {
          status: "fail",
          message: `এই পণ্যের সাথে পূর্বের লেনদেন যুক্ত থাকায় মুছে ফেলা সম্ভব নয় (${orderCount} বিক্রয়, ${purchaseCount} ক্রয়)।`,
        },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.stock_movements.deleteMany({ where: { product_id: prodId } });
      await tx.products.delete({ where: { id: prodId } });
    });

    try {
      await recordActivity({
        req,
        userId,
        action: "DELETE",
        module: "Products",
        entityId: String(prodId),
        description: `Deleted product "${existingProduct?.product_name || prodId}" (${existingProduct?.product_code || "-"})`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "Product deleted successfully",
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to delete product") },
      { status: 500 }
    );
  }
}
