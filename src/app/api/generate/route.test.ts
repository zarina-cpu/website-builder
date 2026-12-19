import { beforeEach, describe, expect, it, vi } from "vitest";

const getSessionUser = vi.fn();
const getProject = vi.fn();
const startGeneration = vi.fn();
const setGenerationStep = vi.fn(async () => {});
const completeGeneration = vi.fn(async () => ({ versionId: "v1", versionNumber: 1 }));
const failGeneration = vi.fn(async () => {});
vi.mock("server-only", () => ({}));
vi.mock("@vercel/functions", () => ({ waitUntil: () => {} }));
vi.mock("@/lib/auth/current-user", () => ({ getSessionUser }));
vi.mock("@/lib/db/queries/projects", () => ({ getProject }));
vi.mock("@/lib/db/queries/generations", () => ({
  startGeneration,
  setGenerationStep,
  completeGeneration,
  failGeneration,
}));
vi.mock("@/lib/agents/generate", () => ({ createDefaultGenerationDeps: () => ({}) }));

const { POST } = await import("./route");
const PROJECT_ID = "26c7addd-915d-4dab-8d7a-fdc183b68658";
const call = (body: unknown = { projectId: PROJECT_ID }) =>
  POST(
    new Request("http://localhost/api/generate", { method: "POST", body: JSON.stringify(body) }),
  );

/** Читает поток SSE до конца и возвращает типы событий. */
async function eventTypes(response: Response) {
  const text = await response.text();
  return [...text.matchAll(/^event: (\w+)$/gm)].map((m) => m[1]);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("GENERATION_FAKE_AI", "1");
  vi.stubEnv("GOOGLE_API_KEY", "");
  getSessionUser.mockResolvedValue({ id: "u1" });
  getProject.mockResolvedValue({
    id: PROJECT_ID,
    name: "Кофейня",
    brief: "Кофейня в Ташкенте с доставкой",
    siteType: "landing",
    locales: ["ru", "uz"],
    defaultLocale: "ru",
  });
  startGeneration.mockResolvedValue({ ok: true, generationId: "g1" });
});

describe("POST /api/generate", () => {
  it("streams progress and saves the finished site", async () => {
    const response = await call();
    expect(response.headers.get("Content-Type")).toContain("text/event-stream");
    const events = await eventTypes(response);
    expect(events[0]).toBe("started");
    expect(events.at(-1)).toBe("done");
    expect(events).toContain("step");
    expect(startGeneration).toHaveBeenCalledWith("u1", PROJECT_ID);
    expect(completeGeneration).toHaveBeenCalledTimes(1);
    expect(failGeneration).not.toHaveBeenCalled();
  }, 20_000);

  it("marks a failed run as failed (the credit is returned there)", async () => {
    vi.stubEnv("GENERATION_FAKE_AI", "fail");
    const events = await eventTypes(await call());
    expect(events.at(-1)).toBe("error");
    expect(failGeneration).toHaveBeenCalledTimes(1);
    expect(completeGeneration).not.toHaveBeenCalled();
  }, 20_000);

  it("never charges a credit when the request can't run", async () => {
    getSessionUser.mockResolvedValueOnce(null);
    expect((await call()).status).toBe(401);
    expect((await call({ projectId: "nope" })).status).toBe(400);
    getProject.mockResolvedValueOnce(null);
    expect((await call()).status).toBe(404);
    vi.stubEnv("GENERATION_FAKE_AI", "");
    const noKey = await call();
    expect(noKey.status).toBe(503);
    expect(await noKey.json()).toEqual({ error: "aiUnavailable" });
    expect(startGeneration).not.toHaveBeenCalled();
  });

  it.each([
    ["noCredits", 402],
    ["busy", 409],
    ["rateLimited", 429],
  ] as const)("answers %s with %i", async (error, status) => {
    startGeneration.mockResolvedValueOnce({ ok: false, error });
    const response = await call();
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error });
  });
});
