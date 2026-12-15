import { ArrowUpRight } from "lucide-react";

import { cn } from "@/lib/utils";

import { Card, Heading, SectionIntro, SectionShell, SiteImage } from "../primitives";
import type { SectionProps } from "./types";

export function ProjectsSection({ section, t }: SectionProps<"projects">) {
  const { title, subtitle, items } = section.props;
  const list = section.variant === "list";

  return (
    <SectionShell id={section.id} type="projects">
      <SectionIntro title={t(title)} subtitle={t(subtitle)} />
      <div
        className={cn("grid gap-8", list ? "mx-auto max-w-4xl" : "sm:grid-cols-2 lg:grid-cols-3")}
      >
        {items.map((item, i) => (
          <Card
            key={i}
            className={cn(
              "overflow-hidden p-0",
              list && item.image && "grid sm:grid-cols-[2fr_3fr]",
            )}
          >
            {item.image && (
              <div
                className={cn(
                  "overflow-hidden",
                  list ? "aspect-[4/3] sm:aspect-auto" : "aspect-[4/3]",
                )}
              >
                <SiteImage image={item.image} t={t} />
              </div>
            )}
            <div className="space-y-3 p-6">
              <Heading as="h3">
                {item.href ? (
                  <a
                    href={item.href}
                    className="inline-flex items-center gap-1 hover:text-(--site-primary)"
                    {...(item.href.startsWith("https://")
                      ? { target: "_blank", rel: "noopener noreferrer" }
                      : {})}
                  >
                    {t(item.title)}
                    <ArrowUpRight className="size-4" aria-hidden />
                  </a>
                ) : (
                  t(item.title)
                )}
              </Heading>
              <p className="text-(--site-muted-fg)">{t(item.description)}</p>
              {item.tags && item.tags.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {item.tags.map((tag, j) => (
                    <li
                      key={j}
                      className="rounded-full bg-(--site-secondary) px-3 py-1 text-xs font-medium text-(--site-primary)"
                    >
                      {t(tag)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        ))}
      </div>
    </SectionShell>
  );
}
