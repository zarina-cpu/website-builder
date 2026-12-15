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
    const version = await getSiteVersion(userId, project.currentVersionId);
    const parsed = siteSchema.safeParse(version?.content);
    if (parsed.success) return { site: fillUzCyrl(parsed.data), isSample: false };
    console.error("Invalid site version", project.currentVersionId, parsed.error?.issues);
  }
  return { site: sampleSite(project), isSample: true };
}
