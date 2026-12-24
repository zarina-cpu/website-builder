import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ getDb: vi.fn() }));

import { splitCharge } from "./credit-ledger";

describe("splitCharge", () => {
  it("spends subscription credits first", () => {
    expect(splitCharge({ planCredits: 50, bonusCredits: 50 }, 10)).toEqual([
      { bucket: "plan", amount: 10 },
    ]);
  });

  it("takes the rest from bonus credits", () => {
    expect(splitCharge({ planCredits: 4, bonusCredits: 20 }, 10)).toEqual([
      { bucket: "plan", amount: 4 },
      { bucket: "bonus", amount: 6 },
    ]);
  });

  it("refuses when the balance is too small", () => {
    expect(splitCharge({ planCredits: 4, bonusCredits: 5 }, 10)).toBeNull();
  });
});
