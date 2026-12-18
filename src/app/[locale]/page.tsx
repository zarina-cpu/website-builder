import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/common/site-header";
import { LandingHero } from "@/components/landing/hero";
import { LandingPricing } from "@/components/landing/pricing";
import {
  Audience,
  Faq,
  Features,
  FinalCta,
  HowItWorks,
  LandingFooter,
} from "@/components/landing/sections";
import { languageAlternates } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getTranslations("Metadata"), getLocale()]);
  return {
    title: { absolute: `AI Website Builder — ${t("description")}` },
    description: t("description"),
    alternates: languageAlternates(locale, ""),
    openGraph: {
      title: "AI Website Builder",
      description: t("description"),
      type: "website",
      // Своё openGraph страницы заменяет картинку из src/app/opengraph-image.tsx — указываем её явно.
      images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "AI Website Builder" }],
    },
  };
}

/** Публичный лендинг сервиса (шаг 8.1). Без сессии — страница статическая для каждого языка. */
export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <LandingHero />
        <HowItWorks />
        <Features />
        <Audience />
        <LandingPricing />
        <Faq />
        <FinalCta />
      </main>
      <LandingFooter />
    </>
  );
}
