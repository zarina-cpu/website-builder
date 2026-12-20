import { describe, expect, it } from "vitest";

import { isAdminId, parseAdminIds } from "./access";

const ID = "6f1c2a9e-0b7d-4a51-9c3e-2d8f4b6a1e70";

describe("admin access", () => {
  it("parses a comma-separated list, ignoring spaces, case and empty items", () => {
    expect(parseAdminIds(` ${ID.toUpperCase()} , ,abc `)).toEqual(new Set([ID, "abc"]));
  });

  it("allows only listed ids", () => {
    expect(isAdminId(ID, `x,${ID}`)).toBe(true);
    expect(isAdminId("other", ID)).toBe(false);
  });

  it("denies everyone when the variable is empty or missing", () => {
    expect(isAdminId(ID, undefined)).toBe(false);
    expect(isAdminId(ID, "")).toBe(false);
    expect(isAdminId(null, ID)).toBe(false);
  });
});
