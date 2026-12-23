import { siteSchema, SOCIAL_NETWORKS, type Site } from "@/lib/site-schema";

import type { TextPath } from "./index";

/**
 * Контакты и ссылки в ручном редакторе: email и телефон секции «Контакты», соцсети
 * («Контакты», подвал) и адреса кнопок/ссылок внутри секций. Это не переводимые тексты,
 * поэтому они не попадают в listTextFields — у них свои поля и своя проверка.
 */
export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];
export type SocialLink = { network: SocialNetwork; href: string };
export type LinkKind = "email" | "phone" | "href" | "socials" | "stat";
export type LinkField =
  | { path: TextPath; kind: "email" | "phone" | "href" | "stat"; value: string }
  | { path: TextPath; kind: "socials"; value: SocialLink[] };
export type LinkEdit = { path: TextPath; value: string | SocialLink[] };

/** У каких секций какие необязательные поля показываем, даже если их пока нет. */
const OPTIONAL_KEYS: Partial<Record<string, readonly ("email" | "phone" | "socials")[]>> = {
  contact: ["email", "phone", "socials"],
  footer: ["socials"],
};

type AnySection = { type: string; props: Record<string, unknown> };

/** Поля контактов и ссылок секции. base — путь к секции: ["pages", p, "sections", i]. */
export function listLinkFields(section: AnySection, base: TextPath): LinkField[] {
  const fields: LinkField[] = [];
  const props = [...base, "props"];
  for (const key of OPTIONAL_KEYS[section.type] ?? []) {
    const value = section.props[key];
    if (key === "socials") {
      fields.push({
        path: [...props, key],
        kind: "socials",
        value: Array.isArray(value) ? (value as SocialLink[]) : [],
      });
    } else {
      fields.push({
        path: [...props, key],
        kind: key,
        value: typeof value === "string" ? value : "",
      });
    }
  }
  // Адреса кнопок и ссылок (cta.href, links[].href …); соцсети — целым списком выше.
  const visit = (node: unknown, path: TextPath) => {
    if (Array.isArray(node)) node.forEach((child, i) => visit(child, [...path, i]));
    else if (node && typeof node === "object") {
      for (const [key, child] of Object.entries(node)) {
        if (key === "socials") continue;
        // Цифры «О нас» (stats[].value, например «7» лет опыта) — не переводятся, поэтому тут.
        if (key === "value" && typeof child === "string" && path.at(-2) === "stats") {
          fields.push({ path: [...path, key], kind: "stat", value: child });
          continue;
        }
        if (key === "href" && typeof child === "string") {
          fields.push({ path: [...path, key], kind: "href", value: child });
        } else visit(child, [...path, key]);
      }
    }
  };
  visit(section.props, props);
  return fields;
}

const PROFILE_HOSTS: Partial<Record<SocialNetwork, string>> = {
  instagram: "instagram.com",
  telegram: "t.me",
  tiktok: "tiktok.com/@",
  x: "x.com",
  github: "github.com",
  youtube: "youtube.com/@",
};

/**
 * Приводит введённую ссылку к виду, который принимает схема: почта → mailto:, телефон →
 * tel:, «site.uz» → https://site.uz, «@name» у соцсети → ссылка на профиль.
 */
export function normalizeHref(raw: string, network?: SocialNetwork): string {
  const v = raw.trim();
  if (!v || v.startsWith("#") || /^(https:|mailto:|tel:)/i.test(v)) return v;
  if (/^http:\/\//i.test(v)) return `https://${v.slice(7)}`;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return `mailto:${v}`;
  if (/^\+?[0-9\s()-]{5,20}$/.test(v)) {
    return network === "whatsapp" ? `https://wa.me/${v.replace(/\D/g, "")}` : `tel:${v}`;
  }
  if (v.startsWith("@") && network && PROFILE_HOSTS[network]) {
    const host = PROFILE_HOSTS[network]!;
    return `https://${host}${host.endsWith("@") ? "" : "/"}${v.slice(1)}`;
  }
  return `https://${v}`;
}

export type ApplyLinksError = "badPath" | "invalid";
export type ApplyLinksResult =
  { ok: true; site: Site } | { ok: false; error: ApplyLinksError; path?: string };

function child(node: unknown, key: string | number): unknown {
  if (Array.isArray(node)) return typeof key === "number" ? node[key] : undefined;
  if (node && typeof node === "object" && typeof key === "string") {
    return Object.hasOwn(node, key) ? (node as Record<string, unknown>)[key] : undefined;
  }
  return undefined;
}

const isNetwork = (v: unknown): v is SocialNetwork =>
  typeof v === "string" && (SOCIAL_NETWORKS as readonly string[]).includes(v);

/**
 * Применяет правки контактов и ссылок к копии сайта. Пустой email/телефон/список соцсетей —
 * поле убирается; пустой адрес кнопки — ошибка (кнопка без ссылки не бывает).
 */
export function applyLinkEdits(site: Site, edits: readonly LinkEdit[]): ApplyLinksResult {
  const copy = structuredClone(site);
  for (const edit of edits) {
    const where = edit.path.join(".");
    const [root, p, sections, i, props] = edit.path;
    const key = edit.path.at(-1);
    if (
      root !== "pages" ||
      sections !== "sections" ||
      props !== "props" ||
      typeof p !== "number" ||
      typeof i !== "number" ||
      edit.path.length > 14
    ) {
      return { ok: false, error: "badPath", path: where };
    }
    const section = copy.pages[p]?.sections[i] as AnySection | undefined;
    if (!section) return { ok: false, error: "badPath", path: where };

    let parent: unknown = copy;
    for (const k of edit.path.slice(0, -1)) parent = child(parent, k);
    if (!parent || typeof parent !== "object" || Array.isArray(parent)) {
      return { ok: false, error: "badPath", path: where };
    }
    const obj = parent as Record<string, unknown>;
    const atProps = edit.path.length === 6;

    if (key === "email" || key === "phone" || key === "socials") {
      if (!atProps || !OPTIONAL_KEYS[section.type]?.includes(key)) {
        return { ok: false, error: "badPath", path: where };
      }
      if (key === "socials") {
        if (!Array.isArray(edit.value)) return { ok: false, error: "invalid", path: where };
        const list = edit.value
          .filter((s) => s && isNetwork(s.network) && typeof s.href === "string" && s.href.trim())
          .map((s) => ({ network: s.network, href: normalizeHref(s.href, s.network) }));
        if (list.length > 0) obj.socials = list;
        else delete obj.socials;
      } else {
        if (typeof edit.value !== "string") return { ok: false, error: "invalid", path: where };
        const v = edit.value.trim();
        if (v) obj[key] = v;
        else delete obj[key];
      }
    } else if (key === "value") {
      if (
        edit.path.at(-3) !== "stats" ||
        typeof obj.value !== "string" ||
        typeof edit.value !== "string"
      ) {
        return { ok: false, error: "badPath", path: where };
      }
      const v = edit.value.trim();
      if (!v) return { ok: false, error: "invalid", path: where };
      obj.value = v;
    } else if (key === "href") {
      if (typeof obj.href !== "string" || typeof edit.value !== "string") {
        return { ok: false, error: "badPath", path: where };
      }
      obj.href = normalizeHref(edit.value);
    } else {
      return { ok: false, error: "badPath", path: where };
    }
  }

  const parsed = siteSchema.safeParse(copy);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: "invalid", path: issue?.path.join(".") };
  }
  return { ok: true, site: parsed.data };
}
