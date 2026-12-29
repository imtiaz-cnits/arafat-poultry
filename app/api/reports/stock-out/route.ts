import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { getErrorMessage } from "@/lib/error-utils";

export const dynamic = "force-dynamic";

function formatProductCode(rawCode: unknown): string {
  if (rawCode === null || rawCode === undefined) return "";
  if (Array.isArray(rawCode)) {
    return rawCode
      .map((item) => String(item ?? "").trim())
      .filter(Boolean)
      .join(", ");
  }
  if (typeof rawCode === "string") {
    const trimmed = rawCode.trim();
    if (!trimmed) return "";
    if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
      try {
        const parsed = JSON.parse(trimmed);
        return formatProductCode(parsed);
      } catch {
        return trimmed;
      }
    }
    return trimmed;
  }
  if (typeof rawCode === "object") {
    try {
      return Object.values(rawCode as Record<string, unknown>)
        .map((val) => String(val ?? "").trim())
        .filter(Boolean)
        .join(", ");
    } catch {
      return String(rawCode);
    }
  }
  return String(rawCode);
}

export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "reports" });
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const { searchParams } = new URL(req.url);
    const filter = searchParams.get("filter") || "all"; // all, out_of_stock, low_stock, critical
    const search = searchParams.get("search")?.trim().toLowerCase();

    // 1. Fetch all active/non-deleted products with category and brand
    const products = await prisma.products.findMany({
      where: {
        status: { not: "deleted" },
      },
      orderBy: { id: "desc" },
      include: {
        categories: { select: { category_name: true } },
        brands: { select: { name: true } },
        units: { select: { unit_name: true } },
      },
    });

    let outOfStockCount = 0;
    let lowStockCount = 0;
    let healthyStockCount = 0;
    let estimatedRestockCost = 0;

    const formattedProducts = products.map((p) => {
      const stock = parseFloat(String(p.quantity || 0)) || 0;
      const cost = parseFloat(String(p.cost_price || 0)) || 0;
      const price = parseFloat(String(p.sell_price || 0)) || 0;

      let stockStatus: "out_of_stock" | "low_stock" | "healthy" = "healthy";

      if (stock <= 0) {
        stockStatus = "out_of_stock";
        outOfStockCount += 1;
        // Estimated restock for 10 units
        estimatedRestockCost += cost * 10;
      } else if (stock <= 5) {
        stockStatus = "low_stock";
        lowStockCount += 1;
        estimatedRestockCost += cost * (10 - stock);
      } else {
        healthyStockCount += 1;
      }

      return {
        id: Number(p.id),
        product_name: p.product_name,
        product_code: formatProductCode(p.product_code),
        category: p.categories?.category_name || "Uncategorized",
        brand: p.brands?.name || "General",
        unit: p.units?.unit_name || "Pcs",
        stock,
        product_cost: cost,
        price,
        status: stockStatus,
      };
    });

    // 2. Fetch Best Selling Fast-Movers via MySQL aggregation (avoids scanning full order_details in JS)
    const rawFastMovers = await prisma.$queryRaw<
      Array<{
        id: bigint;
        name: string;
        current_stock: string | null;
        total_sold_qty: string | number | null;
        total_revenue: string | number | null;
      }>
    >`
      SELECT
        p.id AS id,
        p.product_name AS name,
        p.quantity AS current_stock,
        COALESCE(SUM(CAST(COALESCE(NULLIF(TRIM(od.quantity), ''), '0') AS DECIMAL(15, 3))), 0) AS total_sold_qty,
        COALESCE(
          SUM(
            CAST(COALESCE(NULLIF(TRIM(od.quantity), ''), '0') AS DECIMAL(15, 3)) *
            CAST(COALESCE(NULLIF(TRIM(od.selling_price), ''), '0') AS DECIMAL(15, 2))
          ),
          0
        ) AS total_revenue
      FROM order_details od
      INNER JOIN products p ON p.id = od.product_id
      WHERE od.product_id IS NOT NULL
        AND p.status <> 'deleted'
      GROUP BY p.id, p.product_name, p.quantity
      ORDER BY total_sold_qty DESC
      LIMIT 10
    `;

    const fastMovers = rawFastMovers.map((r) => ({
      id: Number(r.id),
      name: r.name,
      total_sold_qty: Number(r.total_sold_qty || 0),
      total_revenue: Number(r.total_revenue || 0),
      current_stock: parseFloat(String(r.current_stock || 0)) || 0,
    }));

    // Filter products
    let filtered = formattedProducts;
    if (filter === "out_of_stock") {
      filtered = filtered.filter((p) => p.status === "out_of_stock");
    } else if (filter === "low_stock") {
      filtered = filtered.filter((p) => p.status === "low_stock");
    } else if (filter === "critical") {
      filtered = filtered.filter((p) => p.status !== "healthy");
    }

    if (search) {
      filtered = filtered.filter(
        (p) =>
          p.product_name.toLowerCase().includes(search) ||
          p.category.toLowerCase().includes(search) ||
          p.brand.toLowerCase().includes(search)
      );
    }

    return NextResponse.json({
      status: "success",
      summary: {
        total_products: products.length,
        out_of_stock_count: outOfStockCount,
        low_stock_count: lowStockCount,
        healthy_stock_count: healthyStockCount,
        estimated_restock_cost: estimatedRestockCost,
      },
      data: filtered,
      fast_movers: fastMovers,
    });
  } catch (error: unknown) {
    console.error("Stock-Out Report API Error:", error);
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to generate stock report") },
      { status: 500 }
    );
  }
}
