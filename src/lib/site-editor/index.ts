import {
  fillUzCyrl,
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
