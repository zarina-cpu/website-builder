/**
 * Файлы, которые экспорт сайта читает с диска во время работы (см. sources.ts).
 * На Vercel функции получают только отслеженные файлы, поэтому эти пути явно
 * добавляются в outputFileTracingIncludes (next.config.ts). Тест проверяет,
 * что сюда попадает каждый файл, который собирает collectSourceFiles().
 */
export const EXPORT_SOURCE_DIRS = [
  "src/components/site-sections/",
  "src/lib/site-schema/",
] as const;
export const EXPORT_SOURCE_FILES = ["src/lib/utils.ts"] as const;

export const EXPORT_TRACING_GLOBS = [
  ...EXPORT_SOURCE_DIRS.map((dir) => `./${dir}**/*`),
  ...EXPORT_SOURCE_FILES.map((file) => `./${file}`),
];

export function isTracedExportSource(file: string): boolean {
  return (
    EXPORT_SOURCE_DIRS.some((dir) => file.startsWith(dir)) ||
    (EXPORT_SOURCE_FILES as readonly string[]).includes(file)
  );
}
