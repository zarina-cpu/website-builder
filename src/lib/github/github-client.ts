import "server-only";

import { connectGitHubMcp } from "./mcp-client";
import type { GitHubRepoClient } from "./repo-client";
import { createRestGitHubClient } from "./rest-client";

/**
 * Клиент для выгрузки: сначала GitHub MCP-сервер (SPEC §5.3), а если он недоступен
 * или не принимает токен — REST API GitHub с тем же интерфейсом. Переключение — только
 * до начала выгрузки, а не посреди неё.
 */
export async function openGitHubClient(token: string): Promise<GitHubRepoClient> {
  if (process.env.GITHUB_EXPORT_VIA === "rest") return createRestGitHubClient(token);
  try {
    return await connectGitHubMcp(token);
  } catch (error) {
    console.warn("GitHub MCP unavailable, falling back to REST:", (error as Error).message);
    return createRestGitHubClient(token);
  }
}
