import {
  fillUzCyrl,
  keepSiteLocales,
  siteSchema,
  type Site,
  type SiteInput,
} from "@/lib/site-schema";

import { checkSite } from "../review";
import { applyJsonPatch, JsonPatchError, parsePointer, type JsonPatchOp } from "./json-patch";

/** Сколько операций может быть в одной правке (SPEC §4.1). */
export const MAX_PATCH_OPS = 40;

/** Операция в ответе модели: значение — JSON-текстом (Gemini не умеет «любой JSON»). */
export type RawPatchOp = {
  op: "add" | "remove" | "replace" | "move";
  path: string;
  from?: string;
  value?: string;
};

/** Корни, которые разрешено менять через чат. locales, type, schemaVersion — нельзя. */
const ALLOWED_ROOTS = new Set(["pages", "theme", "meta", "nav", "brand"]);

/**
 * Проверка путей одной операции: только разрешённые части сайта, внутри страниц —
 * только секции, нельзя менять id/тип секции и писать uz-Cyrl (он получается
 * транслитерацией из uz).
 */
export function pathProblem(pointer: string): string | null {
  let tokens: string[];
  try {
    tokens = parsePointer(pointer);
  } catch (error) {
    return (error as Error).message;
  }
  const [root] = tokens;
  if (!root || !ALLOWED_ROOTS.has(root)) {
    return `Path ${pointer} is not allowed: only /pages/N/sections, /theme, /meta, /nav and /brand can be changed.`;
  }
  if (root === "pages") {
    if (tokens[2] !== "sections" || tokens.length < 4) {
      return `Path ${pointer} is not allowed: inside pages only sections can be changed.`;
    }
    if (tokens.length === 5 && (tokens[4] === "id" || tokens[4] === "type")) {
      return `Path ${pointer}: section id and type cannot be changed (replace or add a whole section instead).`;
    }
  }
  if (tokens.includes("uz-Cyrl")) {
    return `Path ${pointer}: never write "uz-Cyrl", write Latin Uzbek "uz" — Cyrillic is generated automatically.`;
  }
  return null;
}

/** Ответ модели → операции JSON Patch + список проблем (для повторной попытки). */
export function decodeOps(raw: readonly RawPatchOp[]): { ops: JsonPatchOp[]; problems: string[] } {
  const problems: string[] = [];
  const ops: JsonPatchOp[] = [];
  if (raw.length === 0) problems.push("The patch is empty: make the requested change.");
  if (raw.length > MAX_PATCH_OPS) {
    problems.push(`Too many operations (${raw.length}, max ${MAX_PATCH_OPS}).`);
  }

  raw.forEach((r, i) => {
    const n = `Operation ${i + 1}`;
    if (r.op === "move" && !r.from) return problems.push(`${n}: "move" needs "from".`);
    const paths = r.op === "move" ? [r.from!, r.path] : [r.path];
    const bad = paths.map(pathProblem).filter((p): p is string => p !== null);
    if (bad.length) return problems.push(...bad);

    if (r.op === "remove") return ops.push({ op: "remove", path: r.path });
    if (r.op === "move") return ops.push({ op: "move", from: r.from!, path: r.path });

    if (r.value === undefined) return problems.push(`${n}: "${r.op}" needs "value".`);
    let value: unknown;
    try {
      value = JSON.parse(r.value);
    } catch {
      // Быстрая модель часто пишет строку без кавычек (strong вместо "strong") — это строка.
      // Оборванный объект или массив — по-прежнему ошибка. Значение дальше проверит схема.
      if (/^\s*[{["]/.test(r.value)) {
        return problems.push(`${n}: "value" must be valid JSON text.`);
      }
      value = r.value.trim();
    }
    if (JSON.stringify(value).includes('"uz-Cyrl"')) {
      return problems.push(`${n}: never write "uz-Cyrl", write Latin Uzbek "uz" instead.`);
    }
    ops.push({ op: r.op, path: r.path, value });
  });
  return { ops: problems.length ? [] : ops, problems };
}

export type EditResult =
  | { ok: true; site: Site; changedSectionIds: string[]; themeChanged: boolean }
  | { ok: false; problems: string[] };

/**
 * Применяет правку к копии сайта и проверяет результат кодом (SPEC §4.1, шаг Validate):
 * схема, переводы, контраст, якоря; hero/footer остаются на местах. Ошибки, которые были
 * в сайте и до правки, правке не вменяются.
 */
export function applyEdit(site: Site, ops: readonly JsonPatchOp[]): EditResult {
  let patched: SiteInput;
  try {
    patched = applyJsonPatch(site as SiteInput, ops);
  } catch (error) {
    if (error instanceof JsonPatchError) return { ok: false, problems: [error.message] };
    throw error;
  }

  const parsed = siteSchema.safeParse(patched);
  if (!parsed.success) {
    return { ok: false, problems: checkSite(patched).issues.map((i) => i.message) };
  }

  // uz-Cyrl — транслитерацией из uz; uz убираем, если его нет среди языков сайта.
  const next = keepSiteLocales(fillUzCyrl(parsed.data));
  const before = new Set(checkSite(site).issues.map((i) => i.message));
  const problems = checkSite(next)
    .issues.filter((i) => !before.has(i.message))
    .map((i) => `${i.target === "site" ? "" : `[${i.target}] `}${i.message}`);

  site.pages.forEach((page, p) => {
    const sections = next.pages[p]?.sections ?? [];
    const was = page.sections;
    if (was[0]?.type === "hero" && sections[0]?.type !== "hero") {
      problems.push("The hero section must stay the first section.");
    }
    if (was.at(-1)?.type === "footer" && sections.at(-1)?.type !== "footer") {
      problems.push("The footer section must stay the last section.");
    }
  });

  if (problems.length) return { ok: false, problems };
  return {
    ok: true,
    site: next,
    changedSectionIds: changedSections(site, next),
    themeChanged: JSON.stringify(site.theme) !== JSON.stringify(next.theme),
  };
}

/** id секций, которые появились или изменились (для подсветки в превью). */
export function changedSections(before: Site, after: Site): string[] {
  const old = new Map(
    before.pages.flatMap((p) => p.sections.map((s) => [s.id, JSON.stringify(s)] as const)),
  );
  return after.pages.flatMap((p) =>
    p.sections.filter((s) => old.get(s.id) !== JSON.stringify(s)).map((s) => s.id),
  );
}
