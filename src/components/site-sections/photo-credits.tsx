import type { Section, SiteImageCredit, SiteLocale } from "@/lib/site-schema";

/** Подпись перед списком авторов фото. */
const PHOTOS_LABEL: Record<SiteLocale, string> = {
  ru: "Фото",
  en: "Photos",
  uz: "Suratlar",
  "uz-Cyrl": "Суратлар",
};

const UNSPLASH_URL = "https://unsplash.com/?utm_source=ai_website_builder&utm_medium=referral";

/** Все авторы фото на странице (без повторов), в порядке появления. */
export function collectPhotoCredits(sections: Section[]): SiteImageCredit[] {
  const byUrl = new Map<string, SiteImageCredit>();
  const visit = (value: unknown) => {
    if (Array.isArray(value)) return value.forEach(visit);
    if (!value || typeof value !== "object") return;
    const obj = value as Record<string, unknown>;
    const credit = obj.credit as SiteImageCredit | undefined;
    if (typeof obj.url === "string" && credit?.url && !byUrl.has(credit.url)) {
      byUrl.set(credit.url, credit);
    }
    Object.values(obj).forEach(visit);
  };
  sections.forEach((s) => visit(s.props));
  return [...byUrl.values()];
}

/**
 * Подпись авторов фото с Unsplash — обязательна по их правилам: имя автора
 * со ссылкой на профиль и ссылка на Unsplash.
 */
export function PhotoCredits({ sections, lang }: { sections: Section[]; lang: SiteLocale }) {
  const credits = collectPhotoCredits(sections);
  if (credits.length === 0) return null;

  return (
    <p className="mx-auto w-full max-w-6xl px-5 pb-6 text-xs text-(--site-muted-fg) sm:px-8">
      {PHOTOS_LABEL[lang]}:{" "}
      {credits.map((credit, i) => (
        <span key={credit.url}>
          {i > 0 && ", "}
          <a href={credit.url} target="_blank" rel="noopener noreferrer" className="underline">
            {credit.name}
          </a>
        </span>
      ))}
      {" · "}
      <a href={UNSPLASH_URL} target="_blank" rel="noopener noreferrer" className="underline">
        Unsplash
      </a>
    </p>
  );
}
