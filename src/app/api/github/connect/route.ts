import { cookies } from "next/headers";
import { connection, NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth/current-user";
import { hitRateLimit } from "@/lib/rate-limit";
import { authorizeUrl, callbackUrl, gitHubConfig } from "@/lib/github/oauth";
import {
  appLocale,
  encodeState,
  newState,
  STATE_COOKIE,
  stateCookieOptions,
} from "@/lib/github/state";

/**
 * GET /api/github/connect?locale= — начать подключение GitHub (SPEC §5.1):
 * state в cookie → редирект на страницу разрешений GitHub.
 */
export async function GET(request: Request) {
  await connection();
  const locale = appLocale(new URL(request.url).searchParams.get("locale"));
  const user = await getSessionUser();
  if (!user) return NextResponse.redirect(new URL(`/${locale}/sign-in`, request.url));

  if (!(await hitRateLimit(user.id, "githubConnect")).ok) {
    return NextResponse.redirect(
      new URL(`/${locale}/dashboard/integrations?github=rateLimited`, request.url),
    );
  }

  const config = gitHubConfig();
  if (!config) {
    return NextResponse.redirect(
      new URL(`/${locale}/dashboard/integrations?github=notConfigured`, request.url),
    );
  }

  const state = newState(user.id, locale);
  (await cookies()).set(STATE_COOKIE, encodeState(state), stateCookieOptions());
  return NextResponse.redirect(authorizeUrl(config, state.state, callbackUrl(request.url)));
}
