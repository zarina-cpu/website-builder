"use client";

import { ExternalLink, Monitor, RotateCw, Smartphone } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { LOCALE_NAMES } from "@/i18n/routing";
import type { SiteLocale } from "@/lib/site-schema";
import { cn } from "@/lib/utils";

type Device = "desktop" | "phone";

/** Ширина экрана, которую «видит» сайт: на ней срабатывают его адаптивные стили. */
const DEVICE_WIDTH: Record<Device, number> = { desktop: 1280, phone: 390 };
const PHONE_HEIGHT = 780;
const PHONE_BORDER = 8;

/**
 * Живое превью сайта во фрейме (/[locale]/preview/[projectId]): переключатель
 * Компьютер / Телефон и язык сайта. Фрейм рендерится в «настоящей» ширине устройства
 * и уменьшается под размер панели, поэтому видна именно десктопная или мобильная вёрстка.
 */
export function SitePreview({
  projectId,
  locales,
  defaultLocale,
}: {
  projectId: string;
  locales: SiteLocale[];
  defaultLocale: SiteLocale;
}) {
  const t = useTranslations("Workspace.preview");
  const appLocale = useLocale();
  const [device, setDevice] = useState<Device>("desktop");
  const [lang, setLang] = useState<SiteLocale>(defaultLocale);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);

  const src = `/${appLocale}/preview/${projectId}?lang=${encodeURIComponent(lang)}`;
  const loading = loadedSrc !== `${src}#${reloadKey}`;

  const { ref, width: boxWidth, height: boxHeight } = useElementSize<HTMLDivElement>();
  const phone = device === "phone";
  const deviceWidth = DEVICE_WIDTH[device];
  // Рамка телефона (2 × 8px) и поля вокруг него не масштабируются.
  const chrome = phone ? PHONE_BORDER * 2 : 0;
  const margin = phone ? 32 : 0;
  const scale = boxWidth > 0 ? Math.min(1, (boxWidth - margin - chrome) / deviceWidth) : 1;
  const frameHeight = phone ? PHONE_HEIGHT : Math.max(boxHeight, 320) / scale;

  return (
    <div className="bg-muted/40 flex h-[calc(100svh-16rem)] min-h-[560px] flex-col overflow-hidden rounded-xl border">
      <div className="bg-background flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
        <Tabs value={device} onValueChange={(v) => setDevice(v as Device)}>
          <TabsList>
            <TabsTrigger value="desktop" className="gap-1.5" aria-label={t("desktop")}>
              <Monitor />
              <span className="hidden sm:inline">{t("desktop")}</span>
            </TabsTrigger>
            <TabsTrigger value="phone" className="gap-1.5" aria-label={t("phone")}>
              <Smartphone />
              <span className="hidden sm:inline">{t("phone")}</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex items-center gap-1">
          {locales.length > 1 && (
            <Tabs value={lang} onValueChange={(v) => setLang(v as SiteLocale)}>
              <TabsList aria-label={t("language")}>
                {locales.map((l) => (
                  <TabsTrigger key={l} value={l} lang={l} title={LOCALE_NAMES[l]}>
                    {SHORT_NAMES[l]}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          )}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("reload")}
                onClick={() => setReloadKey((k) => k + 1)}
              >
                <RotateCw />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t("reload")}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" asChild>
                <a href={src} target="_blank" rel="noopener" aria-label={t("openInNewTab")}>
                  <ExternalLink />
                </a>
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t("openInNewTab")}</TooltipContent>
          </Tooltip>
        </div>
      </div>

      <div
        ref={ref}
        className={cn("relative min-h-0 flex-1", phone ? "overflow-auto py-6" : "overflow-hidden")}
      >
        <div
          className={cn(
            "bg-background relative mx-auto overflow-hidden",
            phone && "border-foreground/85 rounded-[2rem] border-8 shadow-xl",
          )}
          // Размеры считаются из ширины панели — только inline.
          style={{ width: deviceWidth * scale + chrome, height: frameHeight * scale + chrome }}
        >
          <iframe
            key={`${src}#${reloadKey}`}
            src={src}
            title={t("frameTitle")}
            onLoad={() => setLoadedSrc(`${src}#${reloadKey}`)}
            className="origin-top-left border-0"
            style={{ width: deviceWidth, height: frameHeight, transform: `scale(${scale})` }}
          />
          {loading && (
            <div className="bg-background absolute inset-0 space-y-4 p-6" aria-busy>
              <span className="sr-only">{t("loading")}</span>
              <Skeleton className="h-8 w-1/3" />
              <Skeleton className="h-40 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const SHORT_NAMES: Record<SiteLocale, string> = {
  ru: "RU",
  en: "EN",
  uz: "UZ",
  "uz-Cyrl": "ЎЗ",
};

/** Размер элемента (ResizeObserver) — чтобы уменьшать фрейм под размер панели. */
function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, ...size };
}
