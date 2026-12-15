/**
 * Контраст цветов по WCAG 2.x. Используют агент Designer (перед сохранением темы)
 * и Reviewer.
 */

function channel(c: number) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

/** Относительная яркость цвета #rrggbb. */
export function luminance(hex: string) {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** Контраст двух цветов: от 1 (одинаковые) до 21 (чёрный на белом). */
export function contrastRatio(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

type Colors = {
  primary: string;
  primaryForeground: string;
  secondary: string;
  background: string;
  foreground: string;
  muted: string;
  mutedForeground: string;
};

/**
 * Пары цветов, которые реально стоят рядом в секциях (src/components/site-sections),
 * и минимальный контраст: 4.5 — обычный текст (WCAG AA), 3 — крупный текст и иконки.
 */
export const CONTRAST_PAIRS: { text: keyof Colors; on: keyof Colors; min: number }[] = [
  { text: "foreground", on: "background", min: 4.5 },
  { text: "mutedForeground", on: "background", min: 4.5 },
  { text: "foreground", on: "muted", min: 4.5 },
  { text: "mutedForeground", on: "muted", min: 4.5 },
  { text: "primaryForeground", on: "primary", min: 4.5 },
  { text: "primary", on: "background", min: 3 },
  { text: "primary", on: "secondary", min: 3 },
];

/** Пары с недостаточным контрастом (пустой массив — всё в порядке). */
export function contrastIssues(colors: Colors) {
  return CONTRAST_PAIRS.flatMap(({ text, on, min }) => {
    const ratio = contrastRatio(colors[text], colors[on]);
    return ratio < min ? [{ text, on, ratio: Math.round(ratio * 100) / 100, min }] : [];
  });
}
