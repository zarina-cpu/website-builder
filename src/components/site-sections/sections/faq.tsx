import { ChevronDown } from "lucide-react";

import { Heading, SectionIntro, SectionShell } from "../primitives";
import type { SectionProps } from "./types";

/** Вопросы и ответы. Аккордеон на <details>: работает без JavaScript (и в экспорте). */
export function FaqSection({ section, t }: SectionProps<"faq">) {
  const { title, items } = section.props;

  if (section.variant === "two-column") {
    return (
      <SectionShell id={section.id} type="faq">
        <SectionIntro title={t(title)} />
        <dl className="grid gap-x-12 gap-y-8 md:grid-cols-2">
          {items.map((item, i) => (
            <div key={i} className="space-y-2">
              <dt>
                <Heading as="h3">{t(item.question)}</Heading>
              </dt>
              <dd className="text-(--site-muted-fg)">{t(item.answer)}</dd>
            </div>
          ))}
        </dl>
      </SectionShell>
    );
  }

  return (
    <SectionShell id={section.id} type="faq">
      <SectionIntro title={t(title)} />
      <div className="mx-auto max-w-3xl divide-y divide-(--site-border) border-y border-(--site-border)">
        {items.map((item, i) => (
          <details key={i} className="group py-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
              {t(item.question)}
              <ChevronDown
                className="size-5 shrink-0 text-(--site-muted-fg) transition-transform group-open:rotate-180"
                aria-hidden
              />
            </summary>
            <p className="pt-3 text-(--site-muted-fg)">{t(item.answer)}</p>
          </details>
        ))}
      </div>
    </SectionShell>
  );
}
