import JSZip from "jszip";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { siteSchema } from "@/lib/site-schema";
import { coffeeShopSite } from "@/lib/site-schema/examples/coffee-shop";

const getSessionUser = vi.fn();
const getProject = vi.fn();
const getProjectSite = vi.fn();
const hitRateLimit = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/lib/auth/current-user", () => ({ getSessionUser }));
vi.mock("@/lib/db/queries/projects", () => ({ getProject }));
vi.mock("@/lib/projects/site", () => ({ getProjectSite }));
vi.mock("@/lib/rate-limit", () => ({
  hitRateLimit,
  rateLimitedResponse: (retry: number) =>
    Response.json(
      { error: "rateLimited" },
      { status: 429, headers: { "Retry-After": `${retry}` } },
    ),
}));

const { GET } = await import("./route");
const PROJECT_ID = "26c7addd-915d-4dab-8d7a-fdc183b68658";
const call = (projectId: string | null = PROJECT_ID) =>
  GET(new Request(`http://localhost/api/export/zip${projectId ? `?projectId=${projectId}` : ""}`));
const site = siteSchema.parse(coffeeShopSite);

beforeEach(() => {
  vi.clearAllMocks();
  getSessionUser.mockResolvedValue({ id: "u1" });
  hitRateLimit.mockResolvedValue({ ok: true });
  getProject.mockResolvedValue({ id: PROJECT_ID, name: "Кофейня Тонг" });
  getProjectSite.mockResolvedValue({ site, isSample: false });
});

describe("GET /api/export/zip", () => {
  it("returns the owner's site as a ZIP with a Next.js project inside", async () => {
    const response = await call();
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/zip");
    const name = /filename="(.+)\.zip"/.exec(
      response.headers.get("Content-Disposition") ?? "",
    )?.[1];
    expect(name).toMatch(/^[a-z0-9-]+$/);
    const zip = await JSZip.loadAsync(await response.arrayBuffer());
    expect(zip.file(`${name}/package.json`)).toBeTruthy();
    expect(getProject).toHaveBeenCalledWith("u1", PROJECT_ID);
  });

  it("refuses strangers, bad ids, foreign projects and sample sites", async () => {
    getSessionUser.mockResolvedValueOnce(null);
    expect((await call()).status).toBe(401);
    expect((await call("not-a-uuid")).status).toBe(400);
    expect((await call(null)).status).toBe(400);
    getProject.mockResolvedValueOnce(null);
    expect((await call()).status).toBe(404);
    getProjectSite.mockResolvedValueOnce({ site, isSample: true });
    const noSite = await call();
    expect(noSite.status).toBe(409);
    expect(await noSite.json()).toEqual({ error: "noSite" });
  });

  it("answers 429 before building anything when the limit is hit", async () => {
    hitRateLimit.mockResolvedValueOnce({ ok: false, retryAfterSeconds: 30 });
    const response = await call();
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("30");
    expect(hitRateLimit).toHaveBeenCalledWith("u1", "zipExport");
    expect(getProject).not.toHaveBeenCalled();
  });
});
