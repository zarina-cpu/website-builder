import "server-only";

import { and, count, desc, eq, isNull, sql } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { projects, siteVersions } from "@/lib/db/schema";
import type { Site } from "@/lib/site-schema";
import type { CreateProjectData } from "@/lib/projects/schema";

// Все функции принимают userId первым аргументом: фильтр по владельцу нельзя забыть.

const notDeleted = isNull(projects.deletedAt);

/** Проекты пользователя (без удалённых), свежие сверху. */
export function listProjects(userId: string) {
  return getDb()
    .select({
      id: projects.id,
      name: projects.name,
      siteType: projects.siteType,
      status: projects.status,
      locales: projects.locales,
      defaultLocale: projects.defaultLocale,
      updatedAt: projects.updatedAt,
      githubRepoUrl: projects.githubRepoUrl,
      /** Сайт уже сгенерирован (есть текущая версия). */
      hasSite: sql<boolean>`${projects.currentVersionId} is not null`,
    })
    .from(projects)
    .where(and(eq(projects.userId, userId), notDeleted))
    .orderBy(desc(projects.updatedAt));
}

export type ProjectListItem = Awaited<ReturnType<typeof listProjects>>[number];

/** Один проект пользователя или undefined (чужой, удалённый или несуществующий). */
export async function getProject(userId: string, projectId: string) {
  const [row] = await getDb()
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId), notDeleted));
  return row;
}

export async function countProjects(userId: string) {
  const [row] = await getDb()
    .select({ value: count() })
    .from(projects)
    .where(and(eq(projects.userId, userId), notDeleted));
  return row?.value ?? 0;
}

export async function createProject(userId: string, data: CreateProjectData) {
  const [row] = await getDb()
    .insert(projects)
    .values({ userId, ...data })
    .returning({ id: projects.id });
  return row;
}

/**
 * Проект из шаблона одной транзакцией: проект + первая версия сайта (source = template) +
 * ссылка на неё. Сайт уже собран и проверен вызывающим (`buildTemplateSite`).
 */
export async function createProjectFromTemplate(
  userId: string,
  data: Pick<CreateProjectData, "name" | "brief" | "locales" | "defaultLocale" | "siteType">,
  site: Site,
) {
  return getDb().transaction(async (tx) => {
    const [project] = await tx
      .insert(projects)
      .values({ userId, ...data, status: "ready" })
      .returning({ id: projects.id });
    if (!project) return undefined;

    const [version] = await tx
      .insert(siteVersions)
      .values({
        projectId: project.id,
        userId,
        versionNumber: 1,
        content: site,
        source: "template",
        changedSectionIds: site.pages.flatMap((p) => p.sections.map((s) => s.id)),
      })
      .returning({ id: siteVersions.id });

    await tx
      .update(projects)
      .set({ currentVersionId: version!.id })
      .where(and(eq(projects.id, project.id), eq(projects.userId, userId)));
    return project;
  });
}

/** Мягкое удаление: проект скрывается, данные остаются (можно восстановить вручную). */
export async function softDeleteProject(userId: string, projectId: string) {
  const rows = await getDb()
    .update(projects)
    .set({ deletedAt: new Date() })
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId), notDeleted))
    .returning({ id: projects.id });
  return rows.length > 0;
}

/** Ссылка на репозиторий GitHub, куда выгружен сайт проекта (шаг 6.4). */
export async function setProjectRepoUrl(userId: string, projectId: string, url: string | null) {
  await getDb()
    .update(projects)
    .set({ githubRepoUrl: url })
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId), notDeleted));
}
