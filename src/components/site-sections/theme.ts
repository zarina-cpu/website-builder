import type { CSSProperties } from "react";

import type { DesignTokens } from "@/lib/site-schema";

import { SITE_FONTS } from "./fonts";
import { themeBaseVars } from "./theme-vars";

/**
 * Дизайн-токены → CSS-переменные --site-*. Компоненты секций используют только их
 * (bg-(--site-bg), text-(--site-primary) …), поэтому любой сайт получает свой вид,
 * а стили дашборда на него не влияют.
 */
export function themeVars(theme: DesignTokens): CSSProperties {
  return {
    ...themeBaseVars(theme),
    "--site-font-heading": SITE_FONTS[theme.fonts.heading].style.fontFamily,
    "--site-font-body": SITE_FONTS[theme.fonts.body].style.fontFamily,
  } as CSSProperties;
}

/** Классы next/font, которые подключают выбранные шрифты. */
export function themeFontClasses(theme: DesignTokens) {
  return `${SITE_FONTS[theme.fonts.heading].variable} ${SITE_FONTS[theme.fonts.body].variable}`;
}
