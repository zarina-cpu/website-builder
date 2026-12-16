import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Шифрование токенов интеграций (GitHub) для хранения в базе: AES-256-GCM.
 * Ключ — TOKEN_ENCRYPTION_KEY, 32 байта в base64. Формат: v1.<iv>.<tag>.<шифртекст>
 * (base64url). GCM проверяет целостность: подменённая строка не расшифруется.
 */
const VERSION = "v1";
const IV_BYTES = 12;

export class TokenCryptoError extends Error {}

export function encryptionKeyFromEnv(): Buffer | null {
  const raw = process.env.TOKEN_ENCRYPTION_KEY?.trim();
  if (!raw) return null;
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) {
    throw new TokenCryptoError("TOKEN_ENCRYPTION_KEY must be 32 bytes in base64");
  }
  return key;
}

function requireKey(key?: Buffer | null): Buffer {
  const k = key ?? encryptionKeyFromEnv();
  if (!k) throw new TokenCryptoError("TOKEN_ENCRYPTION_KEY is not set");
  return k;
}

export function encryptToken(plain: string, key?: Buffer): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", requireKey(key), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv, tag, data]
    .map((p) => (typeof p === "string" ? p : p.toString("base64url")))
    .join(".");
}

export function decryptToken(stored: string, key?: Buffer): string {
  const [version, iv, tag, data] = stored.split(".");
  if (version !== VERSION || !iv || !tag || data === undefined) {
    throw new TokenCryptoError("Unknown token format");
  }
  try {
    const decipher = createDecipheriv("aes-256-gcm", requireKey(key), Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(data, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    throw new TokenCryptoError("Token cannot be decrypted");
  }
}
