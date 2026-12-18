import "server-only";

import { sql } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { rateLimits } from "@/lib/db/schema";

import { RATE_LIMITS, type RateLimitBucket } from "./buckets";

export { RATE_LIMITED, RATE_LIMITS, type RateLimitBucket } from "./buckets";

/** Записи старше этого срока (в секундах) удаляются: любое окно лимита заметно короче. */
export const RATE_LIMIT_RETENTION_SECONDS = 24 * 60 * 60;

/** Вероятность очистки при каждом запросе: примерно раз на сотню запросов. */
export const PURGE_PROBABILITY = 0.01;

export type RateLimitResult = { ok: true } | { ok: false; retryAfterSeconds: number };

/**
 * Удаляет записи лимитов, чьё окно началось больше суток назад. Живые окна не затрагиваются:
 * самое длинное окно в `RATE_LIMITS` — 10 минут. Возвращает число удалённых строк.
 */
export async function purgeOldRateLimits(): Promise<number> {
  const deleted = await getDb()
    .delete(rateLimits)
    .where(
      sql`${rateLimits.windowStart} < now() - make_interval(secs => ${RATE_LIMIT_RETENTION_SECONDS})`,
    )
    .returning({ userId: rateLimits.userId });
  return deleted.length;
}

/**
 * Засчитывает запрос пользователя в окне `bucket` (фиксированное окно) одной командой
 * UPSERT — атомарно, без гонок между параллельными запросами.
 */
export async function hitRateLimit(
  userId: string,
  bucket: RateLimitBucket,
): Promise<RateLimitResult> {
  const { max, windowSeconds } = RATE_LIMITS[bucket];
  const expired = sql`${rateLimits.windowStart} <= now() - make_interval(secs => ${windowSeconds})`;
  const [row] = await getDb()
    .insert(rateLimits)
    .values({ userId, bucket, count: 1 })
    .onConflictDoUpdate({
      target: [rateLimits.userId, rateLimits.bucket],
      set: {
        count: sql`case when ${expired} then 1 else ${rateLimits.count} + 1 end`,
        windowStart: sql`case when ${expired} then now() else ${rateLimits.windowStart} end`,
      },
    })
    .returning({
      count: rateLimits.count,
      retryAfter: sql<number>`greatest(1, ceil(extract(epoch from (${rateLimits.windowStart} + make_interval(secs => ${windowSeconds}) - now()))))::int`,
    });
  // Изредка чистим старые записи — без отдельного cron; ошибка очистки запрос не ломает.
  if (Math.random() < PURGE_PROBABILITY) void purgeOldRateLimits().catch(() => {});
  if (!row || row.count <= max) return { ok: true };
  return { ok: false, retryAfterSeconds: row.retryAfter };
}

/** Ответ 429 с заголовком Retry-After. */
export function rateLimitedResponse(retryAfterSeconds: number) {
  return Response.json(
    { error: "rateLimited" },
    {
      status: 429,
      headers: { "Retry-After": String(retryAfterSeconds), "Cache-Control": "no-store" },
    },
  );
}
