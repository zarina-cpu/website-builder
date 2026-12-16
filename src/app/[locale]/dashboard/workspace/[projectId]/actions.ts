"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { getSessionUser } from "@/lib/auth/current-user";
import { restoreSiteVersion } from "@/lib/db/queries/site-versions";
import { projectIdSchema } from "@/lib/projects/schema";

/**
 * Откат версий сайта (SPEC §1.3, §4.1 «Отменить»). Возвращают код ошибки — текст
 * переводит браузер (Workspace.versions.errors.<код>).
 */
export type VersionActionError =
  "unauthorized" | "notFound" | "current" | "conflict" | "noPrevious" | "generic";
export type VersionActionResult =
  | { ok: true; data: { versionId: string; changedSectionIds: string[] } }
  | { ok: false; error: VersionActionError };

const idsSchema = z.object({ projectId: projectIdSchema, versionId: z.uuid() });

/** Вернуть выбранную версию (создаётся новая версия с её содержимым). */
export async function restoreVersionAction(
  projectId: string,
  versionId: string,
): Promise<VersionActionResult> {
  return run(projectId, versionId, (ids) => ({ versionId: ids.versionId }));
}

/** «Отменить» правку из чата: вернуть версию, которая была до неё. */
export async function undoEditAction(
  projectId: string,
  versionId: string,
): Promise<VersionActionResult> {
  return run(projectId, versionId, (ids) => ({ undoOf: ids.versionId }));
}

async function run(
  projectId: string,
  versionId: string,
  target: (ids: { versionId: string }) => { versionId: string } | { undoOf: string },
): Promise<VersionActionResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "unauthorized" };

  const ids = idsSchema.safeParse({ projectId, versionId });
  if (!ids.success) return { ok: false, error: "notFound" };

  try {
    const result = await restoreSiteVersion(user.id, ids.data.projectId, target(ids.data));
    if (!result.ok) return result;
    refresh();
    return {
      ok: true,
      data: { versionId: result.versionId, changedSectionIds: result.changedSectionIds },
    };
  } catch (error) {
    console.error("Version restore failed", error);
    return { ok: false, error: "generic" };
  }
}
