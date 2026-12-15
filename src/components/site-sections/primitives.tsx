import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

import type { IconName, SiteImageData, LocalizedText, SiteLocale } from "@/lib/site-schema";
import { pickText } from "@/lib/site-schema";
import { cn } from "@/lib/utils";

import { SITE_ICONS } from "./icons";

/** Перевод LocalizedText на язык показа (с запасным языком сайта). */
export type Translate = (text: LocalizedText | undefined) => string;

export function makeTranslate(locale: SiteLocale, fallback: SiteLocale): Translate {
  return (text) => pickText(text, locale, fallback);
}

/** Общая обёртка секции: якорь (#id), data-section-id для выбора в чате, вертикальные отступы. */
export function SectionShell({
  id,
  type,
  className,
  children,
}: {
  id: string;
  type: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      data-section-id={id}
      data-section-type={type}
      className={cn("scroll-mt-20 py-(--site-section-y)", className)}
    >
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">{children}</div>
    </section>
  );
}

export function Heading({
  as: Tag = "h2",
  className,
  children,
}: {
  as?: "h1" | "h2" | "h3";
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag
      className={cn(
        "font-(family-name:--site-font-heading) font-(--site-heading-weight) tracking-(--site-heading-tracking) text-balance",
        Tag === "h1" && "text-4xl leading-[1.1] sm:text-5xl lg:text-6xl",
        Tag === "h2" && "text-3xl leading-tight sm:text-4xl",
        Tag === "h3" && "text-lg leading-snug",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/** Заголовок секции + подзаголовок, по центру или слева. */
export function SectionIntro({
  title,
  subtitle,
  align = "center",
}: {
  title?: string;
  subtitle?: string;
  align?: "center" | "left";
}) {
  if (!title && !subtitle) return null;
  return (
    <div className={cn("mb-12 max-w-2xl space-y-3", align === "center" && "mx-auto text-center")}>
      {title && <Heading>{title}</Heading>}
      {subtitle && <p className="text-lg text-(--site-muted-fg)">{subtitle}</p>}
    </div>
  );
}

export function ButtonLink({
  href,
  label,
  variant = "primary",
  className,
}: {
  href: string;
  label: string;
  variant?: "primary" | "outline" | "inverted";
  className?: string;
}) {
  const external = href.startsWith("https://");
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={cn(
        "inline-flex h-11 items-center justify-center gap-2 rounded-(--site-radius-button) px-6 text-sm font-semibold transition-opacity hover:opacity-90",
        variant === "primary" && "bg-(--site-primary) text-(--site-primary-fg)",
        variant === "outline" && "border border-(--site-border) bg-(--site-bg) text-(--site-fg)",
        variant === "inverted" && "bg-(--site-primary-fg) text-(--site-primary)",
        className,
      )}
    >
      {label}
      {variant === "primary" && <ArrowRight className="size-4" />}
    </a>
  );
}

export function SiteIcon({ name, className }: { name: IconName; className?: string }) {
  const Icon = SITE_ICONS[name];
  return <Icon className={className} aria-hidden />;
}

/** Иконка в цветном квадрате — для карточек. */
export function IconBadge({ name }: { name: IconName }) {
  return (
    <span className="flex size-11 items-center justify-center rounded-(--site-radius) bg-(--site-secondary) text-(--site-primary)">
      <SiteIcon name={name} className="size-5" />
    </span>
  );
}

/**
 * Картинка с разрешённого хоста (проверено схемой). Обычный <img>: превью и экспорт
 * не зависят от настроек next/image.
 */
export function SiteImage({
  image,
  t,
  className,
  priority,
}: {
  image: SiteImageData;
  t: Translate;
  className?: string;
  priority?: boolean;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={image.url}
      alt={t(image.alt)}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      className={cn("h-full w-full object-cover", className)}
    />
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        "rounded-(--site-radius) border border-(--site-border) bg-(--site-bg) p-6 shadow-(--site-shadow)",
        className,
      )}
    >
      {children}
    </div>
  );
}
