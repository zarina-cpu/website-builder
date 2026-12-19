import { beforeEach, describe, expect, it, vi } from "vitest";

import { siteSchema } from "@/lib/site-schema";
import { coffeeShopSite } from "@/lib/site-schema/examples/coffee-shop";

const getSessionUser = vi.fn();
const getProject = vi.fn();
const getProjectSite = vi.fn();
const getProfile = vi.fn();
const countRecentUserMessages = vi.fn();
const addChatMessage = vi.fn(async () => ({ id: "m1" }));
vi.mock("server-only", () => ({}));
vi.mock("@vercel/functions", () => ({ waitUntil: () => {} }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
vi.mock("@/lib/auth/current-user", () => ({ getSessionUser }));
vi.mock("@/lib/db/queries/projects", () => ({ getProject }));
vi.mock("@/lib/db/queries/profiles", () => ({ getProfile }));
vi.mock("@/lib/projects/site", () => ({ getProjectSite }));
vi.mock("@/lib/db/queries/chat", () => ({
  addChatMessage,
  countRecentUserMessages,
  listChatMessages: async () => [],
}));
vi.mock("@/lib/db/queries/edits", () => ({ getChatEditUsage: vi.fn(), saveChatEdit: vi.fn() }));
vi.mock("@/lib/agents/edit/agents", () => ({ createDefaultEditGraph: vi.fn() }));

const { POST } = await import("./route");
const PROJECT_ID = "26c7addd-915d-4dab-8d7a-fdc183b68658";
const call = (body: unknown = { projectId: PROJECT_ID, message: "Сделай кнопку зелёной" }) =>
  POST(new Request("http://localhost/api/chat", { method: "POST", body: JSON.stringify(body) }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("GENERATION_FAKE_AI", "1");
  getSessionUser.mockResolvedValue({ id: "u1" });
  getProject.mockResolvedValue({ id: PROJECT_ID, name: "Кофейня" });
  getProfile.mockResolvedValue({ plan: "pro", planCredits: 50, bonusCredits: 0 });
  getProjectSite.mockResolvedValue({ site: siteSchema.parse(coffeeShopSite), isSample: false });
  countRecentUserMessages.mockResolvedValue(0);
});

describe("POST /api/chat — checks before the AI runs", () => {
  it("rejects strangers, empty or huge messages and foreign projects", async () => {
    getSessionUser.mockResolvedValueOnce(null);
    expect((await call()).status).toBe(401);
    expect((await call({ projectId: PROJECT_ID, message: "   " })).status).toBe(400);
    expect((await call({ projectId: PROJECT_ID, message: "x".repeat(10_000) })).status).toBe(400);
    getProject.mockResolvedValueOnce(null);
    expect((await call()).status).toBe(404);
    expect(addChatMessage).not.toHaveBeenCalled();
  });

  it("is closed on the free plan without credits (402 aiRequired)", async () => {
    getProfile.mockResolvedValueOnce({ plan: "free", planCredits: 0, bonusCredits: 0 });
    const response = await call();
    expect(response.status).toBe(402);
    expect(await response.json()).toEqual({ error: "aiRequired" });
    expect(addChatMessage).not.toHaveBeenCalled();
  });

  it("is open on the free plan when credits are left (credit pack)", async () => {
    getProfile.mockResolvedValueOnce({ plan: "free", planCredits: 0, bonusCredits: 20 });
    const response = await call();
    expect(response.status).toBe(200);
    await response.body?.cancel();
  });

  it("needs a Gemini key, a generated site and a calm pace", async () => {
    vi.stubEnv("GENERATION_FAKE_AI", "");
    vi.stubEnv("GOOGLE_API_KEY", "");
    expect(await (await call()).json()).toEqual({ error: "aiUnavailable" });
    vi.stubEnv("GENERATION_FAKE_AI", "1");
    countRecentUserMessages.mockResolvedValueOnce(1_000);
    expect((await call()).status).toBe(429);
    getProjectSite.mockResolvedValueOnce({ site: null, isSample: true });
    expect(await (await call()).json()).toEqual({ error: "noSite" });
    expect(addChatMessage).not.toHaveBeenCalled();
  });

  it("saves the user's message and opens an event stream", async () => {
    const response = await call();
    expect(response.headers.get("Content-Type")).toContain("text/event-stream");
    expect(addChatMessage).toHaveBeenCalledWith(
      "u1",
      PROJECT_ID,
      expect.objectContaining({ role: "user", content: "Сделай кнопку зелёной" }),
    );
    await response.body?.cancel();
  });
});
