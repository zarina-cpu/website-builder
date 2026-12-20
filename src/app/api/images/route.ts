import { connection } from "next/server";

import { getSessionUser } from "@/lib/auth/current-user";
import { fetchRemoteImage } from "@/lib/images/remote";
import { imageStorageConfigured, uploadSiteImage } from "@/lib/images/storage";
import { MAX_IMAGE_BYTES } from "@/lib/images/validate";
import { hitRateLimit, rateLimitedResponse } from "@/lib/rate-limit";

/** Коды ошибок — переводит браузер (Workspace.images.errors.<код>). */
export type ImageUploadError =
  | "unauthorized"
  | "rateLimited"
  | "notConfigured"
  | "invalid"
  | "empty"
  | "tooLarge"
  | "unsupportedType"
  | "badUrl"
  | "blockedHost"
  | "fetchFailed"
  | "internal";

/**
 * POST /api/images — картинка для сайта в Neon Object Storage (шаг 9.5). Два способа:
 * файл (multipart, поле `file`) или ссылка (JSON `{ "url": "https://…" }` — сервер сам
 * скачивает картинку, поэтому адрес проверяется на SSRF). Ответ: `{ url }` — публичный адрес
 * загруженной картинки. Тип определяется по содержимому (jpeg, png, webp, gif), размер — до 4 МБ.
 */
export async function POST(request: Request) {
  await connection();
  const user = await getSessionUser();
  if (!user) return error("unauthorized", 401);
  const limit = await hitRateLimit(user.id, "imageUpload");
  if (!limit.ok) return rateLimitedResponse(limit.retryAfterSeconds);
  if (!imageStorageConfigured()) return error("notConfigured", 503);

  try {
    let bytes: Uint8Array;
    const type = request.headers.get("content-type") ?? "";
    if (type.startsWith("multipart/form-data")) {
      const file = (await request.formData()).get("file");
      if (!(file instanceof File)) return error("invalid", 400);
      if (file.size > MAX_IMAGE_BYTES) return error("tooLarge", 413);
      bytes = new Uint8Array(await file.arrayBuffer());
    } else {
      const body: unknown = await request.json().catch(() => null);
      const url = (body as { url?: unknown } | null)?.url;
      if (typeof url !== "string" || url.length > 2000) return error("invalid", 400);
      const remote = await fetchRemoteImage(url);
      if (!remote.ok) return error(remote.error, remote.error === "tooLarge" ? 413 : 400);
      bytes = remote.bytes;
    }

    const stored = await uploadSiteImage(user.id, bytes);
    if (!stored.ok) return error(stored.error, stored.error === "tooLarge" ? 413 : 400);
    return Response.json({ url: stored.url }, { headers: { "Cache-Control": "no-store" } });
  } catch (cause) {
    console.error("Image upload failed", cause);
    return error("internal", 500);
  }
}

function error(code: ImageUploadError, status: number) {
  return Response.json({ error: code }, { status, headers: { "Cache-Control": "no-store" } });
}
