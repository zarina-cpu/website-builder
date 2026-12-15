import "server-only";

import { and, eq } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { siteVersions } from "@/lib/db/schema";

/** Версия сайта пользователя или undefined. userId первым — фильтр по владельцу нельзя забыть. */
export async function getSiteVersion(userId: string, versionId: string) {
  const [row] = await getDb()
    .select({ id: siteVersions.id, content: siteVersions.content })
    .from(siteVersions)
    .where(and(eq(siteVersions.id, versionId), eq(siteVersions.userId, userId)));
  return row;
}
