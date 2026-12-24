import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { AGENT_MODEL_CONFIG, AGENT_ROLES, modelName } from "./models";

vi.mock("server-only", () => ({}));

const invoke = vi.fn();
const withStructuredOutput = vi.fn((schema: unknown, options: unknown) => ({
  invoke,
  schema,
  options,
}));
const openRouterInvoke = vi.fn();
vi.mock("@langchain/openai", () => ({
  ChatOpenAI: class {
    withStructuredOutput = () => ({ invoke: openRouterInvoke });
  },
}));
vi.mock("@langchain/google/node", () => ({
  ChatGoogle: class {
    constructor(readonly fields: Record<string, unknown>) {}
    withStructuredOutput = withStructuredOutput;
  },
}));

const { AiConfigError, AiOutputError, getChatModel, invokeAgent, isAiBusyError, withAiUsage } =
  await import("./llm");

const env = { GOOGLE_API_KEY: "test-key" };
beforeEach(() => invoke.mockReset());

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

describe("invokeAgent", () => {
  const schema = z.object({ title: z.string().min(1) });
  const messages = [["human", "hi"]] as ["human", string][];

  it("uses Gemini's native JSON schema mode", async () => {
    invoke.mockResolvedValueOnce({ title: "Tong" });
    await invokeAgent({ role: "planner", schema, messages, env });
    expect(withStructuredOutput).toHaveBeenLastCalledWith(
      {
        type: "object",
        properties: { title: { type: "string" } },
        required: ["title"],
      },
      { name: "planner", method: "jsonSchema" },
    );
  });

  it("returns data that matches the schema", async () => {
    invoke.mockResolvedValueOnce({ title: "Tong" });
    await expect(invokeAgent({ role: "planner", schema, messages, env })).resolves.toEqual({
      title: "Tong",
    });
  });

  it("sends the problems back to the model and retries", async () => {
    invoke.mockResolvedValueOnce({ title: "" }).mockResolvedValueOnce({ title: "Bad" });
    invoke.mockResolvedValueOnce({ title: "Good" });
    const result = await invokeAgent({
      role: "planner",
      schema,
      messages,
      env,
      validate: (d) => (d.title === "Bad" ? ["Title is bad."] : []),
    });
    expect(result).toEqual({ title: "Good" });
    expect(invoke).toHaveBeenCalledTimes(3);
    const lastHistory = invoke.mock.calls[2]![0] as [string, string][];
    expect(lastHistory.at(-1)![1]).toContain("Title is bad.");
    expect(lastHistory.at(-2)).toEqual(["ai", JSON.stringify({ title: "Bad" })]);
  });

  it("retries when the model output cannot be parsed", async () => {
    const parseError = Object.assign(new Error("bad json"), { name: "MalformedOutputError" });
    invoke.mockRejectedValueOnce(parseError).mockResolvedValueOnce({ title: "Ok" });
    await expect(invokeAgent({ role: "planner", schema, messages, env })).resolves.toEqual({
      title: "Ok",
    });
  });

  it("does not retry other errors", async () => {
    invoke.mockRejectedValueOnce(new Error("bad key"));
    await expect(invokeAgent({ role: "planner", schema, messages, env })).rejects.toThrow(
      "bad key",
    );
    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it("gives up after maxAttempts", async () => {
    invoke.mockResolvedValue({ title: "" });
    const error = await invokeAgent({
      role: "planner",
      schema,
      messages,
      env,
      maxAttempts: 2,
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AiOutputError);
    expect((error as InstanceType<typeof AiOutputError>).problems[0]).toContain("title");
    expect(invoke).toHaveBeenCalledTimes(2);
  });
});

describe("token counting", () => {
  const schema = z.object({ title: z.string() });
  const messages = [["human", "hi"]] as ["human", string][];

  it("adds up tokens reported by the model across calls", async () => {
    const answer =
      (tokensIn: number, tokensOut: number) =>
      async (_: unknown, options: { callbacks: { handleLLMEnd: (o: unknown) => void }[] }) => {
        for (const cb of options.callbacks) {
          cb.handleLLMEnd({
            generations: [
              [
                {
                  message: { usage_metadata: { input_tokens: tokensIn, output_tokens: tokensOut } },
                },
              ],
            ],
          });
        }
        return { title: "ok" };
      };
    invoke.mockImplementationOnce(answer(1000, 200)).mockImplementationOnce(answer(500, 50));
    const tokens = { input: 0, output: 0 };
    await withAiUsage(
      {},
      undefined,
      async () => {
        await invokeAgent({ role: "planner", schema, messages, env });
        await invokeAgent({ role: "reviewer", schema, messages, env });
      },
      tokens,
    );
    expect(tokens).toEqual({ input: 1500, output: 250 });
  });

  it("does nothing outside of a counted run", async () => {
    invoke.mockResolvedValueOnce({ title: "ok" });
    await expect(invokeAgent({ role: "planner", schema, messages, env })).resolves.toEqual({
      title: "ok",
    });
  });
});

describe("isAiBusyError", () => {
  it("recognises quota and overload errors from Gemini", () => {
    expect(isAiBusyError(Object.assign(new Error("x"), { statusCode: 429 }))).toBe(true);
    expect(isAiBusyError(new Error("You exceeded your current quota"))).toBe(true);
    expect(isAiBusyError(new Error("This model is currently experiencing high demand"))).toBe(true);
    expect(isAiBusyError(new Error("wrapped", { cause: { status: 503 } }))).toBe(true);
  });

  it("ignores other errors", () => {
    expect(isAiBusyError(new Error("schema produces too many states"))).toBe(false);
    expect(isAiBusyError(Object.assign(new Error("bad"), { statusCode: 400 }))).toBe(false);
    expect(isAiBusyError(undefined)).toBe(false);
  });
});

describe("fallback models", () => {
  const schema = z.object({ ok: z.boolean() });
  const busy = Object.assign(new Error("high demand"), { statusCode: 503 });
  const ask = (extra: Record<string, string> = {}, fallbackTimeoutMs?: number) =>
    invokeAgent({
      role: "planner",
      schema,
      messages: [["human", "hi"]],
      env: { ...env, ...extra },
      fallbackTimeoutMs,
    });

  beforeEach(() => {
    openRouterInvoke.mockReset();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it("switches to the fast model when the main one is busy", async () => {
    invoke.mockRejectedValueOnce(busy).mockResolvedValueOnce({ ok: true });
    await expect(ask()).resolves.toEqual({ ok: true });
    expect(invoke).toHaveBeenCalledTimes(2);
  });

  it("switches when the main model does not answer in time", async () => {
    invoke
      .mockImplementationOnce(
        (_input: unknown, { signal }: { signal: AbortSignal }) =>
          new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason))),
      )
      .mockResolvedValueOnce({ ok: true });
    await expect(ask({}, 10)).resolves.toEqual({ ok: true });
  });

  it("uses OpenRouter after both Gemini models", async () => {
    openRouterInvoke.mockResolvedValueOnce({ ok: true });
    invoke.mockRejectedValueOnce(busy).mockRejectedValueOnce(busy);
    await expect(ask({ OPENROUTER_API_KEY: "key" })).resolves.toEqual({ ok: true });
    expect(invoke).toHaveBeenCalledTimes(2);
  });

  it("reports the first error when every model fails", async () => {
    invoke.mockRejectedValueOnce(busy).mockRejectedValueOnce(busy);
    openRouterInvoke.mockRejectedValueOnce(new Error("no balance"));
    await expect(ask({ OPENROUTER_API_KEY: "key" })).rejects.toBe(busy);
  });

  it("does not switch on other errors of the main model", async () => {
    invoke.mockRejectedValueOnce(new Error("bad request"));
    await expect(ask()).rejects.toThrow("bad request");
    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it("does not wait again for a model that already failed in this run", async () => {
    invoke.mockRejectedValueOnce(busy).mockResolvedValue({ ok: true });
    await withAiUsage({}, undefined, async () => {
      await ask();
      await ask();
    });
    expect(invoke).toHaveBeenCalledTimes(3);
  });
});
