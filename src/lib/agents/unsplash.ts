import { z } from "zod";

import { imageSchema } from "@/lib/site-schema";

import type { ImageResolver } from "./images";

/**
 * Фото для сайтов из Unsplash (https://unsplash.com/documentation).
 *
 * Правила Unsplash API, которые здесь соблюдаются:
 *  - картинки показываются прямо с images.unsplash.com (hotlinking), по ссылке из ответа API;
 *  - у каждого фото — автор со ссылкой на профиль и на Unsplash (credit → подпись на сайте);
 *  - при использовании фото вызывается его download_location (учёт скачиваний).
 *
 * Ключ (UNSPLASH_ACCESS_KEY) передаётся параметром: модуль не читает process.env,
 * ключ живёт только на сервере (generate.ts).
 */

/** Имя приложения для utm-меток в ссылках на Unsplash (требование их правил). */
export const UNSPLASH_UTM = "utm_source=ai_website_builder&utm_medium=referral";

const API = "https://api.unsplash.com";
const REQUEST_TIMEOUT_MS = 8000;

const searchResponseSchema = z.object({
  results: z.array(
    z.object({
      id: z.string(),
      urls: z.object({ raw: z.string() }),
      user: z.object({ name: z.string(), links: z.object({ html: z.string() }) }),
      links: z.object({ download_location: z.string() }),
    }),
  ),
});

type UnsplashPhoto = z.infer<typeof searchResponseSchema>["results"][number];

export function withUtm(url: string) {
  return `${url}${url.includes("?") ? "&" : "?"}${UNSPLASH_UTM}`;
}

/**
 * Резолвер картинок для одной генерации. Одинаковые запросы не ищутся повторно
 * (круги исправлений собирают сайт заново), одно фото не повторяется на сайте.
 * Любая ошибка Unsplash (лимит, сеть) — null: сайт соберётся без этого фото.
 */
export function createUnsplashResolver(
  accessKey: string,
  fetchImpl: typeof fetch = fetch,
): ImageResolver {
  const headers = { Authorization: `Client-ID ${accessKey}`, "Accept-Version": "v1" };
  const byQuery = new Map<string, Promise<UnsplashPhoto[]>>();
  const used = new Set<string>();
  const chosen = new Map<string, ReturnType<typeof toImage>>();

  async function search(query: string): Promise<UnsplashPhoto[]> {
    const params = new URLSearchParams({
      query,
      per_page: "10",
      orientation: "landscape",
      content_filter: "high",
    });
    const response = await fetchImpl(`${API}/search/photos?${params}`, {
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Unsplash search failed: ${response.status}`);
    return searchResponseSchema.parse(await response.json()).results;
  }

  function trackDownload(photo: UnsplashPhoto) {
    // Требование Unsplash; ответ не нужен, ошибка не мешает генерации.
    fetchImpl(photo.links.download_location, {
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }).catch(() => {});
  }

  return async ({ query, alt, style }) => {
    const fullQuery = [query, style]
      .map((s) => s.trim())
      .filter(Boolean)
      .join(" ");
    // Тот же запрос в следующем круге исправлений — та же картинка.
    const key = `${fullQuery}\n${JSON.stringify(alt)}`;
    if (chosen.has(key)) return chosen.get(key)!;

    try {
      if (!byQuery.has(fullQuery)) byQuery.set(fullQuery, search(fullQuery));
      let photos = await byQuery.get(fullQuery)!;
      // Со стилем ничего не нашлось — ищем без него.
      if (photos.length === 0 && style.trim() && fullQuery !== query.trim()) {
        if (!byQuery.has(query)) byQuery.set(query, search(query));
        photos = await byQuery.get(query)!;
      }
      const photo = photos.find((p) => !used.has(p.id)) ?? photos[0];
      const image = photo ? toImage(photo, alt) : null;
      if (photo && image) {
        used.add(photo.id);
        trackDownload(photo);
      }
      chosen.set(key, image);
      return image;
    } catch (error) {
      console.warn("Unsplash image skipped:", error instanceof Error ? error.message : error);
      byQuery.delete(fullQuery);
      return null;
    }
  };
}

function toImage(photo: UnsplashPhoto, alt: Parameters<ImageResolver>[0]["alt"]) {
  const url = new URL(photo.urls.raw);
  url.searchParams.set("auto", "format");
  url.searchParams.set("fit", "crop");
  url.searchParams.set("w", "1600");
  url.searchParams.set("q", "80");
  const parsed = imageSchema.safeParse({
    url: url.toString(),
    alt,
    credit: { name: photo.user.name, url: withUtm(photo.user.links.html) },
  });
  return parsed.success ? parsed.data : null;
}
