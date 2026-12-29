import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { isAdminRole } from "@/lib/roles";
import { parsePositiveIntId, round2 } from "@/lib/financial-service";
import { recordActivity } from "@/lib/audit-service";
import { getErrorMessage } from "@/lib/error-utils";

export const dynamic = "force-dynamic";

// POST: Bulk update product prices by percentage (%)
export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredRole: ["admin", "manager"] });
    if (authResult.errorResponse) return authResult.errorResponse;
    const user = authResult.user;
    const userPerms = (user.permissions || {}) as Record<string, boolean>;
    if (!isAdminRole(user.role) && !userPerms.stock && !userPerms.purchases) {
      return NextResponse.json(
        { status: "fail", message: "Forbidden: Missing stock or purchases permission." },
        { status: 403 }
      );
    }
    const body = await req.json();

    const {
      brand_id,
      product_ids,
      percentage,
      target_field = "sell_price", // "sell_price" | "cost_price" | "both"
    } = body;

    if (!["sell_price", "cost_price", "both"].includes(String(target_field))) {
      return NextResponse.json(
        { status: "fail", message: "Invalid target_field. Must be sell_price, cost_price, or both." },
        { status: 400 }
      );
    }

    const pct = Number(String(percentage ?? "").trim());
    if (!Number.isFinite(pct) || pct === 0 || pct <= -100 || pct > 1000) {
      return NextResponse.json(
        {
          status: "fail",
          message: "A finite non-zero percentage greater than -100% and at most 1000% is required",
        },
        { status: 400 }
      );
    }

    const where: Prisma.productsWhereInput = {
      status: { not: "deleted" },
    };
    if (Array.isArray(product_ids) && product_ids.length > 0) {
      const parsedIds: bigint[] = [];
      for (const rawId of product_ids) {
        const parsedId = parsePositiveIntId(rawId);
        if (!parsedId) {
          return NextResponse.json(
            { status: "fail", message: "Invalid product ID in selection" },
            { status: 400 }
          );
        }
        parsedIds.push(parsedId);
      }
      where.id = { in: parsedIds };
    } else if (brand_id !== undefined && brand_id !== null && brand_id !== "") {
      const parsedBrandId = parsePositiveIntId(brand_id);
      if (!parsedBrandId) {
        return NextResponse.json(
          { status: "fail", message: "Invalid brand_id" },
          { status: 400 }
        );
      }
      where.brand_id = parsedBrandId;
    } else {
      return NextResponse.json(
        { status: "fail", message: "Either product_ids or brand_id must be provided" },
        { status: 400 }
      );
    }

    // Fetch target products
    const productsToUpdate = await prisma.products.findMany({
      where,
      select: {
        id: true,
        product_name: true,
        cost_price: true,
        sell_price: true,
      },
    });

    if (productsToUpdate.length === 0) {
      return NextResponse.json(
        { status: "fail", message: "No products matched the given selection" },
        { status: 404 }
      );
    }

    const multiplier = 1 + pct / 100;

    // Update in transaction
    await prisma.$transaction(async (tx) => {
      for (const prod of productsToUpdate) {
        const updateData: Prisma.productsUpdateInput = {};

        if (target_field === "sell_price" || target_field === "both") {
          const currentSell = parseFloat(prod.sell_price || "0") || 0;
          const newSell = Math.max(0, round2(currentSell * multiplier));
          updateData.sell_price = String(newSell);
        }

        if (target_field === "cost_price" || target_field === "both") {
          const currentCost = parseFloat(prod.cost_price || "0") || 0;
          const newCost = Math.max(0, round2(currentCost * multiplier));
          updateData.cost_price = String(newCost);
        }

        await tx.products.update({
          where: { id: prod.id },
          data: updateData,
        });
      }
    });

    try {
      if (user) {
        await recordActivity({
          req,
          userId: user.id,
          action: "UPDATE",
          module: "Products",
          description: `Bulk updated prices for ${productsToUpdate.length} products (${pct > 0 ? `+${pct}` : pct}%, target: ${target_field})`,
        });
      }
    } catch {}

    return NextResponse.json({
      status: "success",
      message: `Successfully updated prices for ${productsToUpdate.length} products (${pct > 0 ? `+${pct}` : pct}%)`,
      updated_count: productsToUpdate.length,
    });
  } catch (err: unknown) {
    console.error("Bulk Price Update Error:", err);
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(err, "Failed to bulk update prices") },
      { status: 500 }
    );
  }
}
