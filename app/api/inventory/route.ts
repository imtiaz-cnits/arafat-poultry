import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { recordStockMovement, StockMovementType } from "@/lib/stock-service";
import {
  convertEggUnits,
  convertFeedBagsToKg,
  getConfiguredEggTrayCapacity,
} from "@/lib/unit-service";
import {
  parseFiniteNonNegative,
  parsePositiveIntId,
  round2,
  toDhakaDateColumn,
} from "@/lib/financial-service";
import { recordActivity } from "@/lib/audit-service";

export const dynamic = "force-dynamic";

function round3(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

// GET: Inventory Analytics and Stock List
export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) return authResult.errorResponse;
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim().toLowerCase();
    const filter = searchParams.get("filter"); // 'all', 'low', 'out'
    const categoryId = searchParams.get("category_id");

    const where: Prisma.productsWhereInput = {
      status: { not: "deleted" },
    };
    if (categoryId && categoryId !== "all") {
      const parsedCatId = parsePositiveIntId(categoryId);
      if (!parsedCatId) {
        return NextResponse.json({ status: "fail", message: "Invalid category ID" }, { status: 400 });
      }
      where.category_id = parsedCatId;
    }

    const configuredEggTrayCap = await getConfiguredEggTrayCapacity();
    const products = await prisma.products.findMany({
      where,
      orderBy: { id: "desc" },
      include: {
        categories: true,
        brands: true,
        units: true,
        feed_products: {
          select: { bag_weight_kg: true },
        },
      },
    });

    let totalStockUnits = 0;
    let totalCostValuation = 0;
    let totalRetailValuation = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;

    const pendingChallanItems = await prisma.order_details.findMany({
      where: { stock_lifecycle_state: "PENDING_CHALLAN" },
      select: { product_id: true, quantity: true },
    });
    const reservedMap = new Map<string, number>();
    for (const item of pendingChallanItems) {
      const pid = item.product_id.toString();
      const q = parseFloat(item.quantity || "0") || 0;
      reservedMap.set(pid, round3((reservedMap.get(pid) || 0) + q));
    }

    const formatted = products.map((p) => {
      const qty = round3(parseFloat(p.quantity || "0") || 0);
      const cost = round2(parseFloat(p.cost_price || "0") || 0);
      const sell = round2(parseFloat(p.sell_price || "0") || 0);
      const totalCost = round2(qty * cost);
      const totalRetail = round2(qty * sell);
      const reservedQty = reservedMap.get(p.id.toString()) || 0;
      const availableQty = round3(Math.max(0, qty - reservedQty));

      totalStockUnits = round3(totalStockUnits + qty);
      totalCostValuation = round2(totalCostValuation + totalCost);
      totalRetailValuation = round2(totalRetailValuation + totalRetail);

      if (availableQty <= 0) {
        outOfStockCount++;
      } else if (availableQty <= 10) {
        lowStockCount++;
      }

      let codes: string[] = [];
      if (p.product_code) {
        try {
          codes = Array.isArray(p.product_code)
            ? p.product_code
            : JSON.parse(String(p.product_code));
        } catch {
          codes = [String(p.product_code)];
        }
      }

      const catName = p.categories?.category_name || "";
      const catLower = catName.toLowerCase();
      const isEgg = catLower.includes("egg") || catName.includes("ডিম");
      const isFeed = catLower.includes("feed") || catName.includes("ফিড");
      const isFish = catLower.includes("fish") || catLower.includes("aqua") || catName.includes("মাছ");

      let unitBreakdown: Record<string, unknown> | null = null;
      if (isEgg) {
        const eggUnits = convertEggUnits(qty, "piece", configuredEggTrayCap);
        unitBreakdown = {
          type: "EGG",
          tray_capacity: configuredEggTrayCap,
          trays: eggUnits.trays,
          dozens: eggUnits.dozens,
          halis: eggUnits.halis,
          pieces: eggUnits.pieces,
          formatted: `${eggUnits.trays} খাঁচি (${eggUnits.pieces} পিস)`,
        };
      } else if (isFeed) {
        const bagWeightKg = Number(p.feed_products?.bag_weight_kg || 50) || 50;
        const totalKg = round2(convertFeedBagsToKg(qty, bagWeightKg));
        unitBreakdown = {
          type: "FEED",
          bags: qty,
          bag_weight_kg: bagWeightKg,
          total_kg: totalKg,
          formatted: `${qty} বস্তা (${totalKg.toLocaleString()} কেজি)`,
        };
      } else if (isFish) {
        unitBreakdown = {
          type: "FISH",
          total_kg: qty,
          formatted: `${qty.toLocaleString()} কেজি`,
        };
      }

      return {
        id: Number(p.id),
        name: p.product_name,
        primary_code: codes[0] || "",
        category: p.categories?.category_name || "N/A",
        category_id: p.category_id ? Number(p.category_id) : null,
        brand: p.brands?.name || "N/A",
        unit: p.units?.unit_name || "Pcs",
        quantity: qty,
        reserved_quantity: reservedQty,
        available_quantity: availableQty,
        cost_price: cost,
        sell_price: sell,
        total_cost_value: totalCost,
        total_retail_value: totalRetail,
        unit_breakdown: unitBreakdown,
        stock_status: availableQty <= 0 ? "Out of Stock" : availableQty <= 10 ? "Low Stock" : "In Stock",
      };
    });

    let filteredList = formatted;
    if (filter === "low") {
      filteredList = filteredList.filter((p) => p.available_quantity > 0 && p.available_quantity <= 10);
    } else if (filter === "out") {
      filteredList = filteredList.filter((p) => p.available_quantity <= 0);
    }

    if (search) {
      filteredList = filteredList.filter(
        (p) =>
          p.name.toLowerCase().includes(search) ||
          p.primary_code.toLowerCase().includes(search) ||
          p.category.toLowerCase().includes(search) ||
          p.brand.toLowerCase().includes(search)
      );
    }

    return NextResponse.json({
      status: "success",
      summary: {
        total_products: products.length,
        total_stock_units: totalStockUnits,
        total_cost_valuation: totalCostValuation,
        total_retail_valuation: totalRetailValuation,
        potential_profit: round2(Math.max(0, totalRetailValuation - totalCostValuation)),
        low_stock_count: lowStockCount,
        out_of_stock_count: outOfStockCount,
      },
      data: filteredList,
    });
  } catch (error: unknown) {
    console.error("Inventory GET Error:", error);
    return NextResponse.json(
      {
        status: "fail",
        message: error instanceof Error ? error.message : "Failed to load inventory",
      },
      { status: 500 }
    );
  }
}

// POST: Manual Stock Adjustment (recount / damage / adjustment)
export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "stock" });
    if (authResult.errorResponse) return authResult.errorResponse;
    const userId = Number(authResult.user.id);

    const body = await req.json();
    const { product_id, new_quantity, reason } = body;

    const prodId = parsePositiveIntId(product_id);
    const parsedTargetQty = parseFiniteNonNegative(new_quantity);
    if (!prodId || parsedTargetQty === null) {
      return NextResponse.json(
        { status: "fail", message: "Valid product ID and non-negative quantity are required" },
        { status: 400 }
      );
    }
    const targetQty = round3(parsedTargetQty);

    const result = await prisma.$transaction(async (tx) => {
      // 1. Acquire FOR UPDATE lock BEFORE reading quantity and calculating delta (eliminates TOCTOU)
      const lockedProducts = await tx.$queryRaw<
        Array<{
          id: bigint;
          product_name: string;
          quantity: string | null;
          cost_price: string | null;
          sell_price: string | null;
          status: string | null;
        }>
      >`SELECT id, product_name, quantity, cost_price, sell_price, status FROM products WHERE id = ${prodId} FOR UPDATE`;
      const product = lockedProducts[0];

      if (!product || product.status === "deleted") {
        throw new Error("NOT_FOUND");
      }

      const currentQty = round3(parseFloat(product.quantity || "0") || 0);
      const delta = round3(targetQty - currentQty);

      if (Math.abs(delta) < 0.0005) {
        return { product, delta: 0, newQty: currentQty };
      }

      const reasonStr = reason ? String(reason).trim() : "";
      const isDamage =
        Boolean(reasonStr) &&
        (reasonStr.toLowerCase().includes("damage") ||
          reasonStr.toLowerCase().includes("broken") ||
          reasonStr.toLowerCase().includes("loss") ||
          reasonStr.includes("নষ্ট") ||
          reasonStr.includes("ভাঙা") ||
          reasonStr.includes("অপচয়") ||
          reasonStr.includes("অপচয়"));

      const isOutward = delta < 0;
      const movementType: StockMovementType =
        isOutward && isDamage ? "DAMAGE_LOSS" : "ADJUSTMENT";

      const moveRes = await recordStockMovement(
        {
          productId: prodId,
          movementType,
          adjustmentDirection: isOutward ? "OUT" : "IN",
          quantity: round3(Math.abs(delta)),
          unitPrice: round2(parseFloat(product.cost_price || product.sell_price || "0") || 0),
          referenceType: "ADJUSTMENT",
          referenceId: null,
          referenceNo: `ADJ-${Date.now().toString().slice(-6)}`,
          date: toDhakaDateColumn(new Date()),
          note: reasonStr || `Manual Stock Adjustment: ${currentQty} -> ${targetQty}`,
          userId,
          allowNegativeStock: false,
        },
        tx
      );

      return { product, delta, newQty: moveRes.newStock };
    });

    try {
      await recordActivity({
        req,
        userId,
        action: "ADJUST",
        module: "Inventory & Stock",
        entityId: String(result.product.id),
        description: `Manual stock adjustment for "${result.product.product_name}": New quantity ${result.newQty} (Change: ${result.delta > 0 ? `+${result.delta}` : result.delta}, Reason: ${reason || "Adjustment"})`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: `Stock updated for ${result.product.product_name} (${reason || "Physical Adjustment"})`,
      new_quantity: result.newQty,
      delta: result.delta,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "";
    if (msg === "NOT_FOUND") {
      return NextResponse.json({ status: "fail", message: "Product not found" }, { status: 404 });
    }
    console.error("Stock Adjustment Error:", error);
    return NextResponse.json(
      { status: "fail", message: msg || "Stock adjustment failed" },
      { status: 500 }
    );
  }
}
