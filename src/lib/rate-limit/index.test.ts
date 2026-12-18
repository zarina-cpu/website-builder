import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

let capturedWhere: SQL | undefined;
const returning = vi.fn();
const upsertReturning = vi.fn();
const db = {
  delete: vi.fn(() => ({
    where: (cond: SQL) => {
      capturedWhere = cond;
      return { returning };
    },
  })),
  insert: vi.fn(() => ({
    values: () => ({ onConflictDoUpdate: () => ({ returning: upsertReturning }) }),
  })),
};
vi.mock("@/lib/db", () => ({ getDb: () => db }));

const { purgeOldRateLimits, hitRateLimit, RATE_LIMIT_RETENTION_SECONDS, PURGE_PROBABILITY } =
  await import("./index");
const { RATE_LIMITS } = await import("./buckets");

beforeEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
  capturedWhere = undefined;
  returning.mockResolvedValue([{ userId: "a" }, { userId: "b" }]);
  upsertReturning.mockResolvedValue([{ count: 1, retryAfter: 1 }]);
});

describe("purgeOldRateLimits", () => {
  it("deletes only rows whose window started more than a day ago", async () => {
    expect(await purgeOldRateLimits()).toBe(2);
    expect(db.delete).toHaveBeenCalledTimes(1);

    const { sql: text, params } = new PgDialect().sqlToQuery(capturedWhere!);
    expect(text).toContain('"windowStart" < now() - make_interval');
    expect(params).toEqual([86400]);
  });

  it("keeps rows far longer than any live limit window", () => {
    const longest = Math.max(...Object.values(RATE_LIMITS).map((l) => l.windowSeconds));
    expect(RATE_LIMIT_RETENTION_SECONDS).toBe(86400);
    expect(RATE_LIMIT_RETENTION_SECONDS).toBeGreaterThan(longest);
  });
});

describe("hitRateLimit cleanup", () => {
  it("purges old rows occasionally", async () => {
    vi.spyOn(Math, "random").mockReturnValue(PURGE_PROBABILITY / 2);
    expect(await hitRateLimit("u1", "zipExport")).toEqual({ ok: true });
    expect(db.delete).toHaveBeenCalledTimes(1);
  });

  it("does not purge on most requests", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    await hitRateLimit("u1", "zipExport");
    expect(db.delete).not.toHaveBeenCalled();
  });

  it("is not broken by a failing purge", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    returning.mockRejectedValue(new Error("db down"));
    expect(await hitRateLimit("u1", "zipExport")).toEqual({ ok: true });
  });

  it("still blocks over the limit", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    upsertReturning.mockResolvedValue([{ count: RATE_LIMITS.zipExport.max + 1, retryAfter: 42 }]);
    expect(await hitRateLimit("u1", "zipExport")).toEqual({ ok: false, retryAfterSeconds: 42 });
  });
});
