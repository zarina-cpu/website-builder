import { ArrowRight, Check, Sparkles } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";

import { FadeIn } from "@/components/motion/fade-in";
import { SiteRenderer } from "@/components/site-sections";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { fillUzCyrl, siteSchema, type SiteLocale } from "@/lib/site-schema";
import { coffeeShopSite } from "@/lib/site-schema/examples/coffee-shop";

import { ScaledFrame } from "./scaled-frame";

/** Первый экран: обещание, кнопки и настоящий пример сайта в рамке браузера. */
export async function LandingHero() {
  const [t, locale] = await Promise.all([getTranslations("Landing"), getLocale()]);
  const site = fillUzCyrl(siteSchema.parse(coffeeShopSite));

  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[560px] bg-[radial-gradient(ellipse_at_top_left,color-mix(in_oklab,var(--brand-mauve)_30%,transparent),transparent_55%),radial-gradient(ellipse_at_top_right,color-mix(in_oklab,var(--brand-olive)_30%,transparent),transparent_55%)] dark:opacity-40"
      />
      <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-6 pt-16 pb-20 lg:grid-cols-[1fr_1.1fr] lg:pt-24">
        <FadeIn className="space-y-6">
          <Badge variant="secondary" className="gap-1.5">
            <Sparkles className="size-3.5" />
            {t("hero.badge")}
          </Badge>
          <h1 className="font-heading text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
            {t("hero.title")}
          </h1>
          <p className="text-muted-foreground max-w-xl text-lg text-pretty">{t("hero.subtitle")}</p>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" asChild>
              <Link href="/sign-up">
                {t("hero.cta")}
                <ArrowRight />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <a href="#how-it-works">{t("hero.secondary")}</a>
            </Button>
          </div>
          <p className="text-muted-foreground flex items-center gap-2 text-sm">
            <Check className="text-primary size-4" />
            {t("hero.note")}
          </p>
        </FadeIn>

        <FadeIn delay={0.15} className="relative">
          <figure className="bg-card overflow-hidden rounded-xl border shadow-2xl shadow-black/10">
            <div className="bg-muted/60 flex items-center gap-2 border-b px-4 py-2.5">
              <span className="flex gap-1.5" aria-hidden>
                <span className="size-2.5 rounded-full bg-red-400" />
                <span className="size-2.5 rounded-full bg-amber-400" />
                <span className="size-2.5 rounded-full bg-emerald-400" />
              </span>
              <span className="bg-background text-muted-foreground mx-auto truncate rounded-md px-3 py-0.5 text-xs">
                {t("demo.prompt")}
              </span>
            </div>
            <ScaledFrame>
              <SiteRenderer site={site} locale={locale as SiteLocale} />
            </ScaledFrame>
            <figcaption className="sr-only">{t("demo.label")}</figcaption>
          </figure>

          <div className="bg-card absolute -bottom-6 -left-2 hidden w-64 space-y-2 rounded-xl border p-3 text-sm shadow-xl sm:block lg:-left-10">
            <p className="bg-primary text-primary-foreground ml-auto w-fit rounded-2xl rounded-br-sm px-3 py-1.5">
              {t("demo.chatUser")}
            </p>
            <p className="bg-muted w-fit rounded-2xl rounded-bl-sm px-3 py-1.5">
              <Check className="text-primary mr-1 inline size-4" />
              {t("demo.chatAi")}
            </p>
          </div>
        </FadeIn>
      </div>
    </section>
  );
}
