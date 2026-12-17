"use client";

import { useSyncExternalStore } from "react";

import "./globals.css";

/**
 * Последний рубеж: ошибка в корневом layout. Здесь нет next-intl и темы приложения,
 * поэтому тексты — встроенные, язык — из адреса (/ru/…, /en/…), иначе из браузера.
 */
const TEXTS = {
  ru: {
    title: "Что-то пошло не так",
    text: "Обновите страницу. Если не поможет — попробуйте позже.",
    retry: "Обновить",
  },
  en: {
    title: "Something went wrong",
    text: "Reload the page. If that doesn’t help, try again later.",
    retry: "Reload",
  },
  uz: {
    title: "Nimadir xato ketdi",
    text: "Sahifani yangilang. Yordam bermasa — keyinroq urinib koʻring.",
    retry: "Yangilash",
  },
  "uz-Cyrl": {
    title: "Нимадир хато кетди",
    text: "Саҳифани янгиланг. Ёрдам бермаса — кейинроқ уриниб кўринг.",
    retry: "Янгилаш",
  },
} as const;

function pickLanguage(): keyof typeof TEXTS {
  const segment = window.location.pathname.split("/")[1] ?? "";
  if (segment in TEXTS) return segment as keyof typeof TEXTS;
  const browser = navigator.language.slice(0, 2);
  return browser === "en" || browser === "uz" ? browser : "ru";
}

const noop = () => () => {};

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  // На сервере — русский, в браузере сразу язык из адреса (без ошибки гидрации).
  const lang = useSyncExternalStore(noop, pickLanguage, () => "ru" as const);
  const t = TEXTS[lang];
  return (
    <html lang={lang}>
      <body className="flex min-h-svh flex-col items-center justify-center gap-4 p-8 text-center font-sans">
        <title>{t.title}</title>
        <h1 className="text-2xl font-semibold">{t.title}</h1>
        <p className="max-w-md opacity-70">{t.text}</p>
        <button
          type="button"
          onClick={() => retry()}
          className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white"
        >
          {t.retry}
        </button>
      </body>
    </html>
  );
}
