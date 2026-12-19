import type { LocalizedText } from "@/lib/site-schema";

/** Текст шаблона на трёх языках; uz-Cyrl получается транслитерацией из uz (fillUzCyrl). */
export const tx = (ru: string, en: string, uz: string): LocalizedText => ({ ru, en, uz });

export const img = (id: string, w = 1400) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`;

/** Картинка шаблона с подписью на трёх языках. */
export const pic = (id: string, ru: string, en: string, uz: string, w?: number) => ({
  url: img(id, w),
  alt: tx(ru, en, uz),
});

export const cta = (ru: string, en: string, uz: string, href: string) => ({
  label: tx(ru, en, uz),
  href,
});
