import { cn } from "@/lib/utils";

import { SocialLinks } from "./socials";
import type { SectionProps } from "./types";

export function FooterSection({ section, t, brand }: SectionProps<"footer"> & { brand: string }) {
  const { tagline, copyright, links, socials } = section.props;
  const columns = section.variant === "columns";

  return (
    <footer
      id={section.id}
      data-section-id={section.id}
      data-section-type="footer"
      className="border-t border-(--site-border) py-12"
    >
      <div
        className={cn(
          "mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 sm:px-8",
          columns && "md:flex-row md:justify-between",
        )}
      >
        <div className="max-w-sm space-y-2">
          <p className="font-(family-name:--site-font-heading) text-xl font-(--site-heading-weight)">
            {brand}
          </p>
          {tagline && <p className="text-sm text-(--site-muted-fg)">{t(tagline)}</p>}
        </div>
        {(links?.length || socials?.length) && (
          <div className="space-y-4">
            {links && links.length > 0 && (
              <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                {links.map((link, i) => (
                  <li key={i}>
                    <a href={link.href} className="hover:text-(--site-primary)">
                      {t(link.label)}
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {socials && socials.length > 0 && <SocialLinks socials={socials} />}
          </div>
        )}
      </div>
      <p className="mx-auto mt-8 w-full max-w-6xl px-5 text-xs text-(--site-muted-fg) sm:px-8">
        {t(copyright)}
      </p>
    </footer>
  );
}
