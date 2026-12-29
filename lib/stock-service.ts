import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { round2 } from "@/lib/financial-service";

function round3(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const sign = value < 0 ? -1 : 1;
  const rounded = sign * (Math.round((Math.abs(value) + Number.EPSILON) * 1000) / 1000);
  return Object.is(rounded, -0) ? 0 : rounded;
}

export type StockMovementType =
  | "PURCHASE_INWARD"
  | "SALE_OUTWARD"
  | "INTERNAL_ISSUE_OUTWARD"
  | "INTERNAL_ISSUE_INWARD"
  | "PURCHASE_RETURN_OUTWARD"
  | "SALE_RETURN_INWARD"
  | "HARVEST_INWARD"
  | "DAMAGE_LOSS"
  | "RETURN_INWARD"
  | "ADJUSTMENT";

export type StockReferenceType =
  | "ORDER"
  | "PURCHASE"
  | "INTERNAL_TRANSFER"
  | "HARVEST"
  | "EGG_COLLECTION"
  | "ADJUSTMENT"
  | "RETURN"
  | "PURCHASE_RETURN"
  | "SALE_RETURN"
  | "FEED_EGG_EXCHANGE";

export interface RecordStockMovementParams {
  productId: bigint | number;
  businessUnitId?: bigint | number | null;
  movementType: StockMovementType;
  adjustmentDirection?: "IN" | "OUT";
  quantity: number; // positive quantity
  unitPrice?: number;
  referenceType: StockReferenceType;
  referenceId?: bigint | number | null;
  referenceNo?: string | null;
  date?: Date;
  note?: string | null;
  userId: bigint | number;
  allowNegativeStock?: boolean;
}

/**
 * Central Atomic Stock Movement Engine
 * Locks the product row FOR UPDATE in ascending order to prevent deadlocks and race conditions.
 * Ensures stock ledger audit trail is created atomically with product quantity updates.
 */
export async function recordStockMovement(
  params: RecordStockMovementParams,
  tx?: Prisma.TransactionClient
) {
  const execute = async (client: Prisma.TransactionClient) => {
    const prodId = BigInt(params.productId);
    const rawQty = Number(params.quantity);
    if (!Number.isFinite(rawQty) || rawQty <= 0) {
      throw new Error("Movement quantity must be greater than zero");
    }
    const qty = round3(rawQty);
    const rawPrice = Number(params.unitPrice ?? 0);
    if (!Number.isFinite(rawPrice) || rawPrice < 0) {
      throw new Error("Movement unit price must be a non-negative finite number");
    }
    const price = round2(rawPrice);
    const totalVal = round2(qty * price);

    if (!params.userId) {
      throw new Error("User ID is required for stock movement");
    }

    // 1. Lock product row FOR UPDATE
    const lockedRows = await client.$queryRaw<
      Array<{
        id: bigint;
        product_name: string;
        quantity: string | null;
        cost_price: string | null;
        surface_finish: string | null;
      }>
    >`SELECT id, product_name, quantity, cost_price, surface_finish FROM products WHERE id = ${prodId} FOR UPDATE`;
    const currentProd = lockedRows[0];

    if (!currentProd) {
      throw new Error(`Product with ID ${prodId} not found`);
    }

    const currentStock = round3(parseFloat(String(currentProd.quantity || "0")) || 0);

    // 2. Classify if outward (deducts stock) or inward (adds stock)
    const isOutward =
      params.movementType === "SALE_OUTWARD" ||
      params.movementType === "INTERNAL_ISSUE_OUTWARD" ||
      params.movementType === "PURCHASE_RETURN_OUTWARD" ||
      params.movementType === "DAMAGE_LOSS" ||
      (params.movementType === "ADJUSTMENT" && params.adjustmentDirection === "OUT");

    let newStock: number;
    if (isOutward) {
      if (!params.allowNegativeStock && qty > currentStock + 0.0005) {
        throw new Error(
          `Insufficient stock for "${currentProd.product_name}". Current stock: ${currentStock}, Requested: ${qty}`
        );
      }
      newStock = round3(currentStock - qty);
    } else {
      newStock = round3(currentStock + qty);
    }

    const surfaceFinish = String(currentProd.surface_finish || "");
    const isUnifiedOrGradedEgg =
      surfaceFinish === "EGG_UNIFIED" ||
      surfaceFinish.startsWith("EGG_GRADE:") ||
      surfaceFinish === "EGG_BROKEN";

    // 3. Update products table (guard EGG_UNIFIED cost_price from accidental purchase overwrites)
    await client.products.update({
      where: { id: prodId },
      data: {
        quantity: String(newStock),
        ...(params.movementType === "PURCHASE_INWARD" && price > 0 && !isUnifiedOrGradedEgg
          ? { cost_price: price.toFixed(2) }
          : {}),
      },
    });

    // 4. Create immutable stock movement ledger entry
    const movement = await client.stock_movements.create({
      data: {
        product_id: prodId,
        business_unit_id: params.businessUnitId ? BigInt(params.businessUnitId) : null,
        movement_type: params.movementType,
        quantity: new Prisma.Decimal(qty.toFixed(3)),
        unit_price: new Prisma.Decimal(price.toFixed(2)),
        total_value: new Prisma.Decimal(totalVal.toFixed(2)),
        reference_type: params.referenceType,
        reference_id: params.referenceId ? BigInt(params.referenceId) : null,
        reference_no: params.referenceNo || null,
        stock_after: new Prisma.Decimal(newStock.toFixed(3)),
        date: params.date || new Date(),
        note: params.note || null,
        user_id: BigInt(params.userId),
      },
    });

    return {
      movement,
      previousStock: currentStock,
      newStock,
      productName: currentProd.product_name,
    };
  };

  if (tx) {
    return execute(tx);
  } else {
    return prisma.$transaction(async (newTx) => execute(newTx));
  }
}

/**
 * Get current stock and movement history for a product
 */
export async function getProductStockOverview(productId: bigint | number) {
  const prodId = BigInt(productId);
  const product = await prisma.products.findUnique({
    where: { id: prodId },
    include: {
      units: true,
      categories: true,
      brands: true,
    },
  });

  if (!product) return null;

  const movements = await prisma.stock_movements.findMany({
    where: { product_id: prodId },
    orderBy: { id: "desc" },
    take: 20,
    include: {
      business_units: { select: { code: true, name: true } },
      users: { select: { name: true } },
    },
  });

  return {
    product: {
      id: Number(product.id),
      name: product.product_name,
      current_stock: parseFloat(product.quantity || "0"),
      unit: product.units?.unit_name || "Pcs",
      cost_price: parseFloat(product.cost_price || "0"),
      sell_price: parseFloat(product.sell_price || "0"),
    },
    recent_movements: movements.map((m) => ({
      id: Number(m.id),
      movement_type: m.movement_type,
      quantity: Number(m.quantity),
      unit_price: Number(m.unit_price),
      total_value: Number(m.total_value),
      reference_no: m.reference_no,
      stock_after: Number(m.stock_after),
      date: m.date.toISOString().split("T")[0],
      note: m.note,
      business_unit: m.business_units?.name || "General",
      created_by: m.users?.name,
    })),
  };
}
