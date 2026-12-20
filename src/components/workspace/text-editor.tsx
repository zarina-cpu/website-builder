"use client";

import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Save,
  Trash2,
  Undo2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import {
  sectionOpAction,
  saveTextEditsAction,
} from "@/app/[locale]/dashboard/workspace/[projectId]/actions";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { LOCALE_NAMES } from "@/i18n/routing";
import {
  editableLocales,
  type SectionOp,
  listImageFields,
  listTextFields,
  type ImageField as ImageFieldData,
  type TextEdit,
  type TextPath,
} from "@/lib/site-editor";
import { SECTION_TYPES, type Site, type SiteLocale } from "@/lib/site-schema";
import { cn } from "@/lib/utils";

import { ImageField } from "./image-field";
import type { EditApplied } from "./chat-panel";

/** Раздел «Сайт целиком» — название, SEO-заголовок и пункты меню. */
export const SITE_GROUP_ID = "__site";

type Group = {
  id: string;
  /** Тип секции или null для «Сайт целиком». */
  type: string | null;
  images: ImageFieldData[];
  /** Управление секцией; у «Сайта целиком» и у первого экрана / подвала его нет. */
  manage: { hidden: boolean; canUp: boolean; canDown: boolean } | null;
  fields: { path: TextPath; text: Partial<Record<SiteLocale, string>> }[];
};

/** Поля, где обычно длинный текст — для них многострочное поле. */
const LONG_KEYS = new Set([
  "text",
  "answer",
  "description",
  "quote",
  "subtitle",
  "address",
  "hours",
]);

const FIELD_KEYS = [
  "eyebrow",
  "title",
  "subtitle",
  "label",
  "text",
  "name",
  "price",
  "period",
  "features",
  "quote",
  "author",
  "role",
  "description",
  "tags",
  "question",
  "answer",
  "tagline",
  "copyright",
  "address",
  "hours",
  "alt",
] as const;
const isFieldKey = (key: string): key is (typeof FIELD_KEYS)[number] =>
  (FIELD_KEYS as readonly string[]).includes(key);

const keyOf = (path: TextPath, locale: SiteLocale) => `${path.join(".")}|${locale}`;

function buildGroups(site: Site): Group[] {
  const general: Group = {
    id: SITE_GROUP_ID,
    type: null,
    images: [],
    manage: null,
    fields: [
      ...listTextFields(site.brand, ["brand"]),
      ...listTextFields(site.meta, ["meta"]),
      ...listTextFields(site.nav, ["nav"]),
    ],
  };
  const fixed = (type: string | undefined) => type === "hero" || type === "footer";
  const sections = site.pages.flatMap((page, p) =>
    page.sections.map((section, i) => ({
      manage: fixed(section.type)
        ? null
        : {
            hidden: section.hidden === true,
            canUp: !fixed(page.sections[i - 1]?.type) && i > 0,
            canDown: i < page.sections.length - 1 && !fixed(page.sections[i + 1]?.type),
          },
      id: section.id,
      type: section.type,
      images: listImageFields(section.props, ["pages", p, "sections", i, "props"]),
      fields: listTextFields(section.props, ["pages", p, "sections", i, "props"]),
    })),
  );
  return [general, ...sections].filter((g) => g.fields.length > 0 || g.images.length > 0);
}

/**
 * Ручной редактор текстов (шаг 9.3): секции сайта списком, у выбранной — поля на выбранном
 * языке. Выбор синхронизирован с превью (клик по секции). «Сохранить» отправляет только
 * изменённые поля, сервер проверяет сайт целиком и сохраняет новую версию `manual`.
 */
export function TextEditor({
  projectId,
  versionId,
  site,
  selectedId,
  onSelect,
  onSaved,
  className,
}: {
  projectId: string;
  versionId: string;
  site: Site;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onSaved: (edit: EditApplied) => void;
  className?: string;
}) {
  const t = useTranslations("Workspace.editor");
  const locales = useMemo(() => editableLocales(site), [site]);
  const groups = useMemo(() => buildGroups(site), [site]);
  const [lang, setLang] = useState<SiteLocale>(
    locales.includes(site.defaultLocale) ? site.defaultLocale : locales[0]!,
  );
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [invalidKey, setInvalidKey] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const originals = useMemo(() => {
    const map = new Map<string, string>();
    for (const group of groups) {
      for (const f of group.fields) {
        for (const l of locales) map.set(keyOf(f.path, l), f.text[l] ?? "");
      }
    }
    return map;
  }, [groups, locales]);
  const dirty = Object.entries(drafts).filter(([k, v]) => v !== (originals.get(k) ?? ""));

  const structureOff = dirty.length > 0 || pending;
  const present = new Set(site.pages.flatMap((p) => p.sections.map((x) => x.type)));
  // Первый экран и подвал — по одному на сайт.
  const addable = SECTION_TYPES.filter((type) =>
    type === "hero" || type === "footer" ? !present.has(type) : true,
  );
  // Новая секция встаёт после выбранной (если выбрана секция, а не «Сайт целиком»).
  const addAfter = groups.some((g) => g.id === selectedId && g.type)
    ? (selectedId ?? undefined)
    : undefined;
  const openRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    openRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedId]);

  function fieldLabel(path: TextPath) {
    const key = [...path].reverse().find((p): p is string => typeof p === "string") ?? "";
    const numbers = path.filter((p): p is number => typeof p === "number");
    // Номера пунктов внутри секции (pages.0.sections.N — не считаем).
    const items = path[0] === "pages" ? numbers.slice(2) : numbers;
    const name = isFieldKey(key) ? t(`fields.${key}`) : key;
    return items.length ? `${name} · ${items.map((n) => n + 1).join(".")}` : name;
  }

  /** Структура сайта (шаг 9.6): каждая операция — новая версия; при несохранённых текстах недоступна. */
  function runOp(op: SectionOp) {
    startTransition(async () => {
      const result = await sectionOpAction({ projectId, baseVersionId: versionId, op });
      if (!result.ok) {
        toast.error(t(`sectionErrors.${result.error}`));
        return;
      }
      if (op.op === "add") onSelect(result.data.sectionId);
      else if (op.op === "remove") onSelect(null);
      onSaved({
        versionId: result.data.versionId,
        changedSectionIds: result.data.changedSectionIds,
      });
    });
  }

  function save() {
    const edits: TextEdit[] = dirty.map(([k, value]) => {
      const sep = k.lastIndexOf("|");
      return {
        path: k
          .slice(0, sep)
          .split(".")
          .map((p) => (/^\d+$/.test(p) ? Number(p) : p)),
        locale: k.slice(sep + 1) as SiteLocale,
        value,
      };
    });
    setInvalidKey(null);
    startTransition(async () => {
      const result = await saveTextEditsAction({ projectId, baseVersionId: versionId, edits });
      if (!result.ok) {
        if (result.error === "invalid" && result.path) {
          // Путь ошибки → поле, чтобы подсветить его и назвать в сообщении.
          const bad = dirty.find(
            ([k]) => k.replace("|", ".") === result.path || k.startsWith(`${result.path}|`),
          );
          if (bad) {
            setInvalidKey(bad[0]);
            const path = bad[0].slice(0, bad[0].lastIndexOf("|")).split(".");
            toast.error(
              t("errors.invalidField", {
                field: fieldLabel(path.map((p) => (/^\d+$/.test(p) ? Number(p) : p))),
              }),
            );
            return;
          }
        }
        toast.error(t(`errors.${result.error}`));
        return;
      }
      setDrafts({});
      toast.success(t("saved"));
      onSaved({
        versionId: result.data.versionId,
        changedSectionIds: result.data.changedSectionIds,
      });
    });
  }

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div className="space-y-2 border-b px-3 py-2">
        {locales.length > 1 && (
          <Tabs value={lang} onValueChange={(v) => setLang(v as SiteLocale)}>
            <TabsList className="w-full" aria-label={t("language")}>
              {locales.map((l) => (
                <TabsTrigger key={l} value={l} lang={l} title={LOCALE_NAMES[l]} className="flex-1">
                  {LOCALE_NAMES[l]}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        )}
        {site.locales.includes("uz-Cyrl") && site.locales.includes("uz") && (
          <p className="text-muted-foreground text-xs">{t("uzCyrlNote")}</p>
        )}
      </div>

      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
        <p className="text-muted-foreground px-1 pb-1 text-xs">{t("hint")}</p>
        {groups.map((group) => {
          const open = group.id === selectedId;
          return (
            <div
              key={group.id}
              ref={open ? openRef : undefined}
              className={cn("rounded-lg border", open && "border-primary/60")}
            >
              <div className="flex items-center gap-0.5 pr-1">
                <button
                  type="button"
                  className={cn(
                    "hover:bg-muted/60 flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium",
                    group.manage?.hidden && "text-muted-foreground",
                  )}
                  aria-expanded={open}
                  onClick={() => onSelect(open ? null : group.id)}
                >
                  <span className="min-w-0 truncate">
                    {group.type ? t(`sections.${group.type}` as "sections.hero") : t("siteGroup")}
                    {group.manage?.hidden && (
                      <span className="text-muted-foreground ml-2 text-xs font-normal">
                        {t("section.hiddenBadge")}
                      </span>
                    )}
                  </span>
                  <ChevronDown
                    className={cn("size-4 shrink-0 transition-transform", open && "rotate-180")}
                  />
                </button>
                {group.manage && (
                  <>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      disabled={structureOff}
                      aria-label={group.manage.hidden ? t("section.show") : t("section.hide")}
                      title={group.manage.hidden ? t("section.show") : t("section.hide")}
                      onClick={() =>
                        runOp({ op: "toggle", sectionId: group.id, hidden: !group.manage!.hidden })
                      }
                    >
                      {group.manage.hidden ? <EyeOff /> : <Eye />}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      disabled={structureOff || !group.manage.canUp}
                      aria-label={t("section.up")}
                      title={t("section.up")}
                      onClick={() => runOp({ op: "move", sectionId: group.id, direction: "up" })}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      disabled={structureOff || !group.manage.canDown}
                      aria-label={t("section.down")}
                      title={t("section.down")}
                      onClick={() => runOp({ op: "move", sectionId: group.id, direction: "down" })}
                    >
                      <ArrowDown />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      disabled={structureOff}
                      aria-label={t("section.remove")}
                      title={t("section.remove")}
                      onClick={() => {
                        if (window.confirm(t("section.confirmRemove"))) {
                          runOp({ op: "remove", sectionId: group.id });
                        }
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </>
                )}
              </div>
              {open && (
                <div className="space-y-3 border-t px-3 py-3">
                  {group.fields.map((f) => {
                    const k = keyOf(f.path, lang);
                    const value = drafts[k] ?? f.text[lang] ?? "";
                    const last = f.path[f.path.length - 1];
                    const key = typeof last === "string" ? last : "";
                    const long = LONG_KEYS.has(key) || value.length > 60;
                    const id = `edit-${k}`;
                    const Control = long ? Textarea : Input;
                    return (
                      <div key={k} className="space-y-1">
                        <Label htmlFor={id} className="text-xs">
                          {fieldLabel(f.path)}
                        </Label>
                        <Control
                          id={id}
                          lang={lang}
                          value={value}
                          aria-invalid={invalidKey === k || undefined}
                          onChange={(e) => {
                            setInvalidKey(null);
                            setDrafts((d) => ({ ...d, [k]: e.target.value }));
                          }}
                        />
                      </div>
                    );
                  })}
                  {group.images.length > 0 && (
                    <div className="space-y-3 border-t pt-3">
                      {dirty.length > 0 && (
                        <p className="text-muted-foreground text-xs">{t("imagesNeedSave")}</p>
                      )}
                      {group.images.map((img, n) => (
                        <ImageField
                          key={img.path.join(".")}
                          projectId={projectId}
                          versionId={versionId}
                          path={img.path}
                          url={img.url}
                          label={
                            group.images.length > 1
                              ? t("imageNumbered", { number: n + 1 })
                              : t("image")
                          }
                          description={img.alt[lang] ?? img.alt[site.defaultLocale] ?? ""}
                          disabled={dirty.length > 0}
                          onReplaced={onSaved}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="mt-2 w-full" disabled={structureOff}>
              <Plus />
              {t("section.add")}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="max-h-72 overflow-y-auto">
            {addable.map((type) => (
              <DropdownMenuItem
                key={type}
                onSelect={() =>
                  runOp({
                    op: "add",
                    type,
                    afterSectionId: addAfter,
                  })
                }
              >
                {t(`sections.${type}` as "sections.hero")}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        {dirty.length > 0 && (
          <p className="text-muted-foreground px-1 text-xs">{t("structureNeedSave")}</p>
        )}
      </div>

      <div className="bg-background flex items-center justify-between gap-2 border-t px-3 py-2">
        <span className="text-muted-foreground text-xs">
          {dirty.length > 0 ? t("unsaved", { count: dirty.length }) : t("noChanges")}
        </span>
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="sm"
            disabled={dirty.length === 0 || pending}
            onClick={() => {
              setDrafts({});
              setInvalidKey(null);
            }}
          >
            <Undo2 />
            {t("discard")}
          </Button>
          <Button size="sm" disabled={dirty.length === 0 || pending} onClick={save}>
            {pending ? <Loader2 className="animate-spin" /> : <Save />}
            {t("save")}
          </Button>
        </div>
      </div>
    </div>
  );
}
