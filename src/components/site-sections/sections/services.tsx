import { cn } from "@/lib/utils";

import { Card, Heading, IconBadge, SectionIntro, SectionShell } from "../primitives";
import type { SectionProps } from "./types";

export function ServicesSection({ section, t }: SectionProps<"services">) {
  const { title, subtitle, items } = section.props;

  if (section.variant === "list") {
    return (
      <SectionShell id={section.id} type="services">
        <SectionIntro title={t(title)} subtitle={t(subtitle)} />
        <ul className="mx-auto max-w-3xl divide-y divide-(--site-border) border-y border-(--site-border)">
          {items.map((item, i) => (
            <li key={i} className="flex items-start justify-between gap-6 py-5">
              <div className="space-y-1">
                <Heading as="h3">{t(item.title)}</Heading>
                <p className="text-(--site-muted-fg)">{t(item.text)}</p>
              </div>
              {item.price && (
                <span className="shrink-0 font-semibold text-(--site-primary)">
                  {t(item.price)}
                </span>
              )}
            </li>
          ))}
        </ul>
      </SectionShell>
    );
  }

  return (
    <SectionShell id={section.id} type="services">
      <SectionIntro title={t(title)} subtitle={t(subtitle)} />
      {/* Четыре карточки — два ряда по две, иначе последняя осталась бы одна. */}
      <div className={cn("grid gap-6 sm:grid-cols-2", items.length !== 4 && "lg:grid-cols-3")}>
        {items.map((item, i) => (
          <Card key={i} className="flex flex-col gap-4">
            {item.icon && <IconBadge name={item.icon} />}
            <Heading as="h3">{t(item.title)}</Heading>
            <p className="flex-1 text-(--site-muted-fg)">{t(item.text)}</p>
            {item.price && (
              <p className="text-lg font-semibold text-(--site-primary)">{t(item.price)}</p>
            )}
          </Card>
        ))}
      </div>
    </SectionShell>
  );
}
