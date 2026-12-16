import "server-only";

import { randomBytes, timingSafeEqual } from "node:crypto";

import { z } from "zod";

import { routing, type AppLocale } from "@/i18n/routing";

/**
 * Защита OAuth от подделки (CSRF): случайный state уходит в GitHub и одновременно
 * лежит в httpOnly-cookie. В callback они должны совпасть, а пользователь сессии —
 * быть тем же, кто начал подключение.
 */
export const STATE_COOKIE = "gh_oauth";
export const STATE_MAX_AGE = 10 * 60;

const stateSchema = z.object({
  state: z.string().min(32),
  userId: z.string(),
  locale: z.enum(routing.locales),
});
export type OAuthState = z.infer<typeof stateSchema>;

export function newState(userId: string, locale: AppLocale): OAuthState {
  return { state: randomBytes(32).toString("base64url"), userId, locale };
}

export function encodeState(state: OAuthState) {
  return Buffer.from(JSON.stringify(state)).toString("base64url");
}

export function decodeState(cookie: string | undefined): OAuthState | null {
  if (!cookie) return null;
  try {
    const parsed = stateSchema.safeParse(JSON.parse(Buffer.from(cookie, "base64url").toString()));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function sameState(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function stateCookieOptions(maxAge = STATE_MAX_AGE) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/api/github",
    maxAge,
  };
}

export function appLocale(value: string | null | undefined): AppLocale {
  return (routing.locales as readonly string[]).includes(value ?? "")
    ? (value as AppLocale)
    : routing.defaultLocale;
}
