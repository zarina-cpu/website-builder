import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

import { ButtonLink, Card, Heading, SectionIntro, SectionShell } from "../primitives";
import type { SectionProps } from "./types";

export function PricingSection({ section, t }: SectionProps<"pricing">) {
  const { title, subtitle, plans } = section.props;
  const compact = section.variant === "compact";

  return (
    <SectionShell id={section.id} type="pricing" className="bg-(--site-muted)">
      <SectionIntro title={t(title)} subtitle={t(subtitle)} />
      <div
        className={cn(
          "mx-auto grid gap-6",
          compact ? "max-w-3xl" : plans.length >= 3 ? "lg:grid-cols-3" : "max-w-4xl md:grid-cols-2",
          !compact && plans.length === 4 && "lg:grid-cols-4",
        )}
      >
        {plans.map((plan, i) =>
          compact ? (
            <Card key={i} className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <Heading as="h3">{t(plan.name)}</Heading>
                {plan.features.length > 0 && (
                  <p className="text-sm text-(--site-muted-fg)">
                    {plan.features.map((f) => t(f)).join(" · ")}
                  </p>
                )}
              </div>
              <p className="text-2xl font-semibold">
                {t(plan.price)}
                {plan.period && (
                  <span className="ml-1 text-sm font-normal text-(--site-muted-fg)">
                    {t(plan.period)}
                  </span>
                )}
              </p>
            </Card>
          ) : (
            <Card
              key={i}
              className={cn(
                "flex flex-col gap-6",
                plan.highlighted && "border-2 border-(--site-primary)",
              )}
            >
              <Heading as="h3">{t(plan.name)}</Heading>
              <p className="font-(family-name:--site-font-heading) text-4xl font-(--site-heading-weight)">
                {t(plan.price)}
                {plan.period && (
                  <span className="ml-1 font-(family-name:--site-font-body) text-base font-normal text-(--site-muted-fg)">
                    {t(plan.period)}
                  </span>
                )}
              </p>
              <ul className="flex-1 space-y-3">
                {plan.features.map((feature, j) => (
                  <li key={j} className="flex gap-2 text-sm">
                    <Check className="mt-0.5 size-4 shrink-0 text-(--site-primary)" aria-hidden />
                    {t(feature)}
                  </li>
                ))}
              </ul>
              {plan.cta && (
                <ButtonLink
                  href={plan.cta.href}
                  label={t(plan.cta.label)}
                  variant={plan.highlighted ? "primary" : "outline"}
                  className="w-full"
                />
              )}
            </Card>
          ),
        )}
      </div>
    </SectionShell>
  );
}
