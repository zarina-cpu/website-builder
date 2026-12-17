import { describe, expect, it, vi } from "vitest";

import { siteSchema, type Site } from "@/lib/site-schema";
import { coffeeShopSite } from "@/lib/site-schema/examples/coffee-shop";
import { portfolioSite } from "@/lib/site-schema/examples/portfolio";

import { buildExportProject } from "./index";
import { readme } from "./project";
import { projectSlug } from "./slug";
import { isTracedExportSource } from "./tracing";
import { ALLOWED_PACKAGES, collectSourceFiles, packageName } from "./sources";

vi.mock("server-only", () => ({}));

const coffee = siteSchema.parse(coffeeShopSite);

describe("projectSlug", () => {
  it("transliterates Russian and Uzbek names", () => {
    expect(projectSlug("Кофейня «Утро»")).toBe("kofeynya-utro");
    expect(projectSlug("Ўзбек ҳунарлари")).toBe("ozbek-hunarlari");
    expect(projectSlug("Café & Co.")).toBe("cafe-co");
  });
  it("falls back when nothing is left", () => {
    expect(projectSlug("«»!!")).toBe("my-website");
  });
  it("limits the length without a trailing dash", () => {
    const slug = projectSlug("a".repeat(59) + " bbbb");
    expect(slug.length).toBeLessThanOrEqual(60);
    expect(slug.endsWith("-")).toBe(false);
  });
});

describe("collectSourceFiles", () => {
  it("copies the renderer and schema without tests or examples", async () => {
    const files = await collectSourceFiles();
    const paths = files.map((f) => f.path);
    expect(paths).toContain("src/components/site-sections/site-renderer.tsx");
    expect(paths).toContain("src/components/site-sections/sections/hero.tsx");
    expect(paths).toContain("src/lib/site-schema/site.ts");
    expect(paths).toContain("src/lib/utils.ts");
    expect(paths.some((p) => /\.test\.|examples/.test(p))).toBe(false);
  });
  it("only imports allowed packages", async () => {
    for (const file of await collectSourceFiles()) {
      for (const m of file.content.matchAll(/from\s*["']([^"'.@][^"']*)["']/g)) {
        expect(ALLOWED_PACKAGES as readonly string[]).toContain(packageName(m[1]!));
      }
      expect(file.content).not.toMatch(/server-only|process\.env/);
    }
  });
  it("rejects an unknown package", async () => {
    await expect(collectSourceFiles(["src/lib/export/sources.ts"])).rejects.toThrow(
      /not in the export|must not/,
    );
  });
});

describe("export tracing", () => {
  it("every copied source file is included in the Vercel function (next.config.ts)", async () => {
    const files = await collectSourceFiles();
    expect(files.map((f) => f.path).filter((p) => !isTracedExportSource(p))).toEqual([]);
  });
});

describe("buildExportProject", () => {
  it("produces a complete Next.js project", async () => {
    const { slug, files } = await buildExportProject({ site: coffee, name: "Кофейня Тонг" });
    expect(slug).toBe("kofeynya-tong");
    const byPath = new Map(files.map((f) => [f.path, f.content]));
    for (const p of [
      "package.json",
      "tsconfig.json",
      "next.config.ts",
      "postcss.config.mjs",
      "README.md",
      ".gitignore",
      "src/app/[locale]/layout.tsx",
      "src/app/[locale]/page.tsx",
      "src/app/globals.css",
      "src/site.ts",
      "src/content/site.json",
    ]) {
      expect(byPath.has(p), p).toBe(true);
    }
    expect(new Set(files.map((f) => f.path)).size).toBe(files.length);

    const pkg = JSON.parse(byPath.get("package.json")!);
    expect(pkg.name).toBe("kofeynya-tong");
    expect(Object.keys(pkg.dependencies).sort()).toEqual([
      "cn",
      "lucide-react",
      "next",
      "react",
      "react-dom",
      "zod",
    ]);
    expect(pkg.dependencies.next).toMatch(/\d/);

    // Контент проходит схему, uz-Cyrl уже заполнен транслитерацией.
    const content = siteSchema.parse(JSON.parse(byPath.get("src/content/site.json")!));
    expect(content.locales).toEqual(coffee.locales);
    expect(byPath.get("next.config.ts")).toContain(`destination: "/${coffee.defaultLocale}"`);
    expect(byPath.get(".gitignore")).toContain(".env*");
  });

  it("rejects an invalid site", async () => {
    const broken = { ...coffee, pages: [] } as unknown as Site;
    await expect(buildExportProject({ site: broken, name: "x" })).rejects.toThrow();
  });

  it("writes the README in the site's language and keeps commands intact", () => {
    const portfolio = siteSchema.parse(portfolioSite);
    expect(readme({ ...portfolio, defaultLocale: "en", locales: ["en"] })).toContain("Run locally");
    const cyr = readme({ ...coffee, defaultLocale: "uz-Cyrl", locales: ["uz", "uz-Cyrl"] });
    expect(cyr).toContain("npm run dev");
    expect(cyr).toContain("`src/content/site.json`");
    expect(cyr).toContain("Vercel");
    expect(cyr).toMatch(/[ўқғҳ]/);
  });
});

describe("zipProject", () => {
  it("puts every file into one folder and unpacks byte for byte", async () => {
    const { default: JSZip } = await import("jszip");
    const { zipProject } = await import("./zip");
    const { slug, files } = await buildExportProject({ site: coffee, name: "Кофейня Тонг" });
    const bytes = await zipProject(slug, files);
    expect([...bytes.slice(0, 2)]).toEqual([0x50, 0x4b]); // «PK»

    const zip = await JSZip.loadAsync(bytes);
    const names = Object.values(zip.files)
      .filter((f) => !f.dir)
      .map((f) => f.name);
    expect(names).toHaveLength(files.length);
    expect(names.every((n) => n.startsWith(`${slug}/`))).toBe(true);
    for (const file of files) {
      expect(await zip.file(`${slug}/${file.path}`)!.async("string")).toBe(file.content);
    }
    // Одинаковый сайт — одинаковый архив.
    expect(await zipProject(slug, files)).toEqual(bytes);
  });
});
