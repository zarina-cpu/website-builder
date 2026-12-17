import "server-only";

import { sql } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { rateLimits } from "@/lib/db/schema";

import { RATE_LIMITS, type RateLimitBucket } from "./buckets";

export { RATE_LIMITED, RATE_LIMITS, type RateLimitBucket } from "./buckets";

export type RateLimitResult = { ok: true } | { ok: false; retryAfterSeconds: number };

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
