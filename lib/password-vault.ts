import crypto from "crypto";
import prisma from "@/lib/prisma";

const VAULT_PREFIX = "user_pwd_vault:";
const VAULT_EXPIRATION = 2147483647; // Max 32-bit int (no expiry)

function getVaultKey(): Buffer {
  const secret =
    process.env.JWT_SECRET ||
    "arafat_poultry_fisheries_jwt_secret_key_prod_2026_x89k2m#v9!";
  return crypto.createHash("sha256").update(`pwd_vault:${secret}`).digest();
}

function encryptPassword(plain: string): string {
  const key = getVaultKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

function decryptPassword(payload: string): string | null {
  try {
    const parts = payload.split(":");
    if (parts.length !== 3) return null;
    const key = getVaultKey();
    const iv = Buffer.from(parts[0], "base64");
    const tag = Buffer.from(parts[1], "base64");
    const data = Buffer.from(parts[2], "base64");
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

export async function saveUserPassword(
  userId: bigint | number,
  plainPassword: string
): Promise<void> {
  if (!plainPassword) return;
  try {
    const key = `${VAULT_PREFIX}${userId.toString()}`;
    const value = encryptPassword(plainPassword);
    await prisma.cache.upsert({
      where: { key },
      update: { value, expiration: VAULT_EXPIRATION },
      create: { key, value, expiration: VAULT_EXPIRATION },
    });
  } catch (err) {
    console.error("Failed to save password vault entry:", err);
  }
}

export async function deleteSavedPassword(userId: bigint | number): Promise<void> {
  try {
    const key = `${VAULT_PREFIX}${userId.toString()}`;
    await prisma.cache.deleteMany({ where: { key } });
  } catch {}
}

export async function getSavedPasswordsMap(
  userIds: Array<bigint | number>
): Promise<Map<number, string>> {
  const map = new Map<number, string>();
  if (userIds.length === 0) return map;

  try {
    const keys = userIds.map((id) => `${VAULT_PREFIX}${id.toString()}`);
    const rows = await prisma.cache.findMany({
      where: { key: { in: keys } },
      select: { key: true, value: true },
    });

    for (const row of rows) {
      const idStr = row.key.slice(VAULT_PREFIX.length);
      const idNum = Number(idStr);
      if (!Number.isFinite(idNum)) continue;
      const plain = decryptPassword(row.value);
      if (plain !== null) {
        map.set(idNum, plain);
      }
    }
  } catch (err) {
    console.error("Failed to read password vault entries:", err);
  }

  return map;
}
