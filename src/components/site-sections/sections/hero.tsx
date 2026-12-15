import { cn } from "@/lib/utils";

import { ButtonLink, Heading, SectionShell, SiteImage } from "../primitives";
import type { SectionProps } from "./types";

export function HeroSection({ section, t }: SectionProps<"hero">) {
  const { eyebrow, title, subtitle, primaryCta, secondaryCta, image } = section.props;
  const variant = section.variant;
  const imageBg = variant === "image-bg" && image;

  const text = (
    <div
      className={cn(
        "space-y-6",
        variant !== "split" && "mx-auto max-w-3xl text-center",
        imageBg && "text-white",
      )}
    >
      {eyebrow && (
        <p
          className={cn(
            "text-sm font-semibold tracking-wide uppercase",
            imageBg ? "text-white/80" : "text-(--site-primary)",
          )}
        >
          {t(eyebrow)}
        </p>
      )}
      <Heading as="h1">{t(title)}</Heading>
      {subtitle && (
        <p
          className={cn("text-lg sm:text-xl", imageBg ? "text-white/85" : "text-(--site-muted-fg)")}
        >
          {t(subtitle)}
        </p>
      )}
      {(primaryCta || secondaryCta) && (
        <div className={cn("flex flex-wrap gap-3", variant !== "split" && "justify-center")}>
          {primaryCta && (
            <ButtonLink
              href={primaryCta.href}
              label={t(primaryCta.label)}
              variant={imageBg ? "inverted" : "primary"}
            />
          )}
          {secondaryCta && (
            <ButtonLink href={secondaryCta.href} label={t(secondaryCta.label)} variant="outline" />
          )}
        </div>
      )}
    </div>
  );

  if (imageBg) {
    return (
      <section
        id={section.id}
        data-section-id={section.id}
        data-section-type="hero"
        className="relative isolate overflow-hidden py-[calc(var(--site-section-y)*1.5)]"
      >
        <div className="absolute inset-0 -z-10">
          <SiteImage image={image} t={t} priority />
          <div className="absolute inset-0 bg-black/55" />
        </div>
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">{text}</div>
      </section>
    );
  }

  return (
    <SectionShell id={section.id} type="hero">
      {variant === "split" ? (
        <div className="grid items-center gap-12 lg:grid-cols-2">
          {text}
          {image && (
            <div className="aspect-[4/3] overflow-hidden rounded-(--site-radius) shadow-(--site-shadow)">
              <SiteImage image={image} t={t} priority />
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-12">
          {text}
          {image && (
            <div className="mx-auto aspect-[16/7] max-w-5xl overflow-hidden rounded-(--site-radius) shadow-(--site-shadow)">
              <SiteImage image={image} t={t} priority />
            </div>
          )}
        </div>
      )}
    </SectionShell>
  );
}
