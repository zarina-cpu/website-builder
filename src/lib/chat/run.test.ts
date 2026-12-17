import { describe, expect, it, vi } from "vitest";

import { createEditGraph, type EditDeps } from "@/lib/agents/edit/graph";
import { fakeEditDeps } from "@/lib/agents/edit/fake-deps";
import { AiConfigError } from "@/lib/agents/llm";
import { fillUzCyrl, siteSchema } from "@/lib/site-schema";
import { coffeeShopSite } from "@/lib/site-schema/examples/coffee-shop";

import type { ChatEvent } from "./events";
import { runChatTurn, type ChatStore } from "./run";

vi.mock("server-only", () => ({}));

const site = fillUzCyrl(siteSchema.parse(coffeeShopSite));

function store(overrides: Partial<ChatStore> = {}) {
  const s = {
    usage: vi.fn(async () => ({ used: 3, limit: 30 })),
    saveEdit: vi.fn<ChatStore["saveEdit"]>(async () => ({
      ok: true,
      versionId: "v2",
      versionNumber: 2,
    })),
    reply: vi.fn<ChatStore["reply"]>(async (m) => ({
      id: "a1",
      role: "assistant",
      content: m.content,
      action: m.action,
      resultVersionId: m.resultVersionId ?? null,
      createdAt: "2026-12-16T00:00:00.000Z",
    })),
    text: vi.fn<ChatStore["text"]>(async (locale, key) => `${locale}:${key}`),
    ...overrides,
  };
  return s;
}

async function run(message: string, deps: EditDeps = fakeEditDeps("fast"), s = store()) {
  const events: ChatEvent[] = [];
  const result = await runChatTurn({
    graph: createEditGraph(deps),
    input: { site, message, history: [] },
    uiLocale: "en",
    store: s,
    emit: (e) => events.push(e),
  });
  return { events, result, s };
}

describe("runChatTurn", () => {
  it("saves an edit and reports the changed sections", async () => {
    const { events, result, s } = await run("Новый заголовок");
    expect(events.filter((e) => e.type === "step").map((e) => e.type === "step" && e.step)).toEqual(
      ["router", "editor", "reviewer"],
    );
    expect(result).toMatchObject({
      type: "reply",
      message: { action: "edit", resultVersionId: "v2" },
      edit: { versionId: "v2", changedSectionIds: ["hero"] },
      usage: { used: 4, limit: 30 },
    });
    const saved = vi.mocked(s.saveEdit).mock.calls[0]![0];
    const hero = saved.site.pages[0]!.sections[0]!;
    expect(hero.type === "hero" && hero.props.title["uz-Cyrl"]).toBe("Новый заголовок");
  });

  it("answers questions without saving", async () => {
    const { result, s } = await run("Что ты умеешь?");
    expect(result).toMatchObject({ type: "reply", message: { action: "answer" } });
    expect(s.saveEdit).not.toHaveBeenCalled();
  });

  it("stops before editing when the daily limit is used up", async () => {
    const deps = fakeEditDeps("fast");
    const edit = vi.spyOn(deps, "edit");
    const s = store({ usage: vi.fn(async () => ({ used: 30, limit: 30 })) });
    const { result } = await run("Новый заголовок", deps, s);
    expect(result).toMatchObject({
      type: "reply",
      message: { action: "rejected", content: "ru:limit" },
    });
    expect(edit).not.toHaveBeenCalled();
    expect(s.saveEdit).not.toHaveBeenCalled();
  });

  it("reports a conflict when the site changed meanwhile", async () => {
    const s = store({
      saveEdit: vi.fn(async () => ({ ok: false as const, error: "conflict" as const })),
    });
    const { result } = await run("Новый заголовок", fakeEditDeps("fast"), s);
    expect(result).toMatchObject({ message: { action: "rejected", content: "ru:conflict" } });
  });

  it("uses a fixed text for GitHub export", async () => {
    const { result } = await run("Загрузи на GitHub");
    expect(result).toMatchObject({
      message: { action: "github_export", content: "ru:githubConfirm" },
    });
  });

  it("explains a rejected edit", async () => {
    const deps = fakeEditDeps("fast");
    deps.edit = async () => ({
      ops: [{ op: "remove", path: "/pages/0/sections/0" }],
      summary: "x",
    });
    const { result } = await run("Убери первый экран", deps);
    expect(result).toMatchObject({ message: { action: "rejected", content: "ru:rejected" } });
  });

  it("turns exceptions into error events without a reply", async () => {
    const deps = fakeEditDeps("fast");
    deps.route = async () => {
      throw new AiConfigError("no key");
    };
    const { result, s } = await run("Привет", deps);
    expect(result).toEqual({ type: "error", code: "aiUnavailable" });
    expect(s.reply).not.toHaveBeenCalled();
  });
});
