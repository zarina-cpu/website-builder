"use client";

import { useEffect } from "react";

/** Сколько длится подсветка изменённых секций. */
const HIGHLIGHT_MS = 2500;

/** Сообщение от рабочей области во фрейм превью. */
export type HighlightMessage = { type: "highlight-sections"; ids: string[] };
/** Фрейм превью готов принимать сообщения (ответ — HighlightMessage, если нужно). */
export const PREVIEW_READY = "preview-ready";

/** Режим редактора: клик по секции выбирает её, ссылки и кнопки сайта не срабатывают. */
export type EditModeMessage = { type: "edit-mode"; enabled: boolean; selectedId: string | null };
/** Ответ фрейма: пользователь нажал на секцию в превью. */
export type SectionPickedMessage = { type: "section-picked"; id: string };

/** Несохранённый дизайн: CSS-переменные сайта (null — вернуть сохранённые) и шрифты по именам. */
export type ThemePreviewMessage = {
  type: "theme-preview";
  vars: Record<string, string> | null;
  fonts: { heading: string; body: string } | null;
};

export function isThemePreviewMessage(data: unknown): data is ThemePreviewMessage {
  const d = data as ThemePreviewMessage | null;
  return d?.type === "theme-preview" && (d.vars === null || typeof d.vars === "object");
}

export function isEditModeMessage(data: unknown): data is EditModeMessage {
  const d = data as EditModeMessage | null;
  return d?.type === "edit-mode" && typeof d.enabled === "boolean";
}

export function isSectionPickedMessage(data: unknown): data is SectionPickedMessage {
  const d = data as SectionPickedMessage | null;
  return d?.type === "section-picked" && typeof d.id === "string";
}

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
export function SectionHighlight({
  fontFamilies = {},
}: {
  /** Имя шрифта → значение font-family (next/font), чтобы показать выбранный шрифт до сохранения. */
  fontFamilies?: Record<string, string>;
}) {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let selected: HTMLElement | null = null;
    // Исходные значения переменных, которые подменил черновик дизайна.
    const saved = new Map<string, string>();
    const restoreTheme = (root: HTMLElement) => {
      for (const [name, value] of saved) root.style.setProperty(name, value);
      saved.clear();
    };
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (isThemePreviewMessage(event.data)) {
        const root = document.querySelector<HTMLElement>("[data-site-root]");
        if (!root) return;
        restoreTheme(root);
        const { vars, fonts } = event.data;
        if (!vars) return;
        const next: Record<string, string> = { ...vars };
        if (fonts) {
          const heading = fontFamilies[fonts.heading];
          const body = fontFamilies[fonts.body];
          if (heading) next["--site-font-heading"] = heading;
          if (body) next["--site-font-body"] = body;
        }
        for (const [name, value] of Object.entries(next)) {
          if (!name.startsWith("--site-") || typeof value !== "string") continue;
          if (!saved.has(name)) saved.set(name, root.style.getPropertyValue(name));
          root.style.setProperty(name, value);
        }
        return;
      }
      if (isEditModeMessage(event.data)) {
        const { enabled, selectedId } = event.data;
        document.documentElement.toggleAttribute("data-edit-mode", enabled);
        const next =
          enabled && selectedId
            ? document.querySelector<HTMLElement>(`[data-section-id="${CSS.escape(selectedId)}"]`)
            : null;
        selected?.removeAttribute("data-selected");
        next?.setAttribute("data-selected", "");
        if (next && next !== selected)
          next.scrollIntoView({ behavior: "smooth", block: "nearest" });
        selected = next;
        return;
      }
      if (!isHighlightMessage(event.data)) return;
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
    // В режиме редактора клик выбирает секцию вместо перехода по ссылке.
    const onClick = (event: MouseEvent) => {
      if (!document.documentElement.hasAttribute("data-edit-mode")) return;
      event.preventDefault();
      event.stopPropagation();
      const id = (event.target as Element | null)
        ?.closest<HTMLElement>("[data-section-id]")
        ?.getAttribute("data-section-id");
      if (id && window.parent !== window) {
        window.parent.postMessage(
          { type: "section-picked", id } satisfies SectionPickedMessage,
          window.location.origin,
        );
      }
    };
    window.addEventListener("message", onMessage);
    document.addEventListener("click", onClick, true);
    if (window.parent !== window) {
      window.parent.postMessage({ type: PREVIEW_READY }, window.location.origin);
    }
    return () => {
      window.removeEventListener("message", onMessage);
      document.removeEventListener("click", onClick, true);
      clearTimeout(timer);
    };
  }, [fontFamilies]);

  return null;
}
