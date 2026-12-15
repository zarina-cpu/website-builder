import type { SiteType } from "@/lib/projects/schema";
import { contrastIssues, designTokensSchema } from "@/lib/site-schema";

import type { DesignResult, SitePlan } from "./schemas";

/**
 * Проверки, которые не выражаются JSON-схемой. Сообщения — на английском:
 * они уходят обратно модели как список того, что надо исправить.
 */

export function validatePlan(plan: SitePlan, siteType: SiteType): string[] {
  const problems: string[] = [];
  const { sections } = plan;
  const ids = new Set<string>();

  for (const s of sections) {
    if (ids.has(s.id)) problems.push(`Section id "${s.id}" is used more than once.`);
    ids.add(s.id);
  }
  if (sections[0]?.type !== "hero") problems.push('The first section must be "hero".');
  if (sections.at(-1)?.type !== "footer") problems.push('The last section must be "footer".');
  for (const type of ["hero", "footer"] as const) {
    const count = sections.filter((s) => s.type === type).length;
    if (count > 1) problems.push(`Use exactly one "${type}" section (found ${count}).`);
  }

  for (const href of collectHrefs(sections)) {
    if (href.startsWith("#") && !ids.has(href.slice(1))) {
      problems.push(`Link "${href}" points to a section that does not exist.`);
    }
  }

  const navCount = sections.filter((s) => s.navLabel).length;
  if (navCount > 8) problems.push(`Too many navLabel entries (${navCount}); use at most 6.`);

  if (
    siteType === "portfolio" &&
    !sections.some((s) => s.type === "projects" || s.type === "gallery")
  ) {
    problems.push('A portfolio needs a "projects" or "gallery" section.');
  }
  return problems;
}

/** Все ссылки внутри секций (кнопки, проекты, ссылки подвала). */
function collectHrefs(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) {
    for (const v of value) collectHrefs(v, out);
  } else if (value && typeof value === "object") {
    for (const [key, v] of Object.entries(value)) {
      if (key === "href" && typeof v === "string") out.push(v);
      else collectHrefs(v, out);
    }
  }
  return out;
}

export function validateDesign(design: DesignResult): string[] {
  const parsed = designTokensSchema.safeParse(design.theme);
  if (!parsed.success) {
    return parsed.error.issues.map((i) => `theme.${i.path.join(".")}: ${i.message}`);
  }
  return contrastIssues(parsed.data.colors).map(
    ({ text, on, ratio, min }) =>
      `Contrast of ${text} on ${on} is ${ratio}:1, it must be at least ${min}:1.`,
  );
}
