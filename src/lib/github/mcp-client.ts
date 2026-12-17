import "server-only";

import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

import {
  classifyGitHubError,
  GitHubExportError,
  type GitHubRepoClient,
  type RepoRef,
} from "./repo-client";

/** Официальный удалённый GitHub MCP-сервер. */
export const GITHUB_MCP_URL = "https://api.githubcopilot.com/mcp/";

/**
 * Белый список (SPEC §5.3): агенту выгрузки доступны только эти инструменты. Сервер
 * получает тот же список в X-MCP-Tools, а callTool ниже дополнительно отказывает
 * в любом другом имени.
 */
export const ALLOWED_MCP_TOOLS = ["get_me", "create_repository", "push_files"] as const;
type AllowedTool = (typeof ALLOWED_MCP_TOOLS)[number];

const TIMEOUT_MS = 30_000;

/**
 * Подключиться к GitHub MCP от имени пользователя (его OAuth-токен) и проверить, что
 * нужные инструменты есть. Ошибка подключения — повод перейти на REST (github-client.ts).
 */
export async function connectGitHubMcp(
  token: string,
  url: string = GITHUB_MCP_URL,
): Promise<GitHubRepoClient> {
  const transport = new StreamableHTTPClientTransport(new URL(url), {
    requestInit: {
      headers: {
        Authorization: `Bearer ${token}`,
        "X-MCP-Toolsets": "context,repos",
        "X-MCP-Tools": ALLOWED_MCP_TOOLS.join(","),
      },
    },
  });
  const client = new Client({ name: "ai-website-builder", version: "1.0.0" });
  await client.connect(transport);

  try {
    const { tools } = await client.listTools(undefined, { timeout: TIMEOUT_MS });
    const names = new Set(tools.map((t) => t.name));
    const missing = ALLOWED_MCP_TOOLS.filter((t) => !names.has(t));
    if (missing.length) throw new Error(`GitHub MCP has no tools: ${missing.join(", ")}`);
  } catch (error) {
    await client.close().catch(() => {});
    throw error;
  }

  async function call(name: AllowedTool, args: Record<string, unknown>): Promise<unknown> {
    if (!(ALLOWED_MCP_TOOLS as readonly string[]).includes(name)) {
      throw new GitHubExportError("forbidden", `Tool ${name} is not allowed`);
    }
    const result = await client.callTool({ name, arguments: args }, { timeout: TIMEOUT_MS });
    const text = (result.content ?? []).map((c) => (c.type === "text" ? c.text : "")).join("\n");
    if (result.isError) {
      throw new GitHubExportError(
        classifyGitHubError(null, text),
        `${name}: ${text.slice(0, 300)}`,
      );
    }
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }

  return {
    via: "mcp",
    async getMe() {
      const me = (await call("get_me", {})) as { login?: string } | string;
      const login = typeof me === "object" ? me.login : undefined;
      if (!login) throw new GitHubExportError("failed", "get_me returned no login");
      return { login };
    },
    async createRepository(input) {
      const repo = await call("create_repository", {
        name: input.name,
        description: input.description,
        private: input.private,
        autoInit: true,
      });
      return repoRef(repo, input.name);
    },
    async pushFiles(input) {
      await call("push_files", { ...input });
    },
    close: () => client.close(),
  };
}

/** Ответ create_repository → ссылка на репозиторий (формат ответа сервера бывает разным). */
export function repoRef(raw: unknown, fallbackName: string): RepoRef {
  const r = (typeof raw === "object" && raw ? raw : {}) as Record<string, unknown>;
  const fullName = typeof r.full_name === "string" ? r.full_name : undefined;
  const htmlUrl = [r.html_url, r.url].find(
    (u): u is string => typeof u === "string" && u.startsWith("https://github.com/"),
  );
  const fromUrl = htmlUrl?.replace("https://github.com/", "").split("/");
  const ownerObj = r.owner as { login?: unknown } | undefined;
  const owner =
    (typeof ownerObj?.login === "string" ? ownerObj.login : undefined) ??
    fullName?.split("/")[0] ??
    fromUrl?.[0];
  const name =
    (typeof r.name === "string" ? r.name : undefined) ??
    fullName?.split("/")[1] ??
    fromUrl?.[1] ??
    fallbackName;
  if (!owner) throw new GitHubExportError("failed", "create_repository returned no owner");
  return {
    owner,
    name,
    url: `https://github.com/${owner}/${name}`,
    defaultBranch: typeof r.default_branch === "string" ? r.default_branch : "main",
  };
}
