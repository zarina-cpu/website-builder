import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { AGENT_MODEL_CONFIG, AGENT_ROLES, modelName } from "./models";

vi.mock("server-only", () => ({}));

const invoke = vi.fn();
vi.mock("@langchain/google/node", () => ({
  ChatGoogle: class {
    constructor(readonly fields: Record<string, unknown>) {}
    withStructuredOutput() {
      return { invoke };
    }
  },
}));

const { AiConfigError, AiOutputError, getChatModel, invokeStructured } = await import("./llm");

const env = { GOOGLE_API_KEY: "test-key" };

describe("model config", () => {
  it("has a config for every role", () => {
    for (const role of AGENT_ROLES) expect(AGENT_MODEL_CONFIG[role]).toBeDefined();
  });

  it("uses defaults and env overrides", () => {
    expect(modelName("smart", {})).toBe("gemini-4-hydrogen");
    expect(modelName("fast", {})).toBe("gemini-3.5-flash-lite");
    expect(modelName("smart", { GEMINI_MODEL_SMART: " gemini-4-neon " })).toBe("gemini-4-neon");
    expect(modelName("fast", { GEMINI_MODEL_FAST: "" })).toBe("gemini-3.5-flash-lite");
  });
});

describe("getChatModel", () => {
  it("fails clearly without an API key", () => {
    expect(() => getChatModel("planner", {})).toThrow(AiConfigError);
  });

  it("passes the role's model and key to ChatGoogle", () => {
    const model = getChatModel("reviewer", env) as unknown as { fields: Record<string, unknown> };
    expect(model.fields).toMatchObject({
      model: "gemini-3.5-flash-lite",
      apiKey: "test-key",
      reasoningEffort: "low",
    });
  });
});

describe("invokeStructured", () => {
  const schema = z.object({ title: z.string().min(1) });

  it("returns data that matches the schema", async () => {
    invoke.mockResolvedValueOnce({ title: "Tong" });
    await expect(invokeStructured("planner", schema, "hi", { env })).resolves.toEqual({
      title: "Tong",
    });
  });

  it("rejects a response that does not match the schema", async () => {
    invoke.mockResolvedValueOnce({ title: "" });
    await expect(invokeStructured("planner", schema, "hi", { env })).rejects.toBeInstanceOf(
      AiOutputError,
    );
  });
});
