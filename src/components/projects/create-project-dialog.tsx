"use client";

import { Loader2, Plus, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";

import { createProjectAction } from "@/app/[locale]/dashboard/projects/actions";
import { SITE_TYPE_ICONS } from "@/components/projects/site-type-meta";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { Link, useRouter } from "@/i18n/navigation";
import { LOCALE_NAMES, routing, type AppLocale } from "@/i18n/routing";
import {
  createProjectSchema,
  PROJECT_BRIEF_MAX,
  PROJECT_NAME_MAX,
  SITE_TYPES,
  type SiteType,
} from "@/lib/projects/schema";
import { SITE_GENERATION_COST } from "@/lib/billing/plans";
import { cn } from "@/lib/utils";

type FieldErrors = Partial<Record<"name" | "siteType" | "brief" | "locales", string>>;

/** Кнопка «Новый проект» + диалог с формой. */
/**
 * Новый проект. `credits` — остаток генераций: при 0 проект создаётся без генерации
 * (её всё равно не дал бы сервер — 402), и диалог предлагает пополнить баланс.
 */
export function CreateProjectDialog({
  trigger,
  credits,
}: {
  trigger?: ReactNode;
  credits?: number;
}) {
  const t = useTranslations("Projects");
  const uiLocale = useLocale() as AppLocale;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const [name, setName] = useState("");
  const [siteType, setSiteType] = useState<SiteType | "">("");
  const [brief, setBrief] = useState("");
  const [defaultLocale, setDefaultLocale] = useState<AppLocale>(uiLocale);
  const [extraLocales, setExtraLocales] = useState<AppLocale[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const noCredits = credits !== undefined && credits < SITE_GENERATION_COST;

  function reset() {
    setName("");
    setSiteType("");
    setBrief("");
    setDefaultLocale(uiLocale);
    setExtraLocales([]);
    setErrors({});
  }

  function clearError(field: keyof FieldErrors) {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
  }

  function toggleExtra(locale: AppLocale, checked: boolean) {
    setExtraLocales((prev) => (checked ? [...prev, locale] : prev.filter((l) => l !== locale)));
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const input = {
      name,
      siteType,
      brief,
      defaultLocale,
      locales: [defaultLocale, ...extraLocales.filter((l) => l !== defaultLocale)],
    };

    const parsed = createProjectSchema.safeParse(input);
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof FieldErrors;
        next[field] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});

    startTransition(async () => {
      const result = await createProjectAction(parsed.data);
      if (!result.ok) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      toast.success(t("created"));
      // Сразу в рабочую область — там запустится генерация и будет виден прогресс.
      router.push(
        noCredits
          ? `/dashboard/workspace/${result.data.id}`
          : `/dashboard/workspace/${result.data.id}?generate=1`,
      );
    });
  }

  const errorText = (field: keyof FieldErrors) =>
    errors[field] ? (
      <p role="alert" className="text-destructive text-sm">
        {t(`errors.${errors[field]}` as Parameters<typeof t>[0])}
      </p>
    ) : null;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <Plus />
            {t("new")}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("form.title")}</DialogTitle>
          <DialogDescription>{t("form.description")}</DialogDescription>
        </DialogHeader>

        {noCredits && (
          <div
            role="status"
            className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
          >
            {t("form.noCredits", { cost: SITE_GENERATION_COST })}{" "}
            <Link href="/dashboard/billing" className="font-medium underline">
              {t("form.buyCredits")}
            </Link>
          </div>
        )}

        <form id="create-project" onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="project-name">{t("form.name")}</Label>
            <Input
              id="project-name"
              value={name}
              maxLength={PROJECT_NAME_MAX}
              placeholder={t("form.namePlaceholder")}
              aria-invalid={!!errors.name}
              onChange={(e) => {
                setName(e.target.value);
                clearError("name");
              }}
              autoFocus
            />
            {errorText("name")}
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">{t("form.siteType")}</legend>
            <RadioGroup
              value={siteType}
              onValueChange={(v) => {
                setSiteType(v as SiteType);
                clearError("siteType");
              }}
              className="grid-cols-1 sm:grid-cols-3"
              aria-invalid={!!errors.siteType}
            >
              {SITE_TYPES.map((type) => {
                const Icon = SITE_TYPE_ICONS[type];
                return (
                  <Label
                    key={type}
                    htmlFor={`site-type-${type}`}
                    className={cn(
                      "hover:bg-accent flex cursor-pointer flex-col items-start gap-2 rounded-lg border p-3 transition-colors",
                      siteType === type && "border-primary ring-primary/30 ring-2",
                    )}
                  >
                    <span className="flex w-full items-center justify-between">
                      <Icon className="text-primary size-5" />
                      <RadioGroupItem id={`site-type-${type}`} value={type} />
                    </span>
                    <span className="font-medium">{t(`siteTypes.${type}`)}</span>
                    <span className="text-muted-foreground text-xs font-normal">
                      {t(`siteTypeHints.${type}`)}
                    </span>
                  </Label>
                );
              })}
            </RadioGroup>
            {errorText("siteType")}
          </fieldset>

          <div className="flex flex-col gap-2">
            <Label htmlFor="project-brief">{t("form.brief")}</Label>
            <Textarea
              id="project-brief"
              value={brief}
              rows={4}
              maxLength={PROJECT_BRIEF_MAX}
              placeholder={t("form.briefPlaceholder")}
              aria-invalid={!!errors.brief}
              onChange={(e) => {
                setBrief(e.target.value);
                clearError("brief");
              }}
            />
            {errorText("brief")}
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">{t("form.defaultLocale")}</legend>
            <RadioGroup
              value={defaultLocale}
              onValueChange={(v) => setDefaultLocale(v as AppLocale)}
              className="grid-cols-2"
            >
              {routing.locales.map((locale) => (
                <Label key={locale} className="flex items-center gap-2 font-normal" lang={locale}>
                  <RadioGroupItem value={locale} />
                  {LOCALE_NAMES[locale]}
                </Label>
              ))}
            </RadioGroup>
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">{t("form.extraLocales")}</legend>
            <p className="text-muted-foreground mb-1 text-xs">{t("form.extraLocalesHint")}</p>
            <div className="grid grid-cols-2 gap-2">
              {routing.locales
                .filter((locale) => locale !== defaultLocale)
                .map((locale) => (
                  <Label key={locale} className="flex items-center gap-2 font-normal" lang={locale}>
                    <Checkbox
                      checked={extraLocales.includes(locale)}
                      onCheckedChange={(checked) => toggleExtra(locale, checked === true)}
                    />
                    {LOCALE_NAMES[locale]}
                  </Label>
                ))}
            </div>
          </fieldset>
        </form>

        <DialogFooter>
          <Button variant="outline" type="button" onClick={() => setOpen(false)} disabled={pending}>
            {t("form.cancel")}
          </Button>
          <Button type="submit" form="create-project" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : noCredits ? <Plus /> : <Sparkles />}
            {noCredits ? t("form.submitNoCredits") : t("form.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
