import { describe, expect, it } from "vitest";

import { canUseAi } from "./access";

describe("canUseAi", () => {
  it("is closed on Free without credits", () => {
    expect(canUseAi({ plan: "free", planCredits: 0, bonusCredits: 0 })).toBe(false);
  });

  it("is open with credits (pack or earlier bonus), even on Free", () => {
    expect(canUseAi({ plan: "free", planCredits: 0, bonusCredits: 20 })).toBe(true);
    expect(canUseAi({ plan: "free", planCredits: 3, bonusCredits: 0 })).toBe(true);
  });

  it("is open on Pro, even when the period credits are spent", () => {
    expect(canUseAi({ plan: "pro", planCredits: 0, bonusCredits: 0 })).toBe(true);
  });
});
