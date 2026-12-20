import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { routing } from "@/i18n/routing";
import { uzLatinToCyrillic } from "@/lib/site-schema/translit";

type Tree = { [key: string]: string | Tree };

const load = (locale: string) =>
  JSON.parse(readFileSync(join(process.cwd(), "messages", `${locale}.json`), "utf8")) as Tree;

function flatten(tree: Tree, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out.set(path, value);
    else for (const [k, v] of flatten(value, path)) out.set(k, v);
  }
  return out;
}

/** Имена подстановок ICU: {count}, {date}, {count, plural, …} → count, date. */
function placeholders(message: string) {
  const names = new Set<string>();
  let depth = 0;
  for (let i = 0; i < message.length; i++) {
    if (message[i] === "{") {
      if (depth === 0 || /plural|select/.test(message.slice(0, i).split("{").at(-2) ?? "")) {
        const name = /^\{\s*([A-Za-z_]\w*)\s*[,}]/.exec(message.slice(i))?.[1];
        if (name) names.add(name);
      }
      depth++;
    } else if (message[i] === "}") depth--;
  }
  return [...names].sort();
}

const messages = Object.fromEntries(routing.locales.map((l) => [l, flatten(load(l))]));
const reference = messages.ru!;

describe("interface translations", () => {
  it.each(routing.locales)("%s has exactly the keys of ru.json, none empty", (locale) => {
    const current = messages[locale]!;
    expect([...current.keys()].sort()).toEqual([...reference.keys()].sort());
    const empty = [...current].filter(([, v]) => v.trim() === "").map(([k]) => k);
    expect(empty).toEqual([]);
  });

  it.each(routing.locales)("%s uses the same placeholders as ru.json", (locale) => {
    const mismatched = [...reference]
      .filter(
        ([key, value]) =>
          placeholders(value).join() !== placeholders(messages[locale]!.get(key) ?? "").join(),
      )
      .map(([key]) => key);
    expect(mismatched).toEqual([]);
  });

  it("uz-Cyrl has no Latin words except product names", () => {
    const allowed =
      /\b([\w-]+\.com|AI|GitHub|Vercel|Next\.js|Tailwind|ZIP|Pro|Free|Stripe|Google|Gemini|Visa|URL|SEO|JSON|HTML|https|JPG|PNG|WebP|GIF|e-?mail|AI Website Builder|Website|Builder|README|CLI|MCP|OAuth|repo|Settings|Applications|https?:\/\/\S+)\b/gi;
    const offenders = [...messages["uz-Cyrl"]!]
      .map(([key, value]) => {
        const text = value.replace(/\{[^{}]*\}/g, "").replace(allowed, "");
        return [key, text.match(/[A-Za-z]{2,}/g)] as const;
      })
      .filter(([, latin]) => latin)
      .map(([key, latin]) => `${key}: ${latin!.join(", ")}`);
    expect(offenders).toEqual([]);
  });

  it("uz-Cyrl mostly mirrors the transliterated uz text", () => {
    // Ручные правки допустимы (например, «интеграция»), но если разошлась половина
    // текстов — переводы uz и uz-Cyrl перестали обновляться вместе.
    const uz = messages.uz!;
    const cyrl = messages["uz-Cyrl"]!;
    const same = [...uz].filter(([key, value]) => {
      const expected = uzLatinToCyrillic(value).replace(/\s+/g, " ");
      return expected === cyrl.get(key)?.replace(/\s+/g, " ");
    }).length;
    expect(same / uz.size).toBeGreaterThan(0.6);
  });
});
