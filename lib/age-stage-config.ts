import prisma from "@/lib/prisma";

export type StageAgeDomain = "POULTRY" | "FISH";

export interface StageAgeConfig {
  /** 1st stage (বাচ্চা / পোনা): 0 to stage1MaxDays (inclusive) */
  stage1MaxDays: number;
  /** 2nd stage (মাঝারি): (stage1MaxDays + 1) to stage2MaxDays (inclusive); 3rd stage (বড়): >= stage2MaxDays + 1 */
  stage2MaxDays: number;
}

export const DEFAULT_STAGE_AGE_CONFIG: StageAgeConfig = {
  stage1MaxDays: 44,
  stage2MaxDays: 119,
};

function getCacheKey(domain: StageAgeDomain): string {
  return domain === "POULTRY" ? "STAGE_AGE_CONFIG_POULTRY" : "STAGE_AGE_CONFIG_FISH";
}

export function normalizeStageAgeConfig(input?: Partial<StageAgeConfig> | null): StageAgeConfig {
  const raw1 = Number(input?.stage1MaxDays);
  const raw2 = Number(input?.stage2MaxDays);

  const stage1MaxDays =
    Number.isFinite(raw1) && raw1 >= 1 ? Math.floor(raw1) : DEFAULT_STAGE_AGE_CONFIG.stage1MaxDays;
  const stage2MaxDays =
    Number.isFinite(raw2) && raw2 > stage1MaxDays
      ? Math.floor(raw2)
      : Math.max(stage1MaxDays + 1, DEFAULT_STAGE_AGE_CONFIG.stage2MaxDays);

  return { stage1MaxDays, stage2MaxDays };
}

export async function getStageAgeConfig(domain: StageAgeDomain): Promise<StageAgeConfig> {
  try {
    const row = await prisma.cache.findUnique({
      where: { key: getCacheKey(domain) },
    });
    if (!row?.value) return { ...DEFAULT_STAGE_AGE_CONFIG };
    const parsed = JSON.parse(row.value);
    return normalizeStageAgeConfig(parsed);
  } catch {
    return { ...DEFAULT_STAGE_AGE_CONFIG };
  }
}

export async function saveStageAgeConfig(
  domain: StageAgeDomain,
  input: Partial<StageAgeConfig>
): Promise<StageAgeConfig> {
  const normalized = normalizeStageAgeConfig(input);
  const key = getCacheKey(domain);

  await prisma.cache.upsert({
    where: { key },
    create: {
      key,
      value: JSON.stringify(normalized),
      expiration: 2147483647,
    },
    update: {
      value: JSON.stringify(normalized),
      expiration: 2147483647,
    },
  });

  return normalized;
}
