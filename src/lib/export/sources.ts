import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";

import type { ExportFile } from "./types";

/**
 * Исходники секций и схемы сайта, которые копируются в экспортируемый проект как есть.
 * Пути в проекте те же (src/…), алиас @/* тот же — поэтому импорты не переписываются,
 * и превью в дашборде и экспортированный сайт рендерит один и тот же код.
 *
 * Файлы собираются обходом импортов от точек входа: попадает ровно то, что нужно
 * рендеру. Тесты и примеры не копируются. На Vercel эти файлы добавлены в функцию
 * через outputFileTracingIncludes (next.config.ts), поэтому автоматическое отслеживание
 * путей для чтения отключено (turbopackIgnore) — иначе в функцию попал бы весь проект.
 */
export const SOURCE_ENTRIES = [
  "src/components/site-sections/index.ts",
  "src/lib/site-schema/index.ts",
] as const;

/** Пакеты, которые разрешено импортировать скопированным файлам (есть в package.json проекта). */
export const ALLOWED_PACKAGES = ["react", "next", "lucide-react", "zod", "cn"] as const;

const IMPORT_RE =
  /(?:import|export)\s[^"';]*?from\s*["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']\s*\)/g;
const EXTENSIONS = [".ts", ".tsx", "/index.ts", "/index.tsx"];

export class ExportSourceError extends Error {}

/** Корень репозитория платформы (откуда читаем src/…). */
function rootDir() {
  return process.cwd();
}

async function resolveFile(spec: string, fromFile: string): Promise<string | null> {
  let base: string;
  if (spec.startsWith("@/")) base = `src/${spec.slice(2)}`;
  else if (spec.startsWith(".")) base = path.posix.join(path.posix.dirname(fromFile), spec);
  else return null; // пакет
  for (const candidate of [base, ...EXTENSIONS.map((ext) => base + ext)]) {
    if (!/\.(ts|tsx)$/.test(candidate)) continue;
    try {
      await readFile(path.join(/*turbopackIgnore: true*/ rootDir(), candidate));
      return candidate;
    } catch {
      // пробуем следующее расширение
    }
  }
  throw new ExportSourceError(`Cannot resolve "${spec}" from ${fromFile}`);
}

/** Имя пакета из спецификатора: "next/font/google" → "next", "@scope/a/b" → "@scope/a". */
export function packageName(spec: string) {
  const parts = spec.split("/");
  return spec.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0]!;
}

export async function collectSourceFiles(
  entries: readonly string[] = SOURCE_ENTRIES,
): Promise<ExportFile[]> {
  const files = new Map<string, string>();
  const queue = [...entries];
  while (queue.length) {
    const file = queue.shift()!;
    if (files.has(file)) continue;
    if (/\.test\.tsx?$|\/examples\//.test(file)) {
      throw new ExportSourceError(`Export must not include ${file}`);
    }
    const content = await readFile(path.join(/*turbopackIgnore: true*/ rootDir(), file), "utf8");
    files.set(file, content);
    for (const match of content.matchAll(IMPORT_RE)) {
      const spec = match[1] ?? match[2]!;
      const resolved = await resolveFile(spec, file);
      if (resolved) {
        queue.push(resolved);
      } else if (!(ALLOWED_PACKAGES as readonly string[]).includes(packageName(spec))) {
        throw new ExportSourceError(`Package "${spec}" (in ${file}) is not in the export`);
      }
    }
  }
  return [...files.entries()]
    .map(([p, content]) => ({ path: p, content }))
    .sort((a, b) => a.path.localeCompare(b.path));
}
