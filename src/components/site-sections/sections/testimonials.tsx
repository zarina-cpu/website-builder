import { Quote } from "lucide-react";

import type { SectionOf } from "@/lib/site-schema";

import { Card, SectionIntro, SectionShell, SiteImage, type Translate } from "../primitives";
import type { SectionProps } from "./types";

type Item = SectionOf<"testimonials">["props"]["items"][number];

function Author({ item, t }: { item: Item; t: Translate }) {
  return (
    <figcaption className="flex items-center gap-3">
      {item.avatar && (
        <span className="size-10 overflow-hidden rounded-full">
          <SiteImage image={item.avatar} t={t} />
        </span>
      )}
      <span>
        <span className="block font-semibold">{t(item.author)}</span>
        {item.role && <span className="block text-sm text-(--site-muted-fg)">{t(item.role)}</span>}
      </span>
    </figcaption>
  );
}

export function TestimonialsSection({ section, t }: SectionProps<"testimonials">) {
  const { title, items } = section.props;

  if (section.variant === "single") {
    const [first] = items;
    return (
      <SectionShell id={section.id} type="testimonials">
        <SectionIntro title={t(title)} />
        <figure className="mx-auto max-w-3xl space-y-8 text-center">
          <Quote className="mx-auto size-10 text-(--site-primary)" aria-hidden />
          <blockquote className="font-(family-name:--site-font-heading) text-2xl leading-snug sm:text-3xl">
            {t(first!.quote)}
          </blockquote>
          <div className="flex justify-center">
            <Author item={first!} t={t} />
          </div>
        </figure>
      </SectionShell>
    );
  }

  return (
    <SectionShell id={section.id} type="testimonials">
      <SectionIntro title={t(title)} />
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {items.map((item, i) => (
          <Card key={i}>
            <figure className="flex h-full flex-col gap-6">
              <blockquote className="flex-1 text-lg leading-relaxed">{t(item.quote)}</blockquote>
              <Author item={item} t={t} />
            </figure>
          </Card>
        ))}
      </div>
    </SectionShell>
  );
}
