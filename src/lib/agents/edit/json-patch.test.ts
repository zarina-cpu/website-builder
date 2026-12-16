import { describe, expect, it } from "vitest";

import { applyJsonPatch, JsonPatchError, parsePointer } from "./json-patch";

const doc = { a: { b: 1, list: ["x", "y", "z"] }, "c/d": 2 };

describe("applyJsonPatch", () => {
  it("adds, replaces, removes and moves without touching the original", () => {
    const out = applyJsonPatch(doc, [
      { op: "replace", path: "/a/b", value: 5 },
      { op: "add", path: "/a/list/1", value: "new" },
      { op: "add", path: "/a/list/-", value: "end" },
      { op: "remove", path: "/a/list/0" },
      { op: "move", from: "/a/list/0", path: "/a/list/2" },
      { op: "add", path: "/a/extra", value: { q: 1 } },
      { op: "replace", path: "/c~1d", value: 3 },
    ]);
    expect(out).toEqual({ a: { b: 5, list: ["y", "z", "new", "end"], extra: { q: 1 } }, "c/d": 3 });
    expect(doc.a.list).toEqual(["x", "y", "z"]);
  });

  it("rejects missing paths, bad indexes and prototype keys", () => {
    const bad = [
      { op: "replace", path: "/a/missing", value: 1 },
      { op: "remove", path: "/a/list/9" },
      { op: "add", path: "/a/list/01", value: 1 },
      { op: "add", path: "/__proto__/polluted", value: true },
      { op: "replace", path: "", value: {} },
      { op: "move", from: "/a", path: "/a/inner" },
    ] as const;
    for (const op of bad) {
      expect(() => applyJsonPatch(doc, [op])).toThrow(JsonPatchError);
    }
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("reports the failing operation", () => {
    try {
      applyJsonPatch(doc, [
        { op: "replace", path: "/a/b", value: 2 },
        { op: "remove", path: "/nope" },
      ]);
    } catch (error) {
      expect((error as JsonPatchError).index).toBe(1);
      expect((error as Error).message).toContain("Operation 2");
    }
  });
});

it("parses JSON pointers", () => {
  expect(parsePointer("/pages/0/a~1b/c~0d")).toEqual(["pages", "0", "a/b", "c~d"]);
});
