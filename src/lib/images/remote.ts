import "server-only";

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

import { MAX_IMAGE_BYTES } from "./validate";

/**
 * Загрузка картинки по ссылке (шаг 9.5). Сервер ходит по адресу, который ввёл пользователь,
 * поэтому защита от SSRF: только https и порт 443, адрес не должен вести во внутреннюю
 * сеть (проверяем все IP, в которые разрешается имя), редиректы — вручную и с той же проверкой,
 * ограничены время и размер.
 */
export type RemoteImageError = "badUrl" | "blockedHost" | "fetchFailed" | "tooLarge";

const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 10_000;

/** IPv4/IPv6-адрес из внутренней или служебной сети. */
export function isPrivateAddress(address: string): boolean {
  const v = isIP(address);
  if (v === 4) {
    const [a, b] = address.split(".").map(Number) as [number, number];
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  if (v === 6) {
    const lower = address.toLowerCase();
    const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateAddress(mapped[1]!);
    return (
      lower === "::" ||
      lower === "::1" ||
      lower.startsWith("fc") ||
      lower.startsWith("fd") ||
      /^fe[89ab]/.test(lower) ||
      lower.startsWith("ff") ||
      lower.startsWith("::ffff:")
    );
  }
  return true;
}

async function assertPublicHost(url: URL): Promise<void> {
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("badUrl");
  if (url.port && url.port !== "443") throw new Error("badUrl");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (addresses.length === 0 || addresses.some((a) => isPrivateAddress(a.address))) {
    throw new Error("blockedHost");
  }
}

export async function fetchRemoteImage(
  input: string,
): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; error: RemoteImageError }> {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return { ok: false, error: "badUrl" };
  }
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      await assertPublicHost(url);
      const response = await fetch(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { Accept: "image/*", "User-Agent": "AIWebsiteBuilder-ImageImport/1.0" },
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location) return { ok: false, error: "fetchFailed" };
        url = new URL(location, url);
        continue;
      }
      if (!response.ok || !response.body) return { ok: false, error: "fetchFailed" };
      const declared = Number(response.headers.get("content-length") ?? 0);
      if (declared > MAX_IMAGE_BYTES) return { ok: false, error: "tooLarge" };

      // Читаем потоком и обрываем, как только размер превысил лимит.
      const chunks: Uint8Array[] = [];
      let total = 0;
      const reader = response.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > MAX_IMAGE_BYTES) {
          await reader.cancel();
          return { ok: false, error: "tooLarge" };
        }
        chunks.push(value);
      }
      const bytes = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
      }
      return { ok: true, bytes };
    }
    return { ok: false, error: "fetchFailed" };
  } catch (error) {
    const message = (error as Error).message;
    if (message === "badUrl" || message === "blockedHost") return { ok: false, error: message };
    return { ok: false, error: "fetchFailed" };
  }
}
