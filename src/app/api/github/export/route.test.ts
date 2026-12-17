import { beforeEach, describe, expect, it, vi } from "vitest";

import { GitHubExportError } from "@/lib/github/repo-client";
import { siteSchema } from "@/lib/site-schema";
import { coffeeShopSite } from "@/lib/site-schema/examples/coffee-shop";

const getSessionUser = vi.fn();
const getProject = vi.fn();
const setProjectRepoUrl = vi.fn();
const getProjectSite = vi.fn();
const getGitHubToken = vi.fn();
const exportToGitHub = vi.fn();
const close = vi.fn(async () => {});
const hitRateLimit = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/current-user", () => ({ getSessionUser }));
vi.mock("@/lib/db/queries/projects", () => ({ getProject, setProjectRepoUrl }));
vi.mock("@/lib/projects/site", () => ({ getProjectSite }));
vi.mock("@/lib/db/queries/integrations", () => ({ getGitHubToken }));
vi.mock("@/lib/github/github-client", () => ({ openGitHubClient: async () => ({ close }) }));
vi.mock("@/lib/github/export", async (original) => ({
  ...(await original<typeof import("@/lib/github/export")>()),
  exportToGitHub,
}));
vi.mock("@/lib/rate-limit", () => ({
  hitRateLimit,
  rateLimitedResponse: () => Response.json({ error: "rateLimited" }, { status: 429 }),
}));

const { POST } = await import("./route");
const PROJECT_ID = "26c7addd-915d-4dab-8d7a-fdc183b68658";
const create = { mode: "create", projectId: PROJECT_ID, repoName: "kofe", private: true };
const call = (body: unknown = create) =>
  POST(
    new Request("http://localhost/api/github/export", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  );
const repo = { owner: "zarina-cpu", name: "kofe", url: "https://github.com/zarina-cpu/kofe" };

beforeEach(() => {
  vi.clearAllMocks();
  getSessionUser.mockResolvedValue({ id: "u1" });
  hitRateLimit.mockResolvedValue({ ok: true });
  getProject.mockResolvedValue({ id: PROJECT_ID, name: "Кофейня", githubRepoUrl: null });
  getProjectSite.mockResolvedValue({ site: siteSchema.parse(coffeeShopSite), isSample: false });
  getGitHubToken.mockResolvedValue("gho_test");
  exportToGitHub.mockResolvedValue({ repo, created: true, via: "mcp" });
});

describe("POST /api/github/export", () => {
  it("creates the repository, saves its link and closes the client", async () => {
    expect(await (await call()).json()).toEqual({ repoUrl: repo.url, created: true });
    expect(exportToGitHub.mock.calls[0]![0]).toMatchObject({
      create: { name: "kofe", private: true, autoSuffix: false },
    });
    expect(setProjectRepoUrl).toHaveBeenCalledWith("u1", PROJECT_ID, repo.url);
    expect(close).toHaveBeenCalled();
  });

  it("updates the repository the project was exported to", async () => {
    getProject.mockResolvedValueOnce({ id: PROJECT_ID, name: "Кофейня", githubRepoUrl: repo.url });
    exportToGitHub.mockResolvedValueOnce({ repo, created: false, via: "rest" });
    expect(await (await call({ mode: "update", projectId: PROJECT_ID })).json()).toEqual({
      repoUrl: repo.url,
      created: false,
    });
    expect(exportToGitHub.mock.calls[0]![0].update).toMatchObject({
      owner: "zarina-cpu",
      name: "kofe",
    });
  });

  it("checks everything before touching GitHub", async () => {
    getSessionUser.mockResolvedValueOnce(null);
    expect((await call()).status).toBe(401);
    hitRateLimit.mockResolvedValueOnce({ ok: false, retryAfterSeconds: 9 });
    expect((await call()).status).toBe(429);
    expect((await call({ ...create, repoName: "bad name!" })).status).toBe(400);
    getProject.mockResolvedValueOnce(null);
    expect((await call()).status).toBe(404);
    getGitHubToken.mockResolvedValueOnce(null);
    expect(await (await call()).json()).toEqual({ error: "notConnected" });
    expect(await (await call({ mode: "update", projectId: PROJECT_ID })).json()).toEqual({
      error: "repoMissing",
    });
    expect(exportToGitHub).not.toHaveBeenCalled();
  });

  it("turns GitHub failures into codes the dialog can show", async () => {
    exportToGitHub.mockRejectedValueOnce(new GitHubExportError("unauthorized", "Bad credentials"));
    const revoked = await call();
    expect(revoked.status).toBe(401);
    expect(await revoked.json()).toEqual({ error: "notConnected" });
    exportToGitHub.mockRejectedValueOnce(new GitHubExportError("nameTaken", "exists"));
    expect(await (await call()).json()).toEqual({ error: "nameTaken" });
    exportToGitHub.mockRejectedValueOnce(new Error("socket hang up"));
    expect((await call()).status).toBe(502);
    expect(setProjectRepoUrl).not.toHaveBeenCalled();
  });
});
