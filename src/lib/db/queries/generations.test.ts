import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const stale: { id: string }[] = [];
const transaction = vi.fn(async () => {});
vi.mock("@/lib/db", () => ({
  getDb: () => ({
    select: () => ({ from: () => ({ where: async () => stale }) }),
    transaction,
  }),
}));

import { GENERATION_MAX_SECONDS, GENERATION_STALE_MINUTES } from "@/lib/generation/limits";
import { closeStaleGenerations } from "./generations";

describe("closeStaleGenerations", () => {
  beforeEach(() => {
    stale.length = 0;
    transaction.mockClear();
  });

  it("does nothing when no generation is stuck", async () => {
    await expect(closeStaleGenerations("user", "project")).resolves.toBe(false);
    expect(transaction).not.toHaveBeenCalled();
  });

  it("fails every stuck generation in its own transaction", async () => {
    stale.push({ id: "a" }, { id: "b" });
    await expect(closeStaleGenerations("user", "project")).resolves.toBe(true);
    expect(transaction).toHaveBeenCalledTimes(2);
  });

  it("never treats a generation within its time limit as stuck", () => {
    expect(GENERATION_STALE_MINUTES * 60).toBeGreaterThan(GENERATION_MAX_SECONDS);
  });
});
