import { z } from "zod";

import {
  ctaSchema,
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
 * Секции сайта. У каждой: id (стабильный, для правок и якорей), type, variant
 * (вариант оформления — какой компонент рендерить) и props (данные).
 * Варианты оформления реализуются компонентами в src/components/site-sections/ (шаг 3.2).
 */

const title = localizedText(TEXT.title);
const medium = localizedText(TEXT.medium);
const long = localizedText(TEXT.long);
const short = localizedText(TEXT.short);

function section<T extends string, V extends readonly [string, ...string[]], P extends z.ZodType>(
  type: T,
  variants: V,
  props: P,
) {
  return z.object({
    id: idSchema,
    type: z.literal(type),
    variant: z.enum(variants),
    props,
  });
}

export const heroSection = section(
  "hero",
  ["centered", "split", "image-bg"],
  z.object({
    eyebrow: localizedText(60).optional(),
    title,
    subtitle: medium.optional(),
    primaryCta: ctaSchema.optional(),
    secondaryCta: ctaSchema.optional(),
    image: imageSchema.optional(),
  }),
);

export const featuresSection = section(
  "features",
  ["grid", "list"],
  z.object({
    title,
    subtitle: medium.optional(),
    items: z
      .array(z.object({ icon: iconSchema, title: short, text: medium }))
      .min(2)
      .max(9),
  }),
);

export const aboutSection = section(
  "about",
  ["text-image", "centered"],
  z.object({
    title,
    text: long,
    image: imageSchema.optional(),
    stats: z
      .array(z.object({ value: plainText(20), label: short }))
      .max(4)
      .optional(),
  }),
);

export const servicesSection = section(
  "services",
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
          price: localizedText(TEXT.label).optional(),
        }),
      )
      .min(1)
      .max(12),
  }),
);

export const pricingSection = section(
  "pricing",
  ["cards", "compact"],
  z.object({
    title,
    subtitle: medium.optional(),
    plans: z
      .array(
        z.object({
          name: short,
          price: localizedText(TEXT.label),
          period: localizedText(TEXT.label).optional(),
          features: z.array(short).max(10),
          cta: ctaSchema.optional(),
          highlighted: z.boolean().optional(),
        }),
      )
      .min(1)
      .max(4),
  }),
);

export const testimonialsSection = section(
  "testimonials",
  ["grid", "single"],
  z.object({
    title,
    items: z
      .array(
        z.object({
          quote: localizedText(500),
          author: short,
          role: short.optional(),
          avatar: imageSchema.optional(),
        }),
      )
      .min(1)
      .max(9),
  }),
);

export const gallerySection = section(
  "gallery",
  ["grid", "masonry"],
  z.object({
    title: title.optional(),
    images: z.array(imageSchema).min(1).max(24),
  }),
);

export const projectsSection = section(
  "projects",
  ["grid", "list"],
  z.object({
    title,
    subtitle: medium.optional(),
    items: z
      .array(
        z.object({
          title: short,
          description: medium,
          image: imageSchema.optional(),
          tags: z.array(localizedText(30)).max(6).optional(),
          href: hrefSchema.optional(),
        }),
      )
      .min(1)
      .max(12),
  }),
);

export const teamSection = section(
  "team",
  ["grid"],
  z.object({
    title,
    subtitle: medium.optional(),
    members: z
      .array(z.object({ name: short, role: short, photo: imageSchema.optional() }))
      .min(1)
      .max(12),
  }),
);

export const faqSection = section(
  "faq",
  ["accordion", "two-column"],
  z.object({
    title,
    items: z
      .array(z.object({ question: localizedText(200), answer: localizedText(1000) }))
      .min(1)
      .max(15),
  }),
);

export const ctaSection = section(
  "cta",
  ["banner", "split"],
  z.object({
    title,
    text: medium.optional(),
    cta: ctaSchema,
    secondaryCta: ctaSchema.optional(),
  }),
);

export const contactSection = section(
  "contact",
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
);

export const footerSection = section(
  "footer",
  ["simple", "columns"],
  z.object({
    tagline: medium.optional(),
    copyright: localizedText(TEXT.title),
    links: z
      .array(z.object({ label: localizedText(TEXT.label), href: hrefSchema }))
      .max(8)
      .optional(),
    socials: z.array(socialLinkSchema).max(6).optional(),
  }),
);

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
