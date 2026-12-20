import "server-only";

import { and, desc, eq, isNull, lt, max } from "drizzle-orm";

import { changedSections } from "@/lib/agents/edit/apply";
import { getDb } from "@/lib/db";
import { projects, siteVersions } from "@/lib/db/schema";
import { siteSchema } from "@/lib/site-schema";

/** Версия сайта пользователя или undefined. userId первым — фильтр по владельцу нельзя забыть. */
export async function getSiteVersion(userId: string, versionId: string, projectId?: string) {
  const [row] = await getDb()
    .select({ id: siteVersions.id, content: siteVersions.content })
    .from(siteVersions)
    .where(
      and(
        eq(siteVersions.id, versionId),
        eq(siteVersions.userId, userId),
        projectId ? eq(siteVersions.projectId, projectId) : undefined,
      ),
    );
  return row;
}

/** Версия в истории (без содержимого сайта). */
export type SiteVersionItem = {
  id: string;
  versionNumber: number;
  source: "generation" | "chat_edit" | "restore" | "template" | "manual";
  summary: string | null;
  restoredFromNumber: number | null;
  changedSectionIds: string[];
  createdAt: string;
};

/** Сколько версий показываем в истории. */
export const VERSION_HISTORY_LIMIT = 50;

/** История версий проекта — от новых к старым. */
export async function listSiteVersions(
  userId: string,
  projectId: string,
  limit = VERSION_HISTORY_LIMIT,
): Promise<SiteVersionItem[]> {
  const rows = await getDb()
    .select({
      id: siteVersions.id,
      versionNumber: siteVersions.versionNumber,
      source: siteVersions.source,
      summary: siteVersions.summary,
      restoredFromNumber: siteVersions.restoredFromNumber,
      changedSectionIds: siteVersions.changedSectionIds,
      createdAt: siteVersions.createdAt,
    })
    .from(siteVersions)
    .where(and(eq(siteVersions.projectId, projectId), eq(siteVersions.userId, userId)))
    .orderBy(desc(siteVersions.versionNumber))
    .limit(limit);
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

export type RestoreResult =
  | { ok: true; versionId: string; versionNumber: number; changedSectionIds: string[] }
  | { ok: false; error: "notFound" | "current" | "conflict" | "noPrevious" };

/**
 * Откат (SPEC §1.3): новая версия source = restore с копией содержимого выбранной.
 * История не переписывается. Одна транзакция с блокировкой проекта.
 *
 * target: { versionId } — вернуть эту версию;
 *         { undoOf } — отменить правку: вернуть версию, предшествующую undoOf
 *         (только если undoOf всё ещё текущая, иначе conflict).
 */
export async function restoreSiteVersion(
  userId: string,
  projectId: string,
  target: { versionId: string } | { undoOf: string },
): Promise<RestoreResult> {
  return getDb().transaction(async (tx) => {
    const [project] = await tx
      .select({ currentVersionId: projects.currentVersionId })
      .from(projects)
      .where(
        and(eq(projects.id, projectId), eq(projects.userId, userId), isNull(projects.deletedAt)),
      )
      .for("update");
    if (!project?.currentVersionId) return { ok: false, error: "notFound" } as const;

    const version = (id: string) =>
      tx
        .select({
          id: siteVersions.id,
          versionNumber: siteVersions.versionNumber,
          content: siteVersions.content,
        })
        .from(siteVersions)
        .where(
          and(
            eq(siteVersions.id, id),
            eq(siteVersions.projectId, projectId),
            eq(siteVersions.userId, userId),
          ),
        )
        .then((rows) => rows[0]);

    let sourceVersion: Awaited<ReturnType<typeof version>>;
    if ("undoOf" in target) {
      if (target.undoOf !== project.currentVersionId) {
        return { ok: false, error: "conflict" } as const;
      }
      const edited = await version(target.undoOf);
      if (!edited) return { ok: false, error: "notFound" } as const;
      const [previous] = await tx
        .select({ id: siteVersions.id })
        .from(siteVersions)
        .where(
          and(
            eq(siteVersions.projectId, projectId),
            eq(siteVersions.userId, userId),
            lt(siteVersions.versionNumber, edited.versionNumber),
          ),
        )
        .orderBy(desc(siteVersions.versionNumber))
        .limit(1);
      if (!previous) return { ok: false, error: "noPrevious" } as const;
      sourceVersion = await version(previous.id);
    } else {
      if (target.versionId === project.currentVersionId) {
        return { ok: false, error: "current" } as const;
      }
      sourceVersion = await version(target.versionId);
    }
    if (!sourceVersion) return { ok: false, error: "notFound" } as const;

    const current = await version(project.currentVersionId);
    const before = siteSchema.safeParse(current?.content);
    const after = siteSchema.safeParse(sourceVersion.content);
    const changedSectionIds =
      before.success && after.success ? changedSections(before.data, after.data) : [];

    const [last] = await tx
      .select({ value: max(siteVersions.versionNumber) })
      .from(siteVersions)
      .where(eq(siteVersions.projectId, projectId));
    const versionNumber = (last?.value ?? 0) + 1;

    const [created] = await tx
      .insert(siteVersions)
      .values({
        projectId,
        userId,
        versionNumber,
        content: sourceVersion.content,
        source: "restore",
        restoredFromNumber: sourceVersion.versionNumber,
        changedSectionIds,
      })
      .returning({ id: siteVersions.id });

    await tx
      .update(projects)
      .set({ currentVersionId: created!.id, status: "ready" })
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)));

    return { ok: true, versionId: created!.id, versionNumber, changedSectionIds } as const;
  });
}
