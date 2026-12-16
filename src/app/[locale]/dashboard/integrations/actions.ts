"use server";

import { refresh } from "next/cache";

import { getSessionUser } from "@/lib/auth/current-user";
import { deleteGitHubConnection } from "@/lib/db/queries/integrations";
import { gitHubConfig, revokeGrant } from "@/lib/github/oauth";

/**
 * Отключить GitHub: удаляем токен у нас и отзываем доступ приложения в GitHub
 * (если GitHub недоступен — токен у нас всё равно удалён).
 */
export async function disconnectGitHubAction(): Promise<
  { ok: true; revoked: boolean } | { ok: false; error: "unauthorized" | "generic" }
> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "unauthorized" };
  try {
    const token = await deleteGitHubConnection(user.id);
    const config = gitHubConfig();
    const revoked = token && config ? await revokeGrant(config, token) : true;
    refresh();
    return { ok: true, revoked };
  } catch (error) {
    console.error("GitHub disconnect failed", error);
    return { ok: false, error: "generic" };
  }
}
