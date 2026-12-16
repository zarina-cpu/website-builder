import "server-only";

import { getSiteVersion } from "@/lib/db/queries/site-versions";
import type { Project } from "@/lib/db/schema";
import { fillUzCyrl, siteSchema, type Site } from "@/lib/site-schema";

import { sampleSite } from "./sample-site";

export type ProjectSite = {
  site: Site;
  /** true — у проекта ещё нет сгенерированной версии, показываем пример. */
  isSample: boolean;
};

/**
 * Сайт проекта для превью: текущая версия из базы, а пока её нет (AI — этап 4) — пример
 * подходящего типа на языках проекта. Проект уже проверен на владельца (getProject).
 */
export async function getProjectSite(userId: string, project: Project): Promise<ProjectSite> {
  if (project.currentVersionId) {
    const site = await getVersionSite(userId, project, project.currentVersionId);
    if (site) return { site, isSample: false };
  }
  return { site: sampleSite(project), isSample: true };
}

/**
 * Любая версия сайта проекта (история версий, «Посмотреть»). undefined — версия не этого
 * проекта, чужая или повреждена.
 */
export async function getVersionSite(
  userId: string,
  project: Project,
  versionId: string,
): Promise<Site | undefined> {
  const version = await getSiteVersion(userId, versionId, project.id);
  if (!version) return undefined;
  const parsed = siteSchema.safeParse(version.content);
  if (parsed.success) return fillUzCyrl(parsed.data);
  console.error("Invalid site version", versionId, parsed.error.issues);
  return undefined;
}
