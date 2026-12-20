import type { DesignTokens } from "@/lib/site-schema";

/**
 * Дизайн-токены → CSS-переменные --site-* (всё, кроме шрифтов: им нужен next/font, см. theme.ts).
 * Отдельный файл без next/font — его же использует браузер рабочей области, чтобы показывать
 * несохранённые цвета в превью.
 */
const RADIUS = { none: "0px", sm: "0.25rem", md: "0.5rem", lg: "1rem", full: "1.5rem" } as const;
const BUTTON_RADIUS = {
  none: "0px",
  sm: "0.25rem",
  md: "0.5rem",
  lg: "0.75rem",
  full: "9999px",
} as const;
const SECTION_Y = { compact: "3rem", normal: "5rem", airy: "7rem" } as const;
const SHADOW = {
  none: "none",
  soft: "0 1px 2px rgb(0 0 0 / 0.04), 0 4px 16px rgb(0 0 0 / 0.06)",
  strong: "0 2px 4px rgb(0 0 0 / 0.08), 0 16px 40px rgb(0 0 0 / 0.14)",
} as const;
const HEADING = {
  minimal: { weight: "600", tracking: "-0.02em" },
  bold: { weight: "800", tracking: "-0.03em" },
  elegant: { weight: "500", tracking: "-0.01em" },
  playful: { weight: "700", tracking: "-0.01em" },
  corporate: { weight: "600", tracking: "-0.015em" },
} as const;

export function themeBaseVars(theme: DesignTokens): Record<string, string> {
  const c = theme.colors;
  const heading = HEADING[theme.style];
  return {
    "--site-primary": c.primary,
    "--site-primary-fg": c.primaryForeground,
    "--site-secondary": c.secondary,
    "--site-accent": c.accent,
    "--site-bg": c.background,
    "--site-fg": c.foreground,
    "--site-muted": c.muted,
    "--site-muted-fg": c.mutedForeground,
    "--site-border": c.border,
    "--site-radius": RADIUS[theme.radius],
    "--site-radius-button": BUTTON_RADIUS[theme.radius],
    "--site-section-y": SECTION_Y[theme.spacing],
    "--site-shadow": SHADOW[theme.shadow],
    "--site-heading-weight": heading.weight,
    "--site-heading-tracking": heading.tracking,
  };
}
