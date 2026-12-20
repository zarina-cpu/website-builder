import { z } from "zod";

import { SITE_LOCALES } from "./locales";

/**
 * Базовые «кирпичики» схемы сайта. Здесь собраны все ограничения безопасности:
 * никакого HTML, ссылки только разрешённых видов, картинки только с разрешённых хостов,
 * иконки и шрифты — только из белых списков.
 */

// ---------- Текст ----------

/** Похоже на HTML-тег или HTML-сущность — такие строки запрещены. */
const HTML_LIKE = /<\s*\/?\s*[a-z!?]|&[a-z]+;|&#\d+;/i;

/** Обычная строка без HTML, с обрезкой пробелов и ограничением длины. */
export function plainText(max: number) {
  return z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((v) => !HTML_LIKE.test(v), { error: "HTML is not allowed" });
}

/** Ограничения длины текстов (символов). */
export const TEXT = {
  label: 40, // кнопки, пункты меню
  short: 80, // имена, названия элементов
  title: 120, // заголовки
  medium: 300, // подзаголовки, описания карточек
  long: 1500, // абзацы «О нас», ответы FAQ
} as const;

/**
 * Текст на нескольких языках: { ru: "...", en: "...", uz: "...", "uz-Cyrl": "..." }.
 * Схема не требует все языки сразу — полноту для языков сайта проверяет
 * findMissingTranslations() (агент Reviewer).
 */
export function localizedText(max: number) {
  return z.partialRecord(z.enum(SITE_LOCALES), plainText(max));
}
export type LocalizedText = Partial<Record<(typeof SITE_LOCALES)[number], string>>;

// ---------- Идентификаторы ----------

/** Стабильный id секции/страницы: "sec_hero_1". По нему адресуются правки из чата и якоря (#id). */
export const idSchema = z
  .string()
  .regex(/^[a-z][a-z0-9_-]{1,40}$/, { error: "Use lowercase latin letters, digits, _ or -" });

// ---------- Ссылки ----------

/** Разрешены только: #якорь, https://, mailto:, tel:. */
export const hrefSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (v) =>
      /^#[a-z][a-z0-9_-]{0,40}$/.test(v) ||
      /^mailto:[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v) ||
      /^tel:\+?[0-9\s()-]{5,20}$/.test(v) ||
      isHttpsUrl(v),
    { error: "Only #anchor, https://, mailto: and tel: links are allowed" },
  );

function isHttpsUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

// ---------- Картинки ----------

/**
 * Откуда можно брать картинки: фотосток Unsplash (генерация) и Neon Object Storage —
 * сюда загружает файлы пользователь (бакет site-images, шаг 9.5). Хост хранилища зависит
 * от ветки Neon (br-….storage.<кластер>.<регион>.aws.neon.tech), поэтому проверяем по шаблону.
 */
export const ALLOWED_IMAGE_HOSTS = ["images.unsplash.com"] as const;
const NEON_STORAGE_HOST = /^br-[a-z0-9-]+\.storage\.[a-z0-9-]+\.[a-z0-9-]+\.aws\.neon\.tech$/;
/** Бакет с картинками сайтов в Neon Object Storage. */
export const SITE_IMAGES_BUCKET = "site-images";

export function isAllowedImageUrl(value: string) {
  if (!isHttpsUrl(value)) return false;
  const url = new URL(value);
  if ((ALLOWED_IMAGE_HOSTS as readonly string[]).includes(url.hostname)) return true;
  return NEON_STORAGE_HOST.test(url.hostname) && url.pathname.startsWith(`/${SITE_IMAGES_BUCKET}/`);
}

export const imageUrlSchema = z
  .string()
  .trim()
  .max(1000)
  .refine(isAllowedImageUrl, {
    error: `Images are allowed only from: ${ALLOWED_IMAGE_HOSTS.join(", ")} and the site-images storage`,
  });

/**
 * Автор фото с фотостока. Unsplash требует подписывать автора со ссылкой на его
 * профиль и на сам Unsplash — подпись выводит SiteRenderer внизу сайта.
 */
export const imageCreditSchema = z.object({
  name: plainText(TEXT.short),
  url: z
    .string()
    .trim()
    .max(500)
    .refine((v) => isHttpsUrl(v) && new URL(v).hostname === "unsplash.com", {
      error: "Credit link must point to unsplash.com",
    }),
});

export const imageSchema = z.object({
  url: imageUrlSchema,
  alt: localizedText(TEXT.medium),
  credit: imageCreditSchema.optional(),
});

export type SiteImageCredit = z.infer<typeof imageCreditSchema>;

export type SiteImageData = z.infer<typeof imageSchema>;

// ---------- Кнопки ----------

export const ctaSchema = z.object({
  label: localizedText(TEXT.label),
  href: hrefSchema,
});

// ---------- Иконки ----------

/**
 * Иконки из lucide-react (имена в kebab-case). Белый список, чтобы агент не придумывал
 * несуществующие имена; тест проверяет, что каждая есть в lucide-react.
 */
export const ICON_NAMES = [
  "sparkles",
  "rocket",
  "star",
  "heart",
  "check",
  "shield-check",
  "zap",
  "clock",
  "truck",
  "coffee",
  "utensils",
  "cake",
  "shopping-bag",
  "gift",
  "camera",
  "palette",
  "pen-tool",
  "code",
  "smartphone",
  "monitor",
  "globe",
  "map-pin",
  "phone",
  "mail",
  "calendar",
  "users",
  "user",
  "briefcase",
  "building",
  "house",
  "leaf",
  "sun",
  "award",
  "trophy",
  "target",
  "trending-up",
  "chart-bar",
  "message-circle",
  "headphones",
  "wrench",
  "scissors",
  "dumbbell",
  "graduation-cap",
  "book-open",
  "music",
  "car",
  "plane",
  "baby",
  "paw-print",
  "stethoscope",
  "credit-card",
  "lock",
  "wifi",
  "layers",
  "lightbulb",
  "smile",
  "thumbs-up",
  "package",
  "hand-heart",
  "handshake",
  "flower",
  "shirt",
  "gem",
  "pizza",
  "wine",
  "bike",
  "tree-pine",
] as const;
export type IconName = (typeof ICON_NAMES)[number];
export const iconSchema = z.enum(ICON_NAMES);

// ---------- Соцсети ----------

export const SOCIAL_NETWORKS = [
  "instagram",
  "telegram",
  "facebook",
  "youtube",
  "tiktok",
  "linkedin",
  "x",
  "github",
  "whatsapp",
] as const;

export const socialLinkSchema = z.object({
  network: z.enum(SOCIAL_NETWORKS),
  href: hrefSchema,
});
