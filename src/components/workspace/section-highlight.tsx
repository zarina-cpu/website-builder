"use client";

import { useEffect } from "react";

/** Сколько длится подсветка изменённых секций. */
const HIGHLIGHT_MS = 2500;

/** Сообщение от рабочей области во фрейм превью. */
export type HighlightMessage = { type: "highlight-sections"; ids: string[] };
/** Фрейм превью готов принимать сообщения (ответ — HighlightMessage, если нужно). */
export const PREVIEW_READY = "preview-ready";

export function isHighlightMessage(data: unknown): data is HighlightMessage {
  const d = data as HighlightMessage | null;
  return d?.type === "highlight-sections" && Array.isArray(d.ids);
}

/**
 * Подсветка секций, изменённых правкой из чата (страница превью во фрейме).
 * Страница сообщает рабочей области, что готова (PREVIEW_READY), и та один раз на версию
 * присылает id секций (postMessage) — переключение языка или устройства подсветку не повторяет.
 * Принимаем только сообщения со своего же сайта.
 */
export function SectionHighlight() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || !isHighlightMessage(event.data)) return;
      const elements = event.data.ids
        .slice(0, 20)
        .map((id) => document.querySelector<HTMLElement>(`[data-section-id="${CSS.escape(id)}"]`))
        .filter((el): el is HTMLElement => el !== null);
      if (!elements.length) return;

      elements[0]!.scrollIntoView({ behavior: "smooth", block: "start" });
      for (const el of elements) el.setAttribute("data-highlighted", "");
      clearTimeout(timer);
      timer = setTimeout(() => {
        for (const el of elements) el.removeAttribute("data-highlighted");
      }, HIGHLIGHT_MS);
    };
    window.addEventListener("message", onMessage);
    if (window.parent !== window) {
      window.parent.postMessage({ type: PREVIEW_READY }, window.location.origin);
    }
    return () => {
      window.removeEventListener("message", onMessage);
      clearTimeout(timer);
    };
  }, []);

  return null;
}
