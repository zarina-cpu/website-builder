import "server-only";

import { githubHeaders } from "./oauth";
import {
  classifyGitHubError,
  GitHubExportError,
  type GitHubRepoClient,
  type RepoRef,
} from "./repo-client";

const API = "https://api.github.com";
const TIMEOUT_MS = 30_000;

/**
 * Запасной путь выгрузки — REST API GitHub (если MCP-сервер недоступен).
 * Файлы — одним коммитом через Git Data API: дерево с содержимым файлов → коммит → ref.
 */
export function createRestGitHubClient(token: string): GitHubRepoClient {
  async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
    const response = await fetch(`${API}${path}`, {
      method,
      headers: { ...githubHeaders(token), ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const text = await response.text();
    if (!response.ok) {
      throw new GitHubExportError(
        classifyGitHubError(response.status, text),
        `${method} ${path}: ${response.status} ${text.slice(0, 300)}`,
      );
    }
    return (text ? JSON.parse(text) : null) as T;
  }

  return {
    via: "rest",
    async getMe() {
      return { login: (await api<{ login: string }>("GET", "/user")).login };
    },
    async createRepository(input) {
      const repo = await api<{
        name: string;
        html_url: string;
        default_branch?: string;
        owner: { login: string };
      }>("POST", "/user/repos", { ...input, auto_init: true });
      return {
        owner: repo.owner.login,
        name: repo.name,
        url: repo.html_url,
        defaultBranch: repo.default_branch ?? "main",
      } satisfies RepoRef;
    },
    async pushFiles({ owner, repo, branch, files, message }) {
      const base = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
      const ref = await api<{ object: { sha: string } }>(
        "GET",
        `${base}/git/ref/heads/${encodeURIComponent(branch)}`,
      );
      const parent = await api<{ tree: { sha: string } }>(
        "GET",
        `${base}/git/commits/${ref.object.sha}`,
      );
      const tree = await api<{ sha: string }>("POST", `${base}/git/trees`, {
        base_tree: parent.tree.sha,
        tree: files.map((f) => ({
          path: f.path,
          mode: "100644",
          type: "blob",
          content: f.content,
        })),
      });
      const commit = await api<{ sha: string }>("POST", `${base}/git/commits`, {
        message,
        tree: tree.sha,
        parents: [ref.object.sha],
      });
      await api("PATCH", `${base}/git/refs/heads/${encodeURIComponent(branch)}`, {
        sha: commit.sha,
      });
    },
    close: async () => {},
  };
}
