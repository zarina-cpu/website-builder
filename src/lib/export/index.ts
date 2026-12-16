import "server-only";

import { fillUzCyrl, siteSchema, type Site } from "@/lib/site-schema";

import { projectFiles } from "./project";
import { projectSlug } from "./slug";
import { collectSourceFiles } from "./sources";
import type { ExportFile } from "./types";

export type { ExportFile } from "./types";
export { projectSlug } from "./slug";

/**
 * Сайт (JSON) → самостоятельный проект Next.js + Tailwind (SPEC §5.2). Один и тот же
 * набор файлов идёт в ZIP (шаг 6.2) и в GitHub (шаг 6.4).
 *
 * Сайт ещё раз проверяется схемой: в проект попадают только корректные данные.
 */
export async function buildExportProject(input: {
  site: Site;
  /** Название проекта — из него slug для package.json и имени репозитория. */
  name: string;
}): Promise<{ slug: string; files: ExportFile[] }> {
  const site = fillUzCyrl(siteSchema.parse(input.site));
  const slug = projectSlug(input.name);
  const files = [...projectFiles(site, slug), ...(await collectSourceFiles())];
  return { slug, files };
}
