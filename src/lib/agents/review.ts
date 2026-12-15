import {
  contrastIssues,
  findMissingTranslations,
  FONTS_WITHOUT_UZ_CYRL,
  siteSchema,
  type Site,
  type SiteInput,
} from "@/lib/site-schema";

import type { ReviewIssue } from "./schemas";

/**
 * Reviewer, проверки кодом (SPEC §3.3): схема сайта, переводы на все языки,
 * контраст, якоря, шрифты для uz-Cyrl. Возвращает проверенный сайт (если схема прошла)
 * и список замечаний.
 */
export function checkSite(draft: SiteInput): { site: Site | null; issues: ReviewIssue[] } {
  const parsed = siteSchema.safeParse(draft);
  if (!parsed.success) {
    return {
      site: null,
      issues: parsed.error.issues.slice(0, 20).map((i) => ({
        target: targetOf(draft, i.path),
        message: `${i.path.join(".")}: ${i.message}`,
        severity: "error",
        source: "check",
      })),
    };
  }

  const site = parsed.data;
  const issues: ReviewIssue[] = [];
  const error = (target: string, message: string) =>
    issues.push({ target, message, severity: "error", source: "check" });

  for (const { path, locale } of findMissingTranslations(site)) {
    error(targetOf(site, path.split(".")), `${path}: missing text in "${locale}".`);
  }

  for (const { text, on, ratio, min } of contrastIssues(site.theme.colors)) {
    error("site", `Contrast of ${text} on ${on} is ${ratio}:1 (needs ${min}:1).`);
  }

  if (site.locales.includes("uz-Cyrl")) {
    for (const font of [site.theme.fonts.heading, site.theme.fonts.body]) {
      if (FONTS_WITHOUT_UZ_CYRL.includes(font)) {
        error("site", `Font ${font} has no Uzbek Cyrillic letters.`);
      }
    }
  }

  const ids = new Set(site.pages.flatMap((p) => p.sections.map((s) => s.id)));
  const anchors = [
    ...site.nav.items.map((i) => ({ target: "site", href: i.href })),
    ...site.pages.flatMap((p) =>
      p.sections.flatMap((s) => collectHrefs(s.props).map((href) => ({ target: s.id, href }))),
    ),
  ];
  for (const { target, href } of anchors) {
    if (href.startsWith("#") && !ids.has(href.slice(1))) {
      error(target, `Link "${href}" points to a section that does not exist.`);
    }
  }

  return { site, issues };
}

/** pages.0.sections.3.props… → id секции; meta.* → "meta"; brand.* → "brand". */
function targetOf(tree: unknown, path: PropertyKey[]): string {
  const [head, page, key, index] = path;
  if (head === "meta" || head === "brand") return head;
  if (head === "pages" && key === "sections" && index !== undefined) {
    const sections = (tree as Site).pages?.[Number(page)]?.sections;
    const id = sections?.[Number(index)]?.id;
    if (id) return id;
  }
  return "site";
}

function collectHrefs(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) for (const v of value) collectHrefs(v, out);
  else if (value && typeof value === "object") {
    for (const [key, v] of Object.entries(value)) {
      if (key === "href" && typeof v === "string") out.push(v);
      else collectHrefs(v, out);
    }
  }
  return out;
}
