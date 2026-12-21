import {
  contrastIssues,
  designTokensSchema,
  FONTS_WITHOUT_UZ_CYRL,
  fillUzCyrl,
  isAllowedImageUrl,
  isLocalizedText,
  siteSchema,
  type LocalizedText,
  type Site,
  type SiteLocale,
} from "@/lib/site-schema";

/**
 * Ручной редактор текстов (шаг 9.3). Текст адресуется путём от корня сайта,
 * например ["pages", 0, "sections", 2, "props", "items", 1, "title"]: редактор
 * находит все LocalizedText в JSON и меняет один язык. Сервер повторно проверяет
 * путь, язык и весь сайт целиком по siteSchema.
 */
export type TextPath = (string | number)[];
export type TextField = { path: TextPath; text: LocalizedText };
export type TextEdit = { path: TextPath; locale: SiteLocale; value: string };

/** Части сайта, тексты которых можно править руками. */
const EDITABLE_ROOTS = new Set(["pages", "brand", "meta", "nav"]);
/** Глубже путь в сайте не бывает. */
const MAX_PATH = 14;

/**
 * Языки, на которых пользователь пишет тексты. Узбекская кириллица, если есть и
 * латиница, получается транслитерацией автоматически — её руками не правим.
 */
export function editableLocales(site: Pick<Site, "locales">): SiteLocale[] {
  const derived = site.locales.includes("uz") ? "uz-Cyrl" : null;
  return site.locales.filter((l) => l !== derived);
}

/** Все тексты внутри значения (секции, nav и т. д.), в порядке следования в JSON. */
export function listTextFields(value: unknown, base: TextPath = []): TextField[] {
  const fields: TextField[] = [];
  const visit = (node: unknown, path: TextPath) => {
    if (isLocalizedText(node)) {
      fields.push({ path, text: node });
    } else if (Array.isArray(node)) {
      node.forEach((child, i) => visit(child, [...path, i]));
    } else if (node && typeof node === "object") {
      for (const [key, child] of Object.entries(node)) visit(child, [...path, key]);
    }
  };
  visit(value, base);
  return fields;
}

export type ApplyEditsError = "badPath" | "badLocale" | "invalid";
export type ApplyEditsResult =
  { ok: true; site: Site } | { ok: false; error: ApplyEditsError; path?: string };

function child(node: unknown, key: string | number): unknown {
  if (Array.isArray(node)) return typeof key === "number" ? node[key] : undefined;
  if (node && typeof node === "object" && typeof key === "string") {
    return Object.hasOwn(node, key) ? (node as Record<string, unknown>)[key] : undefined;
  }
  return undefined;
}

/** Применяет правки текстов к копии сайта; исходный объект не меняется. */
export function applyTextEdits(site: Site, edits: readonly TextEdit[]): ApplyEditsResult {
  const copy = structuredClone(site);
  const allowed = new Set(editableLocales(site));
  for (const edit of edits) {
    const where = edit.path.join(".");
    if (
      edit.path.length === 0 ||
      edit.path.length > MAX_PATH ||
      !EDITABLE_ROOTS.has(String(edit.path[0]))
    ) {
      return { ok: false, error: "badPath", path: where };
    }
    let node: unknown = copy;
    for (const key of edit.path) node = child(node, key);
    if (!isLocalizedText(node)) return { ok: false, error: "badPath", path: where };
    if (!allowed.has(edit.locale)) return { ok: false, error: "badLocale", path: where };
    node[edit.locale] = edit.value.trim();
  }

  const filled = fillUzCyrl(copy);
  const parsed = siteSchema.safeParse(filled);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: "invalid", path: issue?.path.join(".") };
  }
  return { ok: true, site: parsed.data };
}

export type ApplyThemeError = "invalid" | "lowContrast" | "fontUnsupported";
export type ApplyThemeResult =
  | { ok: true; site: Site }
  | { ok: false; error: ApplyThemeError; issues?: ReturnType<typeof contrastIssues> };

/**
 * Меняет дизайн сайта (шаг 9.4). Те же правила, что у Designer/Reviewer: цвета в формате
 * #rrggbb, контраст пар цветов по WCAG, а у сайта с узбекской кириллицей — шрифты,
 * в которых есть қ, ғ, ҳ.
 */
export function applyThemeChange(site: Site, theme: unknown): ApplyThemeResult {
  const parsed = designTokensSchema.safeParse(theme);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const next = parsed.data;
  if (site.locales.includes("uz-Cyrl")) {
    const bad = [next.fonts.heading, next.fonts.body].some((f) =>
      FONTS_WITHOUT_UZ_CYRL.includes(f),
    );
    if (bad) return { ok: false, error: "fontUnsupported" };
  }
  const issues = contrastIssues(next.colors);
  if (issues.length > 0) return { ok: false, error: "lowContrast", issues };
  const result = siteSchema.safeParse({ ...site, theme: next });
  if (!result.success) return { ok: false, error: "invalid" };
  return { ok: true, site: result.data };
}

/** Картинка внутри сайта: объект { url, alt } (SiteImageData) по пути от корня. */
export type ImageField = { path: TextPath; url: string; alt: LocalizedText };

function isImageData(node: unknown): node is { url: string; alt: LocalizedText } {
  const n = node as { url?: unknown; alt?: unknown } | null;
  return !!n && typeof n === "object" && typeof n.url === "string" && isLocalizedText(n.alt);
}

/** Все картинки внутри значения (секции) в порядке следования в JSON. */
export function listImageFields(value: unknown, base: TextPath = []): ImageField[] {
  const fields: ImageField[] = [];
  const visit = (node: unknown, path: TextPath) => {
    if (isImageData(node)) {
      fields.push({ path, url: node.url, alt: node.alt });
    } else if (Array.isArray(node)) {
      node.forEach((child, i) => visit(child, [...path, i]));
    } else if (node && typeof node === "object") {
      for (const [key, child] of Object.entries(node)) visit(child, [...path, key]);
    }
  };
  visit(value, base);
  return fields;
}

export type ApplyImageError = "badPath" | "badUrl" | "invalid";
export type ApplyImageResult = { ok: true; site: Site } | { ok: false; error: ApplyImageError };

/**
 * Заменяет адрес картинки (шаг 9.5). Описание (alt) остаётся, подпись автора фотостока
 * (credit) убирается — она относилась к прежнему фото.
 */
export function applyImageChange(site: Site, path: TextPath, url: string): ApplyImageResult {
  if (path.length === 0 || path.length > MAX_PATH || path[0] !== "pages") {
    return { ok: false, error: "badPath" };
  }
  if (!isAllowedImageUrl(url)) return { ok: false, error: "badUrl" };
  const copy = structuredClone(site);
  let node: unknown = copy;
  for (const key of path) node = child(node, key);
  if (!isImageData(node)) return { ok: false, error: "badPath" };
  node.url = url;
  delete (node as { credit?: unknown }).credit;
  const result = siteSchema.safeParse(copy);
  return result.success ? { ok: true, site: result.data } : { ok: false, error: "invalid" };
}

export * from "./links";
export * from "./sections";
