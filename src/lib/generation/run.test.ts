import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { createGenerationGraph } = await import("@/lib/agents/graph");
const { AiConfigError, recordAiRequest } = await import("@/lib/agents/llm");
const { fakeGenerationDeps } = await import("./fake-deps");
const { runSiteGeneration } = await import("./run");

import type { GenerationEvent, GenerationStore } from "./run";

const input = {
  name: "Tong",
  brief: "Coffee shop",
  siteType: "landing" as const,
  locales: ["ru", "uz-Cyrl"] as ("ru" | "uz-Cyrl")[],
  defaultLocale: "ru" as const,
};

vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ["setTimeout"] });

function store(): GenerationStore & { [K in keyof GenerationStore]: ReturnType<typeof vi.fn> } {
  return {
    setStep: vi.fn(async () => {}),
    complete: vi.fn(async () => ({ versionId: "v1", versionNumber: 1 })),
    fail: vi.fn(async () => {}),
  };
}

async function run(deps = fakeGenerationDeps("ok"), s = store()) {
  const events: GenerationEvent[] = [];
  const promise = runSiteGeneration({
    graph: createGenerationGraph(deps),
    input,
    store: s,
    emit: (e) => events.push(e),
  });
  await vi.runAllTimersAsync();
  const result = await promise;
  return { events, result, s };
}

describe("runSiteGeneration", () => {
  it("reports every step and saves the version", async () => {
    const { events, result, s } = await run();
    expect(result).toEqual({ type: "done", versionId: "v1", versionNumber: 1, requests: {} });
    expect(events.filter((e) => e.type === "step")).toEqual([
      { type: "step", step: "planner", status: "started" },
      { type: "step", step: "planner", status: "done" },
      { type: "step", step: "designer", status: "started" },
      { type: "step", step: "designer", status: "done" },
      { type: "step", step: "builder", status: "started" },
      { type: "step", step: "builder", status: "done" },
      { type: "step", step: "reviewer", status: "started" },
      { type: "step", step: "reviewer", status: "done" },
    ]);
    expect(s.setStep.mock.calls.map((c) => c[0])).toEqual([
      "planner",
      "designer",
      "builder",
      "reviewer",
    ]);
    const [site] = s.complete.mock.calls[0]! as [{ locales: string[] }];
    expect(site.locales).toEqual(["ru", "uz-Cyrl"]);
    expect(s.fail).not.toHaveBeenCalled();
  });

  it("announces a fix round after the reviewer", async () => {
    const deps = fakeGenerationDeps("ok");
    deps.aiReview = vi
      .fn()
      .mockResolvedValueOnce([{ target: "hero", message: "typo", severity: "error", source: "ai" }])
      .mockResolvedValueOnce([]);
    const { events } = await run(deps);
    expect(events).toContainEqual({
      type: "step",
      step: "builder",
      status: "started",
      fixRound: 1,
    });
    expect(events.at(-1)?.type).toBe("done");
  });

  it("marks the generation as failed (refund) when an agent throws", async () => {
    const { result, s } = await run(fakeGenerationDeps("fail"));
    expect(result).toEqual({ type: "error", code: "internal", requests: {} });
    expect(s.fail).toHaveBeenCalledWith(
      expect.stringContaining("Fake planner failure"),
      {},
      { input: 0, output: 0 },
    );
    expect(s.complete).not.toHaveBeenCalled();
  });

  it("reports a missing API key as aiUnavailable", async () => {
    const deps = fakeGenerationDeps("ok");
    deps.planner = async () => {
      throw new AiConfigError("no key");
    };
    const { result } = await run(deps);
    expect(result).toEqual({ type: "error", code: "aiUnavailable", requests: {} });
  });

  it("fails when the graph ends in failed", async () => {
    const deps = fakeGenerationDeps("ok");
    const designer = deps.designer;
    deps.designer = async (i, c) => {
      const d = await designer(i, c);
      return { ...d, theme: { ...d.theme, colors: { ...d.theme.colors, foreground: "#fafafa" } } };
    };
    const { result, s } = await run(deps);
    expect(result).toEqual({ type: "error", code: "failed", requests: {} });
    expect(s.fail).toHaveBeenCalledWith(
      expect.stringContaining("Contrast"),
      {},
      { input: 0, output: 0 },
    );
  });

  it("does not report success if the generation was closed meanwhile", async () => {
    const s = store();
    s.complete.mockResolvedValueOnce(null);
    const { result } = await run(fakeGenerationDeps("ok"), s);
    expect(result).toEqual({ type: "error", code: "timeout", requests: {} });
  });

  it("counts AI requests per step, live and in the result", async () => {
    const base = fakeGenerationDeps("ok");
    const deps = {
      ...base,
      planner: async (...args: Parameters<typeof base.planner>) => {
        recordAiRequest("planner");
        recordAiRequest("planner"); // повторная попытка после ошибки в ответе
        return base.planner(...args);
      },
      designer: async (...args: Parameters<typeof base.designer>) => {
        recordAiRequest("designer");
        return base.designer(...args);
      },
      aiReview: async (...args: Parameters<typeof base.aiReview>) => {
        recordAiRequest("reviewer");
        return base.aiReview(...args);
      },
    };
    const { events, result, s } = await run(deps);
    const requests = { planner: 2, designer: 1, reviewer: 1 };
    expect(result).toEqual({ type: "done", versionId: "v1", versionNumber: 1, requests });
    expect(events.filter((e) => e.type === "usage")).toHaveLength(4);
    expect(s.complete.mock.calls[0]![1]).toEqual({
      reviewAttempts: 0,
      requests,
      tokens: { input: 0, output: 0 },
    });
    // Счётчик сохраняется в базе по ходу генерации — видно после перезагрузки страницы.
    expect(s.setStep.mock.calls[1]![0]).toBe("designer");
    expect(s.setStep.mock.calls[1]![1]).toMatchObject({ planner: 2 });
  });

  it("does not count requests outside a generation", () => {
    expect(() => recordAiRequest("planner")).not.toThrow();
  });
});
