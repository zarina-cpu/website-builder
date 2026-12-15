import { cn } from "@/lib/utils";

import { Heading, SectionShell, SiteImage } from "../primitives";
import type { SectionProps } from "./types";

export function AboutSection({ section, t }: SectionProps<"about">) {
  const { title, text, image, stats } = section.props;
  const centered = section.variant === "centered" || !image;

  const body = (
    <div className={cn("space-y-6", centered && "mx-auto max-w-3xl text-center")}>
      <Heading>{t(title)}</Heading>
      <p className="text-lg leading-relaxed whitespace-pre-line text-(--site-muted-fg)">
        {t(text)}
      </p>
      {stats && stats.length > 0 && (
        <dl
          className={cn(
            "grid grid-cols-2 gap-6 pt-4 sm:grid-cols-4",
            centered && "mx-auto max-w-2xl",
          )}
        >
          {stats.map((stat, i) => (
            <div key={i} className="space-y-1">
              <dt className="sr-only">{t(stat.label)}</dt>
              <dd className="font-(family-name:--site-font-heading) text-3xl font-(--site-heading-weight) text-(--site-primary)">
                {stat.value}
              </dd>
              <dd className="text-sm text-(--site-muted-fg)">{t(stat.label)}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );

  return (
    <SectionShell id={section.id} type="about">
      {centered ? (
        body
      ) : (
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div className="aspect-[4/5] overflow-hidden rounded-(--site-radius) shadow-(--site-shadow) lg:aspect-square">
            <SiteImage image={image!} t={t} />
          </div>
          {body}
        </div>
      )}
    </SectionShell>
  );
}
