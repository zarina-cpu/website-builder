import type { LocalizedText, SiteImageData } from "@/lib/site-schema";

/**
 * Поиск фотографии по запросу агента. Должен вернуть картинку с разрешённого хоста
 * (ALLOWED_IMAGE_HOSTS) или null, если подходящей нет.
 *
 * Источник фото пока не подключён (нужен ключ фотостока, например Unsplash API),
 * поэтому по умолчанию — noImages: сайт собирается без фотографий.
 */
export type ImageResolver = (request: {
  query: string;
  alt: LocalizedText;
  /** Например, «warm natural light» от Designer-а. */
  style: string;
}) => Promise<SiteImageData | null>;

export const noImages: ImageResolver = async () => null;
