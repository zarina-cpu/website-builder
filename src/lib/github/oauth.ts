import "server-only";

import { z } from "zod";

/**
 * GitHub OAuth App (SPEC §5.1): вход пользователя в GitHub и токен для выгрузки
 * сайта в его репозиторий. Ключи — GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET (только сервер).
 */

/** repo — создавать репозитории (в т. ч. приватные) и загружать файлы; read:user — логин. */
export const GITHUB_SCOPES = ["repo", "read:user"] as const;

const GITHUB = "https://github.com";
const API = "https://api.github.com";
const TIMEOUT_MS = 15_000;

export type GitHubConfig = { clientId: string; clientSecret: string };

/** null — GitHub не настроен (нет ключей OAuth App или ключа шифрования токенов). */
export function gitHubConfig(): GitHubConfig | null {
  const clientId = process.env.GITHUB_CLIENT_ID?.trim();
  const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret || !process.env.TOKEN_ENCRYPTION_KEY?.trim()) return null;
  return { clientId, clientSecret };
}

/** Адрес возврата из GitHub — должен совпадать с Callback URL в настройках OAuth App. */
export function callbackUrl(requestUrl: string): string {
  const base = process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(requestUrl).origin;
  return new URL("/api/github/callback", base).toString();
}

export function authorizeUrl(config: GitHubConfig, state: string, redirectUri: string): string {
  const url = new URL("/login/oauth/authorize", GITHUB);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", GITHUB_SCOPES.join(" "));
  url.searchParams.set("state", state);
  url.searchParams.set("allow_signup", "true");
  return url.toString();
}

export class GitHubOAuthError extends Error {
  constructor(
    readonly code: "denied" | "exchange" | "user" | "scope",
    message: string,
  ) {
    super(message);
  }
}

const tokenResponse = z.union([
  z.object({ access_token: z.string().min(1), scope: z.string().default("") }),
  z.object({ error: z.string(), error_description: z.string().optional() }),
]);

/** code → токен. GitHub отвечает 200 даже на ошибку — смотрим поле error. */
export async function exchangeCode(
  config: GitHubConfig,
  code: string,
  redirectUri: string,
): Promise<{ token: string; scopes: string[] }> {
  const response = await fetch(`${GITHUB}/login/oauth/access_token`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code,
      redirect_uri: redirectUri,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = tokenResponse.safeParse(await response.json().catch(() => null));
  if (!response.ok || !body.success || "error" in body.data) {
    throw new GitHubOAuthError("exchange", `Token exchange failed (${response.status})`);
  }
  const scopes = body.data.scope.split(/[,\s]+/).filter(Boolean);
  if (!scopes.includes("repo")) {
    throw new GitHubOAuthError("scope", "The repo scope was not granted");
  }
  return { token: body.data.access_token, scopes };
}

const userResponse = z.object({ login: z.string().min(1), id: z.number() });

export async function getGitHubUser(token: string): Promise<{ login: string; id: number }> {
  const response = await fetch(`${API}/user`, {
    headers: githubHeaders(token),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = userResponse.safeParse(await response.json().catch(() => null));
  if (!response.ok || !body.success) {
    throw new GitHubOAuthError("user", `Cannot read the GitHub user (${response.status})`);
  }
  return body.data;
}

/**
 * Отозвать доступ приложения (при отключении): токен перестаёт работать, а приложение
 * пропадает из «Authorized OAuth Apps» пользователя. Ошибки не бросаем — запись у нас
 * всё равно удаляется.
 */
export async function revokeGrant(config: GitHubConfig, token: string): Promise<boolean> {
  try {
    const response = await fetch(`${API}/applications/${config.clientId}/grant`, {
      method: "DELETE",
      headers: {
        ...githubHeaders(),
        Authorization: `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64")}`,
      },
      body: JSON.stringify({ access_token: token }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return response.status === 204 || response.status === 404;
  } catch {
    return false;
  }
}

export function githubHeaders(token?: string): Record<string, string> {
  return {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "ai-website-builder",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}
