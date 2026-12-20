import { z } from "zod";

import {
  hrefSchema,
  iconSchema,
  idSchema,
  imageSchema,
  localizedText,
  plainText,
  socialLinkSchema,
  TEXT,
} from "./primitives";

/**
 * Описание всех секций в виде фабрики: одни и те же поля используются
 *  - в схеме сайта (text = localizedText, image = { url, alt });
 *  - в ответах агентов (text = обязательный текст на каждом языке сайта,
 *    image = поисковый запрос для фотостока) — src/lib/agents/schemas.ts.
 * Так у сайта и у агентов не может быть разных представлений о секциях.
 */
export type SectionKit<TT extends z.ZodType, IT extends z.ZodType> = {
  text: (max: number) => TT;
  image: IT;
};

const def = <V extends readonly [string, ...string[]], P extends z.ZodType>(
  variants: V,
  props: P,
) => ({ variants, props }) as const;

export function defineSections<TT extends z.ZodType, IT extends z.ZodType>({
  text,
  image,
}: SectionKit<TT, IT>) {
  const title = text(TEXT.title);
  const medium = text(TEXT.medium);
  const long = text(TEXT.long);
  const short = text(TEXT.short);
  const cta = z.object({ label: text(TEXT.label), href: hrefSchema });

  return {
    hero: def(
      ["centered", "split", "image-bg"],
      z.object({
        eyebrow: text(60).optional(),
        title,
        subtitle: medium.optional(),
        primaryCta: cta.optional(),
        secondaryCta: cta.optional(),
        image: image.optional(),
      }),
    ),

    features: def(
      ["grid", "list"],
      z.object({
        title,
        subtitle: medium.optional(),
        items: z
          .array(z.object({ icon: iconSchema, title: short, text: medium }))
          .min(2)
          .max(9),
      }),
    ),

    about: def(
      ["text-image", "centered"],
      z.object({
        title,
        text: long,
        image: image.optional(),
        stats: z
          .array(z.object({ value: plainText(20), label: short }))
          .max(4)
          .optional(),
      }),
    ),

    services: def(
      ["cards", "list"],
      z.object({
        title,
        subtitle: medium.optional(),
        items: z
          .array(
            z.object({
              icon: iconSchema.optional(),
              title: short,
              text: medium,
              price: text(TEXT.label).optional(),
            }),
          )
          .min(1)
          .max(12),
      }),
    ),

    pricing: def(
      ["cards", "compact"],
      z.object({
        title,
        subtitle: medium.optional(),
        plans: z
          .array(
            z.object({
              name: short,
              price: text(TEXT.label),
              period: text(TEXT.label).optional(),
              features: z.array(short).max(10),
              cta: cta.optional(),
              highlighted: z.boolean().optional(),
            }),
          )
          .min(1)
          .max(4),
      }),
    ),

    testimonials: def(
      ["grid", "single"],
      z.object({
        title,
        items: z
          .array(
            z.object({
              quote: text(500),
              author: short,
              role: short.optional(),
              avatar: image.optional(),
            }),
          )
          .min(1)
          .max(9),
      }),
    ),

    gallery: def(
      ["grid", "masonry"],
      z.object({
        title: title.optional(),
        images: z.array(image).min(1).max(24),
      }),
    ),

    projects: def(
      ["grid", "list"],
      z.object({
        title,
        subtitle: medium.optional(),
        items: z
          .array(
            z.object({
              title: short,
              description: medium,
              image: image.optional(),
              tags: z.array(text(30)).max(6).optional(),
              href: hrefSchema.optional(),
            }),
          )
          .min(1)
          .max(12),
      }),
    ),

    team: def(
      ["grid"],
      z.object({
        title,
        subtitle: medium.optional(),
        members: z
          .array(z.object({ name: short, role: short, photo: image.optional() }))
          .min(1)
          .max(12),
      }),
    ),

    faq: def(
      ["accordion", "two-column"],
      z.object({
        title,
        items: z
          .array(z.object({ question: text(200), answer: text(1000) }))
          .min(1)
          .max(15),
      }),
    ),

    cta: def(
      ["banner", "split"],
      z.object({
        title,
        text: medium.optional(),
        cta: cta,
        secondaryCta: cta.optional(),
      }),
    ),

    contact: def(
      ["simple", "split"],
      z.object({
        title,
        text: medium.optional(),
        email: z.email().max(200).optional(),
        phone: z
          .string()
          .regex(/^\+?[0-9\s()-]{5,20}$/)
          .optional(),
        address: medium.optional(),
        hours: medium.optional(),
        socials: z.array(socialLinkSchema).max(6).optional(),
      }),
    ),

    footer: def(
      ["simple", "columns"],
      z.object({
        tagline: medium.optional(),
        copyright: text(TEXT.title),
        links: z
          .array(z.object({ label: text(TEXT.label), href: hrefSchema }))
          .max(8)
          .optional(),
        socials: z.array(socialLinkSchema).max(6).optional(),
      }),
    ),
  } as const;
}

const siteSections = defineSections({ text: localizedText, image: imageSchema });

/**
 * Секции сайта. У каждой: id (стабильный, для правок и якорей), type, variant
 * (вариант оформления — какой компонент рендерить) и props (данные).
 * Варианты оформления реализуются компонентами в src/components/site-sections/.
 */
function section<T extends string, V extends readonly [string, ...string[]], P extends z.ZodType>(
  type: T,
  { variants, props }: { variants: V; props: P },
) {
  return z.object({
    id: idSchema,
    type: z.literal(type),
    variant: z.enum(variants),
    /** Секция скрыта: остаётся в данных (можно включить обратно), но на сайте не показывается. */
    hidden: z.boolean().optional(),
    props,
  });
}

export const heroSection = section("hero", siteSections.hero);
export const featuresSection = section("features", siteSections.features);
export const aboutSection = section("about", siteSections.about);
export const servicesSection = section("services", siteSections.services);
export const pricingSection = section("pricing", siteSections.pricing);
export const testimonialsSection = section("testimonials", siteSections.testimonials);
export const gallerySection = section("gallery", siteSections.gallery);
export const projectsSection = section("projects", siteSections.projects);
export const teamSection = section("team", siteSections.team);
export const faqSection = section("faq", siteSections.faq);
export const ctaSection = section("cta", siteSections.cta);
export const contactSection = section("contact", siteSections.contact);
export const footerSection = section("footer", siteSections.footer);

export const sectionSchema = z.discriminatedUnion("type", [
  heroSection,
  featuresSection,
  aboutSection,
  servicesSection,
  pricingSection,
  testimonialsSection,
  gallerySection,
  projectsSection,
  teamSection,
  faqSection,
  ctaSection,
  contactSection,
  footerSection,
]);

export type Section = z.infer<typeof sectionSchema>;
export type SectionType = Section["type"];
/** Секция конкретного типа: SectionOf<"hero">. */
export type SectionOf<T extends SectionType> = Extract<Section, { type: T }>;

export const SECTION_TYPES = sectionSchema.options.map((o) => o.shape.type.value) as SectionType[];

/** Варианты оформления для каждого типа секции. */
export const SECTION_VARIANTS = Object.fromEntries(
  sectionSchema.options.map((o) => [o.shape.type.value, o.shape.variant.options]),
) as { [T in SectionType]: SectionOf<T>["variant"][] };
