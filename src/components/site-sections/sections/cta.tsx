import { ButtonLink, Heading, SectionShell } from "../primitives";
import type { SectionProps } from "./types";

export function CtaSection({ section, t }: SectionProps<"cta">) {
  const { title, text, cta, secondaryCta } = section.props;

  if (section.variant === "split") {
    return (
      <SectionShell id={section.id} type="cta">
        <div className="flex flex-col items-start justify-between gap-8 border-y border-(--site-border) py-10 md:flex-row md:items-center">
          <div className="max-w-xl space-y-2">
            <Heading>{t(title)}</Heading>
            {text && <p className="text-lg text-(--site-muted-fg)">{t(text)}</p>}
          </div>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href={cta.href} label={t(cta.label)} />
            {secondaryCta && (
              <ButtonLink
                href={secondaryCta.href}
                label={t(secondaryCta.label)}
                variant="outline"
              />
            )}
          </div>
        </div>
      </SectionShell>
    );
  }

  return (
    <SectionShell id={section.id} type="cta">
      <div className="space-y-6 rounded-(--site-radius) bg-(--site-primary) px-6 py-14 text-center text-(--site-primary-fg) shadow-(--site-shadow) sm:px-12">
        <Heading>{t(title)}</Heading>
        {text && <p className="mx-auto max-w-xl text-lg opacity-85">{t(text)}</p>}
        <div className="flex flex-wrap justify-center gap-3">
          <ButtonLink href={cta.href} label={t(cta.label)} variant="inverted" />
          {secondaryCta && (
            <ButtonLink
              href={secondaryCta.href}
              label={t(secondaryCta.label)}
              variant="outline"
              className="border-current bg-transparent text-(--site-primary-fg)"
            />
          )}
        </div>
      </div>
    </SectionShell>
  );
}
