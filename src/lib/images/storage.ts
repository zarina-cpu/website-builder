import "server-only";

import { randomUUID } from "node:crypto";

import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

import { SITE_IMAGES_BUCKET } from "@/lib/site-schema";

import { checkImage, type ImageCheck } from "./validate";

/**
 * Neon Object Storage, бакет site-images (public_read, neon.ts). Ключи AWS_* приходят из
 * `neon deploy` / `neon env pull` (локально) и из переменных Vercel (сайт). Только сервер.
 */
function config() {
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  const region = process.env.AWS_REGION;
  if (!endpoint || !accessKeyId || !secretAccessKey || !region) return null;
  return { endpoint: endpoint.replace(/\/$/, ""), accessKeyId, secretAccessKey, region };
}

export function imageStorageConfigured() {
  return config() !== null;
}

export class StorageConfigError extends Error {}

/**
 * Сохраняет проверенную картинку: ключ u/<userId>/<uuid>.<ext> — каждая загрузка получает
 * новый адрес, поэтому её можно отдавать с вечным кэшем. Возвращает публичный URL.
 */
export async function uploadSiteImage(
  userId: string,
  bytes: Uint8Array,
): Promise<{ ok: true; url: string } | Extract<ImageCheck, { ok: false }>> {
  const checked = checkImage(bytes);
  if (!checked.ok) return checked;
  const cfg = config();
  if (!cfg) throw new StorageConfigError("Object storage is not configured");

  const s3 = new S3Client({
    forcePathStyle: true,
    endpoint: cfg.endpoint,
    region: cfg.region,
    credentials: { accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey },
  });
  const key = `u/${userId}/${randomUUID()}.${checked.kind.ext}`;
  await s3.send(
    new PutObjectCommand({
      Bucket: SITE_IMAGES_BUCKET,
      Key: key,
      Body: bytes,
      ContentType: checked.kind.mime,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
  return { ok: true, url: `${cfg.endpoint}/${SITE_IMAGES_BUCKET}/${key}` };
}
