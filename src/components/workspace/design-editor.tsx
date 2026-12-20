"use client";

import { Loader2, Save, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { saveThemeAction } from "@/app/[locale]/dashboard/workspace/[projectId]/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  contrastIssues,
  FONT_NAMES,
  FONTS_WITHOUT_UZ_CYRL,
  type DesignTokens,
  type Site,
} from "@/lib/site-schema";
import { cn } from "@/lib/utils";

import type { EditApplied } from "./chat-panel";

type ColorKey = keyof DesignTokens["colors"];

const COLOR_GROUPS: { id: "brand" | "page"; keys: ColorKey[] }[] = [
  { id: "brand", keys: ["primary", "primaryForeground", "secondary", "accent"] },
  { id: "page", keys: ["background", "foreground", "muted", "mutedForeground", "border"] },
];

const OPTIONS = {
  radius: ["none", "sm", "md", "lg", "full"],
  spacing: ["compact", "normal", "airy"],
  shadow: ["none", "soft", "strong"],
  style: ["minimal", "bold", "elegant", "playful", "corporate"],
} as const;

const HEX = /^#[0-9a-f]{6}$/i;

const SELECT_CLASS =
  "border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 h-8 w-full rounded-lg border px-2 text-sm outline-none focus-visible:ring-3";

/**
 * Редактор дизайна (шаг 9.4): цвета с проверкой контраста, шрифты, скругления, отступы, тени.
 * Черновик сразу показывается в превью (onDraft), на сервер уходит только по «Сохранить».
 */
export function DesignEditor({
  projectId,
  versionId,
  site,
  onDraft,
  onSaved,
  className,
}: {
  projectId: string;
  versionId: string;
  site: Site;
  onDraft: (theme: DesignTokens | null) => void;
  onSaved: (edit: EditApplied) => void;
  className?: string;
}) {
  const t = useTranslations("Workspace.design");
  const saved = site.theme;
  const [theme, setTheme] = useState<DesignTokens>(saved);
  // Пока в поле hex набран неполный цвет, держим текст отдельно.
  const [hexDrafts, setHexDrafts] = useState<Partial<Record<ColorKey, string>>>({});
  const [pending, startTransition] = useTransition();
  const needsUzCyrl = site.locales.includes("uz-Cyrl");

  const dirty = JSON.stringify(theme) !== JSON.stringify(saved);
  const issues = useMemo(() => contrastIssues(theme.colors), [theme.colors]);
  const blocked = issues.length > 0;

  function update(next: DesignTokens) {
    setTheme(next);
    onDraft(JSON.stringify(next) === JSON.stringify(saved) ? null : next);
  }

  function setColor(key: ColorKey, value: string) {
    setHexDrafts((d) => ({ ...d, [key]: value }));
    if (HEX.test(value))
      update({ ...theme, colors: { ...theme.colors, [key]: value.toLowerCase() } });
  }

  function discard() {
    setTheme(saved);
    setHexDrafts({});
    onDraft(null);
  }

  function save() {
    startTransition(async () => {
      const result = await saveThemeAction({ projectId, baseVersionId: versionId, theme });
      if (!result.ok) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      toast.success(t("saved"));
      onDraft(null);
      onSaved({ versionId: result.data.versionId, changedSectionIds: [] });
    });
  }

  const fontSelect = (which: "heading" | "body") => (
    <div className="space-y-1">
      <Label htmlFor={`font-${which}`} className="text-xs">
        {t(`fonts.${which}`)}
      </Label>
      <select
        id={`font-${which}`}
        className={SELECT_CLASS}
        value={theme.fonts[which]}
        onChange={(e) =>
          update({
            ...theme,
            fonts: {
              ...theme.fonts,
              [which]: e.target.value as DesignTokens["fonts"][typeof which],
            },
          })
        }
      >
        {FONT_NAMES.map((name) => (
          <option
            key={name}
            value={name}
            disabled={needsUzCyrl && FONTS_WITHOUT_UZ_CYRL.includes(name)}
          >
            {name}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-3">
        {COLOR_GROUPS.map((group) => (
          <section key={group.id} className="space-y-2">
            <h3 className="text-sm font-medium">{t(`groups.${group.id}`)}</h3>
            {group.keys.map((key) => {
              const hex = hexDrafts[key] ?? theme.colors[key];
              return (
                <div key={key} className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label={t(`colors.${key}`)}
                    value={theme.colors[key]}
                    onChange={(e) => setColor(key, e.target.value)}
                    className="border-input size-8 shrink-0 cursor-pointer rounded-md border bg-transparent p-0.5"
                  />
                  <Label htmlFor={`color-${key}`} className="min-w-0 flex-1 text-xs">
                    {t(`colors.${key}`)}
                  </Label>
                  <Input
                    id={`color-${key}`}
                    value={hex}
                    maxLength={7}
                    spellCheck={false}
                    aria-invalid={!HEX.test(hex) || undefined}
                    onChange={(e) => setColor(key, e.target.value)}
                    onBlur={() => setHexDrafts((d) => ({ ...d, [key]: undefined }))}
                    className="h-8 w-24 font-mono text-xs"
                  />
                </div>
              );
            })}
          </section>
        ))}

        {blocked && (
          <div
            role="alert"
            className="border-destructive/40 bg-destructive/5 rounded-lg border p-3 text-xs"
          >
            <p className="font-medium">{t("contrast.title")}</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {issues.map((i) => (
                <li key={`${i.text}-${i.on}`}>
                  {t("contrast.pair", {
                    text: t(`colors.${i.text}`),
                    on: t(`colors.${i.on}`),
                    ratio: i.ratio,
                    min: i.min,
                  })}
                </li>
              ))}
            </ul>
          </div>
        )}

        <section className="space-y-2">
          <h3 className="text-sm font-medium">{t("groups.fonts")}</h3>
          {fontSelect("heading")}
          {fontSelect("body")}
          {needsUzCyrl && <p className="text-muted-foreground text-xs">{t("fontsNote")}</p>}
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-medium">{t("groups.shape")}</h3>
          {(Object.keys(OPTIONS) as (keyof typeof OPTIONS)[]).map((field) => (
            <div key={field} className="space-y-1">
              <Label htmlFor={`opt-${field}`} className="text-xs">
                {t(`options.${field}.label`)}
              </Label>
              <select
                id={`opt-${field}`}
                className={SELECT_CLASS}
                value={theme[field]}
                onChange={(e) => update({ ...theme, [field]: e.target.value } as DesignTokens)}
              >
                {OPTIONS[field].map((value) => (
                  <option key={value} value={value}>
                    {t(`options.${field}.${value}` as "options.radius.none")}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </section>
      </div>

      <div className="bg-background flex items-center justify-between gap-2 border-t px-3 py-2">
        <span className="text-muted-foreground text-xs">
          {dirty ? t("unsaved") : t("noChanges")}
        </span>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" disabled={!dirty || pending} onClick={discard}>
            <Undo2 />
            {t("discard")}
          </Button>
          <Button size="sm" disabled={!dirty || blocked || pending} onClick={save}>
            {pending ? <Loader2 className="animate-spin" /> : <Save />}
            {t("save")}
          </Button>
        </div>
      </div>
    </div>
  );
}
