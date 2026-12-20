import type { ReactNode } from "react";

import type { Section, Site, SiteLocale } from "@/lib/site-schema";
import { cn } from "@/lib/utils";

import { PhotoCredits } from "./photo-credits";
import { makeTranslate, type Translate } from "./primitives";
import { AboutSection } from "./sections/about";
import { ContactSection } from "./sections/contact";
import { CtaSection } from "./sections/cta";
import { FaqSection } from "./sections/faq";
import { FeaturesSection } from "./sections/features";
import { FooterSection } from "./sections/footer";
import { GallerySection } from "./sections/gallery";
import { HeroSection } from "./sections/hero";
import { PricingSection } from "./sections/pricing";
import { ProjectsSection } from "./sections/projects";
import { ServicesSection } from "./sections/services";
import { TeamSection } from "./sections/team";
import { TestimonialsSection } from "./sections/testimonials";
import { SiteHeader, type SiteLanguageLink } from "./site-header";
import { themeFontClasses, themeVars } from "./theme";

/** Подписи интерфейса самого сайта (не из JSON). */
const MENU_LABEL: Record<SiteLocale, string> = {
  ru: "Меню",
  en: "Menu",
  uz: "Menyu",
  "uz-Cyrl": "Меню",
};

/** Секция → компонент. switch по type даёт TypeScript проверить, что разобраны все типы. */
function renderSection(section: Section, t: Translate, brand: string): ReactNode {
  switch (section.type) {
    case "hero":
      return <HeroSection key={section.id} section={section} t={t} />;
    case "features":
      return <FeaturesSection key={section.id} section={section} t={t} />;
    case "about":
      return <AboutSection key={section.id} section={section} t={t} />;
    case "services":
      return <ServicesSection key={section.id} section={section} t={t} />;
    case "pricing":
      return <PricingSection key={section.id} section={section} t={t} />;
    case "testimonials":
      return <TestimonialsSection key={section.id} section={section} t={t} />;
    case "gallery":
      return <GallerySection key={section.id} section={section} t={t} />;
    case "projects":
      return <ProjectsSection key={section.id} section={section} t={t} />;
    case "team":
      return <TeamSection key={section.id} section={section} t={t} />;
    case "faq":
      return <FaqSection key={section.id} section={section} t={t} />;
    case "cta":
      return <CtaSection key={section.id} section={section} t={t} />;
    case "contact":
      return <ContactSection key={section.id} section={section} t={t} />;
    case "footer":
      return <FooterSection key={section.id} section={section} t={t} brand={brand} />;
    default: {
      const unknown: never = section;
      return unknown;
    }
  }
}

/**
 * Рендер сайта из JSON (уже проверенного siteSchema). Один и тот же компонент
 * используется для живого превью и в экспортированном проекте (src/lib/export).
 * Цвета/шрифты задаются CSS-переменными из дизайн-токенов — это единственный
 * inline-style: значения приходят из данных сайта.
 */
export function SiteRenderer({
  site,
  locale,
  pageSlug,
  languages,
  className,
}: {
  site: Site;
  /** Язык показа; если его нет среди языков сайта — язык по умолчанию. */
  locale?: SiteLocale;
  /** Страница; по умолчанию — первая (главная). */
  pageSlug?: string;
  /** Переключатель языков в шапке — только в экспортированном сайте. */
  languages?: SiteLanguageLink[];
  className?: string;
}) {
  const lang = locale && site.locales.includes(locale) ? locale : site.defaultLocale;
  const t = makeTranslate(lang, site.defaultLocale);
  const page = site.pages.find((p) => p.slug === pageSlug) ?? site.pages[0]!;
  const brand = t(site.brand.name);
  const sections = page.sections.filter((section) => !section.hidden);

  return (
    <div
      lang={lang}
      data-site-root
      style={themeVars(site.theme)}
      className={cn(
        themeFontClasses(site.theme),
        "min-h-full scroll-smooth bg-(--site-bg) font-(family-name:--site-font-body) text-(--site-fg) antialiased",
        className,
      )}
    >
      <SiteHeader site={site} t={t} menuLabel={MENU_LABEL[lang]} languages={languages} />
      <main>
        {sections
          .filter((section) => section.type !== "footer")
          .map((section) => renderSection(section, t, brand))}
      </main>
      {sections
        .filter((section) => section.type === "footer")
        .map((section) => renderSection(section, t, brand))}
      <PhotoCredits sections={sections} lang={lang} />
    </div>
  );
}
