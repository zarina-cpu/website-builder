/**
 * Операции с репозиториями, нужные для выгрузки сайта (SPEC §5.3). Две реализации
 * с одним интерфейсом: через GitHub MCP-сервер (mcp-client.ts) и запасная — через
 * REST API GitHub (rest-client.ts), если MCP недоступен.
 */
export type RepoRef = { owner: string; name: string; url: string; defaultBranch: string };
export type RepoFile = { path: string; content: string };

export interface GitHubRepoClient {
  readonly via: "mcp" | "rest";
  getMe(): Promise<{ login: string }>;
  createRepository(input: {
    name: string;
    description: string;
    private: boolean;
  }): Promise<RepoRef>;
  pushFiles(input: {
    owner: string;
    repo: string;
    branch: string;
    files: RepoFile[];
    message: string;
  }): Promise<void>;
  close(): Promise<void>;
}

/** Коды ошибок выгрузки — их переводит браузер (Integrations.github.export.errors.<код>). */
export const GITHUB_EXPORT_ERRORS = [
  "unauthorized",
  "invalid",
  "notFound",
  "noSite",
  "notConnected",
  "nameTaken",
  "repoMissing",
  "forbidden",
  "rateLimited",
  "unavailable",
  "failed",
] as const;
export type GitHubExportErrorCode = (typeof GITHUB_EXPORT_ERRORS)[number];

export class GitHubExportError extends Error {
  constructor(
    readonly code: GitHubExportErrorCode,
    message: string,
  ) {
    super(message);
  }
}

/** Текст ошибки GitHub (REST или MCP) → наш код. */
export function classifyGitHubError(status: number | null, text: string): GitHubExportErrorCode {
  const t = text.toLowerCase();
  if (t.includes("name already exists") || (status === 422 && t.includes("already exists"))) {
    return "nameTaken";
  }
  if (status === 401 || t.includes("bad credentials") || t.includes("requires authentication")) {
    return "unauthorized";
  }
  if (t.includes("rate limit") || status === 429) return "rateLimited";
  if (status === 404 || t.includes("not found")) return "repoMissing";
  if (status === 403 || t.includes("resource not accessible") || t.includes("forbidden")) {
    return "forbidden";
  }
  return "failed";
}
