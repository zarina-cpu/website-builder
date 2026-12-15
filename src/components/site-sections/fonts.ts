import {
  Inter,
  Lora,
  Manrope,
  Merriweather,
  Montserrat,
  Nunito,
  Open_Sans,
  PT_Serif,
  Playfair_Display,
  Raleway,
  Roboto,
  Rubik,
  Unbounded,
} from "next/font/google";

import type { FontName } from "@/lib/site-schema";

/**
 * Шрифты сайтов (белый список FONT_NAMES). next/font требует литералы в каждом вызове,
 * поэтому параметры повторяются. preload: false — файлы скачиваются только для шрифтов,
 * которые реально использует открытый сайт.
 * cyrillic-ext — узбекские буквы қ, ғ, ҳ (у Playfair Display его нет).
 */
const inter = Inter({
  subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext"],
  display: "swap",
  preload: false,
  variable: "--site-font-inter",
});
const manrope = Manrope({
  subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext"],
  display: "swap",
  preload: false,
  variable: "--site-font-manrope",
});
const montserrat = Montserrat({
  subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext"],
  display: "swap",
  preload: false,
  variable: "--site-font-montserrat",
});
const roboto = Roboto({
  subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext"],
  display: "swap",
  preload: false,
  variable: "--site-font-roboto",
});
const openSans = Open_Sans({
  subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext"],
  display: "swap",
  preload: false,
  variable: "--site-font-open-sans",
});
const rubik = Rubik({
  subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext"],
  display: "swap",
  preload: false,
  variable: "--site-font-rubik",
});
const nunito = Nunito({
  subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext"],
  display: "swap",
  preload: false,
  variable: "--site-font-nunito",
});
const raleway = Raleway({
  subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext"],
  display: "swap",
  preload: false,
  variable: "--site-font-raleway",
});
const unbounded = Unbounded({
  subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext"],
  display: "swap",
  preload: false,
  variable: "--site-font-unbounded",
});
const playfair = Playfair_Display({
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
  preload: false,
  variable: "--site-font-playfair",
});
const lora = Lora({
  subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext"],
  display: "swap",
  preload: false,
  variable: "--site-font-lora",
});
const merriweather = Merriweather({
  subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext"],
  display: "swap",
  preload: false,
  variable: "--site-font-merriweather",
});
const ptSerif = PT_Serif({
  subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext"],
  weight: ["400", "700"],
  display: "swap",
  preload: false,
  variable: "--site-font-pt-serif",
});

type LoadedFont = { variable: string; style: { fontFamily: string } };

export const SITE_FONTS: Record<FontName, LoadedFont> = {
  Inter: inter,
  Manrope: manrope,
  Montserrat: montserrat,
  Roboto: roboto,
  "Open Sans": openSans,
  Rubik: rubik,
  Nunito: nunito,
  Raleway: raleway,
  Unbounded: unbounded,
  "Playfair Display": playfair,
  Lora: lora,
  Merriweather: merriweather,
  "PT Serif": ptSerif,
};
