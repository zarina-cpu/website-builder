import { z } from "zod";

/**
 * Дизайн-токены сайта: цвета, шрифты, скругления, отступы, тени, общий стиль.
 * Подбирает агент Designer.
 */

export const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, { error: "Use a 6-digit hex color, e.g. #4f46e5" })
  .transform((v) => v.toLowerCase());

/**
 * Шрифты Google Fonts с поддержкой кириллицы (нужна для ru и uz-Cyrl).
 * Подключаются через next/font в превью и в экспортируемом проекте.
 */
export const FONT_NAMES = [
  "Inter",
  "Manrope",
  "Montserrat",
  "Roboto",
  "Open Sans",
  "Rubik",
  "Nunito",
  "Raleway",
  "Unbounded",
  "Playfair Display",
  "Lora",
  "Merriweather",
  "PT Serif",
] as const;
export type FontName = (typeof FONT_NAMES)[number];

export const designTokensSchema = z.object({
  colors: z.object({
    primary: hexColorSchema,
    primaryForeground: hexColorSchema,
    secondary: hexColorSchema,
    accent: hexColorSchema,
    background: hexColorSchema,
    foreground: hexColorSchema,
    muted: hexColorSchema,
    mutedForeground: hexColorSchema,
    border: hexColorSchema,
  }),
  fonts: z.object({
    heading: z.enum(FONT_NAMES),
    body: z.enum(FONT_NAMES),
  }),
  radius: z.enum(["none", "sm", "md", "lg", "full"]),
  spacing: z.enum(["compact", "normal", "airy"]),
  shadow: z.enum(["none", "soft", "strong"]),
  style: z.enum(["minimal", "bold", "elegant", "playful", "corporate"]),
});

export type DesignTokens = z.infer<typeof designTokensSchema>;
