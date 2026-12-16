import { cookies } from "next/headers";
import { connection, NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth/current-user";
import { saveGitHubConnection } from "@/lib/db/queries/integrations";
import type { GitHubConnectResult } from "@/lib/github/connect-result";
import {
  callbackUrl,
  exchangeCode,
  getGitHubUser,
  gitHubConfig,
  GitHubOAuthError,
} from "@/lib/github/oauth";
import {
  appLocale,
  decodeState,
  sameState,
  STATE_COOKIE,
  stateCookieOptions,
} from "@/lib/github/state";

/**
 * GET /api/github/callback?code&state — GitHub вернул пользователя (SPEC §5.1).
 * Проверяем state и сессию, меняем code на токен, шифруем и сохраняем его.
 * Итог — редирект в «Интеграции» с ?github=<результат>.
 */
export async function GET(request: Request) {
  await connection();
  const params = new URL(request.url).searchParams;
  const store = await cookies();
  const saved = decodeState(store.get(STATE_COOKIE)?.value);
  store.set(STATE_COOKIE, "", stateCookieOptions(0));

  const locale = saved?.locale ?? appLocale(null);
  const done = (result: GitHubConnectResult) =>
    NextResponse.redirect(
      new URL(`/${locale}/dashboard/integrations?github=${result}`, request.url),
    );

  const user = await getSessionUser();
  if (!user) return NextResponse.redirect(new URL(`/${locale}/sign-in`, request.url));

  const state = params.get("state");
  if (!saved || !state || saved.userId !== user.id || !sameState(saved.state, state)) {
    return done("state");
  }
  if (params.get("error")) return done("denied");

  const config = gitHubConfig();
  if (!config) return done("notConfigured");
  const code = params.get("code");
  if (!code) return done("exchange");

  try {
    const { token, scopes } = await exchangeCode(config, code, callbackUrl(request.url));
    const account = await getGitHubUser(token);
    await saveGitHubConnection(user.id, { login: account.login, token, scopes });
    return done("connected");
  } catch (error) {
    if (error instanceof GitHubOAuthError)
      return done(error.code === "denied" ? "denied" : error.code);
    console.error("GitHub connect failed", error);
    return done("error");
  }
}
