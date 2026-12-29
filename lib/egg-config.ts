/**
 * Shared client-and-server Egg Tray & Unit Conversion Configuration (`AGENTS.md` §7.B.2)
 * Default tray capacity is 30 eggs when not explicitly configured in DB/env.
 */
export const DEFAULT_EGG_TRAY_CAPACITY = 30;

export function resolveEggTrayCapacityValue(raw: unknown): number {
  const parsed = typeof raw === "number" ? raw : Number(String(raw ?? "").trim());
  if (Number.isFinite(parsed) && parsed > 0) {
    return Math.round(parsed);
  }
  return DEFAULT_EGG_TRAY_CAPACITY;
}

export function getEggUnitMultiplier(
  unit?: string | null,
  trayCapacity: number = DEFAULT_EGG_TRAY_CAPACITY
): number {
  const u = String(unit || "").trim().toLowerCase();
  const safeTrayCap = resolveEggTrayCapacityValue(trayCapacity);
  if (u === "hali" || u === "হালি") return 4;
  if (u === "dozen" || u === "dorjon" || u === "ডজন") return 12;
  if (u.includes("tray") || u.includes("khacha") || u.includes("খাঁচা")) return safeTrayCap;
  return 1;
}
