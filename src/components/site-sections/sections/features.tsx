import { Card, Heading, IconBadge, SectionIntro, SectionShell } from "../primitives";
import type { SectionProps } from "./types";

export function FeaturesSection({ section, t }: SectionProps<"features">) {
  const { title, subtitle, items } = section.props;

  if (section.variant === "list") {
    return (
      <SectionShell id={section.id} type="features">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr]">
          <SectionIntro title={t(title)} subtitle={t(subtitle)} align="left" />
          <ul className="space-y-8">
            {items.map((item, i) => (
              <li key={i} className="flex gap-5">
                <IconBadge name={item.icon} />
                <div className="space-y-1">
                  <Heading as="h3">{t(item.title)}</Heading>
                  <p className="text-(--site-muted-fg)">{t(item.text)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </SectionShell>
    );
  }

  return (
    <SectionShell id={section.id} type="features" className="bg-(--site-muted)">
      <SectionIntro title={t(title)} subtitle={t(subtitle)} />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item, i) => (
          <Card key={i} className="space-y-4">
            <IconBadge name={item.icon} />
            <Heading as="h3">{t(item.title)}</Heading>
            <p className="text-(--site-muted-fg)">{t(item.text)}</p>
          </Card>
        ))}
      </div>
    </SectionShell>
  );
}
