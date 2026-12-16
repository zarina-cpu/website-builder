import "server-only";

import { and, eq } from "drizzle-orm";

import { decryptToken, encryptToken } from "@/lib/crypto/token";
import { getDb } from "@/lib/db";
import { integrations } from "@/lib/db/schema";

// userId первым аргументом — фильтр по владельцу нельзя забыть.

/** Подключение GitHub для UI — без токена. */
export type GitHubConnection = { login: string; connectedAt: string };

export async function getGitHubConnection(userId: string): Promise<GitHubConnection | null> {
  const [row] = await getDb()
    .select({ login: integrations.accountLogin, createdAt: integrations.createdAt })
    .from(integrations)
    .where(and(eq(integrations.userId, userId), eq(integrations.provider, "github")));
  return row ? { login: row.login, connectedAt: row.createdAt.toISOString() } : null;
}

/** Сохранить (или заменить) подключение: токен шифруется до записи в базу. */
export async function saveGitHubConnection(
  userId: string,
  data: { login: string; token: string; scopes: string[] },
) {
  const values = {
    accountLogin: data.login,
    accessTokenEncrypted: encryptToken(data.token),
    scopes: data.scopes,
  };
  await getDb()
    .insert(integrations)
    .values({ userId, provider: "github", ...values })
    .onConflictDoUpdate({
      target: [integrations.userId, integrations.provider],
      set: { ...values, createdAt: new Date() },
    });
}

/** Токен GitHub только для серверного кода (выгрузка, шаг 6.4). */
export async function getGitHubToken(userId: string): Promise<string | null> {
  const [row] = await getDb()
    .select({ token: integrations.accessTokenEncrypted })
    .from(integrations)
    .where(and(eq(integrations.userId, userId), eq(integrations.provider, "github")));
  return row ? decryptToken(row.token) : null;
}

/** Удалить подключение; возвращает токен (чтобы отозвать его в GitHub) или null. */
export async function deleteGitHubConnection(userId: string): Promise<string | null> {
  const [row] = await getDb()
    .delete(integrations)
    .where(and(eq(integrations.userId, userId), eq(integrations.provider, "github")))
    .returning({ token: integrations.accessTokenEncrypted });
  if (!row) return null;
  try {
    return decryptToken(row.token);
  } catch {
    return null;
  }
}
