import { describe, expect, it } from "vitest";
import { z } from "zod";

import { geminiResponseSchema } from "./gemini-schema";
import { sitePlanSchema } from "./schemas";

describe("geminiResponseSchema", () => {
  it("drops size limits and patterns but keeps them as hints", () => {
    const schema = z.object({
      title: z.string().min(1).max(60).describe("Headline"),
      color: z.string().regex(/^#[0-9a-f]{6}$/),
      items: z.array(z.string()).min(2).max(5),
      style: z.enum(["minimal", "bold"]),
    });
    expect(geminiResponseSchema(schema)).toEqual({
      type: "object",
      properties: {
        title: { type: "string", description: "Headline (up to 60 characters)" },
        color: { type: "string", description: "must match /^#[0-9a-f]{6}$/" },
        items: { type: "array", items: { type: "string" }, description: "2-5 items" },
        style: { type: "string", enum: ["minimal", "bold"] },
      },
      required: ["title", "color", "items", "style"],
    });
  });

  it("leaves a field literally named like a dropped key alone", () => {
    const json = geminiResponseSchema(z.object({ pattern: z.string(), format: z.string() }));
    expect(Object.keys(json.properties as object)).toEqual(["pattern", "format"]);
  });

  it("removes every size constraint from the business plan schema", () => {
    const text = JSON.stringify(geminiResponseSchema(sitePlanSchema(["ru", "en"], "business")));
    for (const key of ["maxLength", "minLength", "maxItems", "minItems", "pattern", "format"]) {
      expect(text).not.toContain(`"${key}"`);
    }
  });
});
