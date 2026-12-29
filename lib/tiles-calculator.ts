/**
 * Quantity & Unit Formatting Helpers for Arafat Poultry & Fisheries
 * (Retains exported symbol names for backward compatibility without tiles-specific formatting.)
 */

export interface TileSizeOption {
  label: string;
  value: string;
  defaultSqftPerBox?: number;
  defaultPcsPerBox?: number;
}

export const POPULAR_TILE_SIZES: TileSizeOption[] = [];
export const TILE_GRADES: Array<{ label: string; value: string; badgeColor: string }> = [];
export const SURFACE_FINISHES: string[] = [];

export function parseTileDimension(...args: unknown[]): { width: number; height: number } | null {
  void args;
  return null;
}

export function autoCalculateSqftPerBox(...args: unknown[]): number | null {
  void args;
  return null;
}

export function calculateTileCoverage(...args: unknown[]) {
  void args;
  return {
    boxesExact: 0,
    recommendedBoxes: 0,
    totalSqftSupplied: 0,
    extraSqft: 0,
  };
}

export function calculateSqftFromBoxes(...args: unknown[]): number {
  void args;
  return 0;
}

export function calculateRatePerSqft(...args: unknown[]): number {
  void args;
  return 0;
}

export function calculateBoxPrice(...args: unknown[]): number {
  void args;
  return 0;
}

export function getTilePcsPerBox(...args: unknown[]): number {
  void args;
  return 0;
}

export function parseBoxAndPcs(
  qty: number | string | null | undefined,
  ...unused: unknown[]
): { fullBoxes: number; pcs: number; formatted: string } {
  void unused;
  const numQty = typeof qty === "number" ? qty : parseFloat(String(qty || 0));
  if (isNaN(numQty) || numQty <= 0) {
    return { fullBoxes: 0, pcs: 0, formatted: "0" };
  }
  const clean = Number.isInteger(numQty) ? String(numQty) : Number(numQty.toFixed(2)).toString();
  return { fullBoxes: Math.floor(numQty), pcs: 0, formatted: clean };
}

export function formatBoxAndPcs(
  qty: number | string | null | undefined,
  ...unused: unknown[]
): string {
  void unused;
  return parseBoxAndPcs(qty).formatted;
}

export function formatTileOrItemQty(
  qty: number | string | null | undefined,
  item?: {
    unit?: string | null;
    product_name?: string | null;
  } | null
): string {
  const numQty = typeof qty === "number" ? qty : parseFloat(String(qty || 0));
  const unitLabel = item?.unit ? String(item.unit).trim() : "পিস";
  if (isNaN(numQty) || numQty <= 0) {
    return `0 ${unitLabel}`;
  }
  const clean = Number.isInteger(numQty) ? String(numQty) : Number(numQty.toFixed(2)).toString();
  return `${clean} ${unitLabel}`;
}

export function calculateFromPcs(...args: unknown[]) {
  void args;
  return {
    totalBoxes: 0,
    fullBoxes: 0,
    remainingPcs: 0,
    totalSqft: 0,
    formattedText: "0",
  };
}

export function formatOrderQty(
  details?: Array<{
    quantity?: number | string | null;
    unit?: string | null;
  }> | null,
  fallbackQty?: number | string | null,
  ...unused: unknown[]
): string {
  void unused;
  if (!details || details.length === 0) {
    const n = Number(fallbackQty ?? 0);
    return `${Number.isInteger(n) ? n : Number(n.toFixed(2))} আইটেম`;
  }
  if (details.length === 1) {
    return formatTileOrItemQty(details[0].quantity, details[0]);
  }
  const totalQty = details.reduce((sum, it) => sum + (parseFloat(String(it.quantity || 0)) || 0), 0);
  const cleanQty = fallbackQty !== undefined && fallbackQty !== null ? Number(fallbackQty) : totalQty;
  return `${Number.isInteger(cleanQty) ? cleanQty : Number(cleanQty.toFixed(2))} আইটেম`;
}
