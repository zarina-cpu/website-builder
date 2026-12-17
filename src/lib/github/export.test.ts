import { describe, expect, it, vi } from "vitest";

import {
  exportToGitHub,
  INITIAL_COMMIT,
  parseRepoUrl,
  repoNameSchema,
  UPDATE_COMMIT,
} from "./export";
import { repoRef } from "./mcp-client";
import { classifyGitHubError, GitHubExportError, type GitHubRepoClient } from "./repo-client";

vi.mock("server-only", () => ({}));
vi.mock("@modelcontextprotocol/client", () => ({
  Client: class {},
  StreamableHTTPClientTransport: class {},
}));

const files = [{ path: "README.md", content: "# Site" }];
const noSleep = async () => {};

function fakeClient(opts: { taken?: string[]; pushFailures?: number } = {}) {
  let pushFailures = opts.pushFailures ?? 0;
  const created: string[] = [];
  const pushes: { repo: string; branch: string; message: string }[] = [];
  const client: GitHubRepoClient = {
    via: "mcp",
    getMe: async () => ({ login: "octo" }),
    createRepository: async ({ name }) => {
      if (opts.taken?.includes(name)) throw new GitHubExportError("nameTaken", "exists");
      created.push(name);
      return { owner: "octo", name, url: `https://github.com/octo/${name}`, defaultBranch: "main" };
    },
    pushFiles: async ({ repo, branch, message }) => {
      if (pushFailures-- > 0) throw new GitHubExportError("repoMissing", "Git Repository is empty");
      pushes.push({ repo, branch, message });
    },
    close: async () => {},
  };
  return { client, created, pushes };
}

describe("exportToGitHub", () => {
  it("creates a repository and pushes all files in one commit", async () => {
    const { client, created, pushes } = fakeClient();
    const result = await exportToGitHub({
      client,
      files,
      create: { name: "kofe", private: true, description: "d", autoSuffix: true },
      sleep: noSleep,
    });
    expect(created).toEqual(["kofe"]);
    expect(pushes).toEqual([{ repo: "kofe", branch: "main", message: INITIAL_COMMIT }]);
    expect(result).toMatchObject({ created: true, repo: { url: "https://github.com/octo/kofe" } });
  });

  it("adds a suffix when the default name is taken", async () => {
    const { client, created } = fakeClient({ taken: ["kofe", "kofe-2"] });
    const result = await exportToGitHub({
      client,
      files,
      create: { name: "kofe", private: false, description: "", autoSuffix: true },
      sleep: noSleep,
    });
    expect(created).toEqual(["kofe-3"]);
    expect(result.repo.name).toBe("kofe-3");
  });

  it("keeps a name typed by the user and reports it as taken", async () => {
    const { client, created } = fakeClient({ taken: ["my-site"] });
    await expect(
      exportToGitHub({
        client,
        files,
        create: { name: "my-site", private: true, description: "", autoSuffix: false },
        sleep: noSleep,
      }),
    ).rejects.toMatchObject({ code: "nameTaken" });
    expect(created).toEqual([]);
  });

  it("retries the push while a new repository is not ready", async () => {
    const { client, pushes } = fakeClient({ pushFailures: 2 });
    await exportToGitHub({
      client,
      files,
      create: { name: "kofe", private: true, description: "", autoSuffix: true },
      sleep: noSleep,
    });
    expect(pushes).toHaveLength(1);
  });

  it("updates an existing repository with a new commit", async () => {
    const { client, created, pushes } = fakeClient();
    const result = await exportToGitHub({
      client,
      files,
      update: { owner: "Octo", name: "kofe" },
      sleep: noSleep,
    });
    expect(created).toEqual([]);
    expect(pushes).toEqual([{ repo: "kofe", branch: "main", message: UPDATE_COMMIT }]);
    expect(result.created).toBe(false);
  });

  it("refuses to push into another account's repository", async () => {
    const { client } = fakeClient();
    await expect(
      exportToGitHub({ client, files, update: { owner: "someone", name: "kofe" }, sleep: noSleep }),
    ).rejects.toMatchObject({ code: "forbidden" });
  });
});

describe("helpers", () => {
  it("validates repository names", () => {
    expect(repoNameSchema.safeParse("kofeynya-tong").success).toBe(true);
    for (const bad of ["", "..", "a b", "кофе", "x.git", "a".repeat(101)]) {
      expect(repoNameSchema.safeParse(bad).success, bad).toBe(false);
    }
  });
  it("parses stored repository URLs", () => {
    expect(parseRepoUrl("https://github.com/octo/kofe")).toEqual({ owner: "octo", name: "kofe" });
    expect(parseRepoUrl("https://evil.com/octo/kofe")).toBeNull();
    expect(parseRepoUrl(null)).toBeNull();
  });
  it("reads different create_repository answers", () => {
    expect(repoRef({ full_name: "octo/kofe", default_branch: "master" }, "x")).toMatchObject({
      owner: "octo",
      name: "kofe",
      defaultBranch: "master",
    });
    expect(repoRef({ url: "https://github.com/octo/kofe" }, "x")).toMatchObject({
      owner: "octo",
      name: "kofe",
    });
    expect(() => repoRef("created", "x")).toThrow(GitHubExportError);
  });
  it("classifies GitHub errors", () => {
    expect(classifyGitHubError(422, "name already exists on this account")).toBe("nameTaken");
    expect(classifyGitHubError(401, "Bad credentials")).toBe("unauthorized");
    expect(classifyGitHubError(null, "API rate limit exceeded")).toBe("rateLimited");
    expect(classifyGitHubError(404, "Not Found")).toBe("repoMissing");
    expect(classifyGitHubError(500, "boom")).toBe("failed");
  });
});
