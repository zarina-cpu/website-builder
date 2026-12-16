import pkg from "../../../package.json";
import { pickText, uzLatinToCyrillic, type Site, type SiteLocale } from "@/lib/site-schema";

import type { ExportFile } from "./types";

/**
 * Файлы экспортируемого проекта, кроме скопированных исходников (sources.ts):
 * настройки Next.js + Tailwind, страницы, контент сайта и README.
 * Чистые функции — без файловой системы, удобно тестировать.
 */

const deps = pkg.dependencies as Record<string, string>;
const devDeps = pkg.devDependencies as Record<string, string>;

/** Версии берём из нашего package.json — экспорт собирается тем же, чем превью. */
function version(name: string): string {
  const v = deps[name] ?? devDeps[name];
  if (!v) throw new Error(`Unknown package version: ${name}`);
  return v;
}

/** Короткие подписи языков в переключателе сайта. */
export const LANGUAGE_LABELS: Record<SiteLocale, string> = {
  ru: "RU",
  en: "EN",
  uz: "UZ",
  "uz-Cyrl": "ЎЗ",
};

export function packageJson(slug: string): string {
  return json({
    name: slug,
    version: "0.1.0",
    private: true,
    scripts: { dev: "next dev", build: "next build", start: "next start" },
    dependencies: {
      cn: version("cn"),
      "lucide-react": version("lucide-react"),
      next: version("next"),
      react: version("react"),
      "react-dom": version("react-dom"),
      zod: version("zod"),
    },
    devDependencies: {
      "@tailwindcss/postcss": version("tailwindcss"),
      "@types/node": version("@types/node"),
      "@types/react": version("@types/react"),
      "@types/react-dom": version("@types/react-dom"),
      tailwindcss: version("tailwindcss"),
      typescript: version("typescript"),
    },
    engines: { node: ">=20.9" },
  });
}

const TSCONFIG = {
  compilerOptions: {
    target: "ES2017",
    lib: ["dom", "dom.iterable", "esnext"],
    allowJs: false,
    skipLibCheck: true,
    strict: true,
    noEmit: true,
    esModuleInterop: true,
    module: "esnext",
    moduleResolution: "bundler",
    resolveJsonModule: true,
    isolatedModules: true,
    jsx: "react-jsx",
    incremental: true,
    plugins: [{ name: "next" }],
    paths: { "@/*": ["./src/*"] },
  },
  include: [
    "next-env.d.ts",
    "**/*.ts",
    "**/*.tsx",
    ".next/types/**/*.ts",
    ".next/dev/types/**/*.ts",
  ],
  exclude: ["node_modules"],
};

function nextConfig(site: Site) {
  return `import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    // Главная — сайт на основном языке.
    return [{ source: "/", destination: "/${site.defaultLocale}", permanent: false }];
  },
};

export default nextConfig;
`;
}

const POSTCSS = `const config = {
  plugins: { "@tailwindcss/postcss": {} },
};

export default config;
`;

const GLOBALS_CSS = `@import "tailwindcss";

/* Цвета, шрифты и отступы сайта — CSS-переменные --site-* из src/content/site.json (theme). */
html {
  scroll-behavior: smooth;
}
`;

const SITE_TS = `import data from "./content/site.json";
import { SITE_LOCALES, siteSchema, type SiteLocale } from "@/lib/site-schema";

/** Контент и дизайн сайта. Редактируйте src/content/site.json — схема проверит его при сборке. */
export const site = siteSchema.parse(data);

export function isSiteLocale(value: string): value is SiteLocale {
  return (SITE_LOCALES as readonly string[]).includes(value) && site.locales.includes(value as SiteLocale);
}
`;

function layoutTsx() {
  return `import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { pickText } from "@/lib/site-schema";
import { isSiteLocale, site } from "@/site";

import "../globals.css";

type Params = Promise<{ locale: string }>;

export const dynamicParams = false;

export function generateStaticParams() {
  return site.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  if (!isSiteLocale(locale)) return {};
  return {
    title: pickText(site.meta.title, locale, site.defaultLocale),
    description: pickText(site.meta.description, locale, site.defaultLocale),
    alternates: {
      languages: Object.fromEntries(site.locales.map((l) => [l, \`/\${l}\`])),
    },
  };
}

export default async function RootLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Params;
}) {
  const { locale } = await params;
  if (!isSiteLocale(locale)) notFound();
  return (
    <html lang={locale}>
      <body>{children}</body>
    </html>
  );
}
`;
}

function pageTsx() {
  return `import { notFound } from "next/navigation";

import { SiteRenderer } from "@/components/site-sections";
import { isSiteLocale, site } from "@/site";

const LANGUAGE_LABELS = ${JSON.stringify(LANGUAGE_LABELS)} as const;

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isSiteLocale(locale)) notFound();
  const languages = site.locales.map((l) => ({
    locale: l,
    label: LANGUAGE_LABELS[l],
    href: \`/\${l}\`,
    current: l === locale,
  }));
  return <SiteRenderer site={site} locale={locale} languages={languages} />;
}
`;
}

const GITIGNORE = `node_modules
.next
out
.vercel
*.tsbuildinfo
next-env.d.ts
.env*
`;

/** Тексты README (prose) на языках сайта. uz-Cyrl — транслитерацией uz. */
const README_TEXT = {
  ru: {
    intro:
      "Сайт создан в AI Website Builder. Это обычный проект Next.js + Tailwind CSS — его можно запускать, менять и публиковать как любой другой.",
    run: "Запуск на компьютере",
    runNote: "Нужен Node.js 20.9 или новее. После запуска откройте",
    edit: "Как изменить сайт",
    editNote:
      "Все тексты, ссылки, картинки, цвета и шрифты — в файле `src/content/site.json`. Схема в `src/lib/site-schema` проверит файл при сборке и подскажет, если что-то не так. Внешний вид секций — в `src/components/site-sections`.",
    deploy: "Публикация на Vercel",
    deployNote:
      "Загрузите проект на GitHub, затем на vercel.com нажмите Add New → Project, выберите репозиторий и Deploy — настройки по умолчанию подходят.",
    languages: "Языки сайта",
  },
  en: {
    intro:
      "This website was created with AI Website Builder. It is a regular Next.js + Tailwind CSS project — run, change and publish it like any other.",
    run: "Run locally",
    runNote: "Requires Node.js 20.9 or newer. Then open",
    edit: "How to change the website",
    editNote:
      "All texts, links, images, colors and fonts live in `src/content/site.json`. The schema in `src/lib/site-schema` validates the file during the build and tells you what is wrong. Section layouts are in `src/components/site-sections`.",
    deploy: "Publish on Vercel",
    deployNote:
      "Push the project to GitHub, then on vercel.com click Add New → Project, pick the repository and Deploy — the default settings work.",
    languages: "Website languages",
  },
  uz: {
    intro:
      "Bu sayt AI Website Builder yordamida yaratilgan. Bu oddiy Next.js + Tailwind CSS loyihasi — uni boshqa loyihalar kabi ishga tushirish, oʻzgartirish va eʼlon qilish mumkin.",
    run: "Kompyuterda ishga tushirish",
    runNote: "Node.js 20.9 yoki undan yangi versiyasi kerak. Soʻng oching:",
    edit: "Saytni qanday oʻzgartirish mumkin",
    editNote:
      "Barcha matnlar, havolalar, rasmlar, ranglar va shriftlar `src/content/site.json` faylida. `src/lib/site-schema` dagi sxema yigʻish paytida faylni tekshiradi va xatoni koʻrsatadi. Boʻlimlar koʻrinishi — `src/components/site-sections` da.",
    deploy: "Vercel’da eʼlon qilish",
    deployNote:
      "Loyihani GitHub’ga yuklang, soʻng vercel.com saytida Add New → Project ni bosing, repozitoriyni tanlang va Deploy ni bosing — standart sozlamalar mos keladi.",
    languages: "Sayt tillari",
  },
} as const;

type ReadmeText = { [K in keyof (typeof README_TEXT)["ru"]]: string };

function readmeText(locale: SiteLocale): ReadmeText {
  if (locale !== "uz-Cyrl") return README_TEXT[locale];
  // Код в `обратных кавычках` и названия сервисов не транслитерируем.
  const keep =
    /(`[^`]*`|AI Website Builder|Next\.js|Tailwind CSS|Node\.js|GitHub|Vercel|vercel\.com|Add New → Project|Deploy)/;
  return Object.fromEntries(
    Object.entries(README_TEXT.uz).map(([k, v]) => [
      k,
      v
        .split(keep)
        .map((part, i) => (i % 2 ? part : uzLatinToCyrillic(part)))
        .join(""),
    ]),
  ) as ReadmeText;
}

const LANGUAGE_NAMES: Record<SiteLocale, string> = {
  ru: "Русский",
  en: "English",
  uz: "Oʻzbekcha",
  "uz-Cyrl": "Ўзбекча",
};

export function readme(site: Site): string {
  const t = readmeText(site.defaultLocale);
  const title = pickText(site.brand.name, site.defaultLocale, site.defaultLocale);
  return `# ${title}

${t.intro}

## ${t.run}

\`\`\`bash
npm install
npm run dev
\`\`\`

${t.runNote} http://localhost:3000

## ${t.edit}

${t.editNote}

## ${t.languages}

${site.locales.map((l) => `- ${LANGUAGE_NAMES[l]} — \`/${l}\``).join("\n")}

## ${t.deploy}

${t.deployNote}
`;
}

function json(value: unknown) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/** Все сгенерированные файлы проекта (без скопированных исходников). */
export function projectFiles(site: Site, slug: string): ExportFile[] {
  return [
    { path: ".gitignore", content: GITIGNORE },
    { path: "README.md", content: readme(site) },
    { path: "package.json", content: packageJson(slug) },
    { path: "tsconfig.json", content: json(TSCONFIG) },
    { path: "next.config.ts", content: nextConfig(site) },
    { path: "postcss.config.mjs", content: POSTCSS },
    { path: "src/app/globals.css", content: GLOBALS_CSS },
    { path: "src/app/[locale]/layout.tsx", content: layoutTsx() },
    { path: "src/app/[locale]/page.tsx", content: pageTsx() },
    { path: "src/site.ts", content: SITE_TS },
    { path: "src/content/site.json", content: json(site) },
  ];
}
