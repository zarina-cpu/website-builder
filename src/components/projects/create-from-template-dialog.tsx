"use client";

import { Check, ExternalLink, Loader2, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";

import { createProjectFromTemplateAction } from "@/app/[locale]/dashboard/projects/actions";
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
import { Link, useRouter } from "@/i18n/navigation";
import { LOCALE_NAMES, routing, type AppLocale } from "@/i18n/routing";
import { createFromTemplateSchema, PROJECT_NAME_MAX } from "@/lib/projects/schema";
import type { TemplateCard, TemplateId } from "@/lib/templates";
import { cn } from "@/lib/utils";

type FieldErrors = Partial<Record<"name" | "templateId" | "locales", string>>;

/**
 * «Из шаблона» — бесплатный конструктор: выбрать шаблон, назвать сайт и языки; проект
 * создаётся сразу с готовым сайтом, дальше его правят вручную (без AI и кредитов).
 */
export function CreateFromTemplateDialog({
  templates,
  trigger,
}: {
  templates: TemplateCard[];
  trigger?: ReactNode;
}) {
  const t = useTranslations("Projects");
  const tt = useTranslations("Templates");
  const uiLocale = useLocale() as AppLocale;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const [templateId, setTemplateId] = useState<TemplateId | "">("");
  const [name, setName] = useState("");
  const [defaultLocale, setDefaultLocale] = useState<AppLocale>(uiLocale);
  const [extraLocales, setExtraLocales] = useState<AppLocale[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});

  function reset() {
    setTemplateId("");
    setName("");
    setDefaultLocale(uiLocale);
    setExtraLocales([]);
    setErrors({});
  }

  function clearError(field: keyof FieldErrors) {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = createFromTemplateSchema.safeParse({
      name,
      templateId,
      defaultLocale,
      locales: [defaultLocale, ...extraLocales.filter((l) => l !== defaultLocale)],
    });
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
      const result = await createProjectFromTemplateAction(parsed.data);
      if (!result.ok) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      toast.success(t("template.created"));
      router.push(`/dashboard/workspace/${result.data.id}`);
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
          <Button variant="outline">
            <Plus />
            {t("template.button")}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t("template.title")}</DialogTitle>
          <DialogDescription>{t("template.description")}</DialogDescription>
        </DialogHeader>

        <form
          id="create-from-template"
          onSubmit={onSubmit}
          noValidate
          className="flex flex-col gap-5"
        >
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">{t("template.pick")}</legend>
            <RadioGroup
              value={templateId}
              onValueChange={(v) => {
                setTemplateId(v as TemplateId);
                clearError("templateId");
              }}
              className="grid-cols-2 gap-3 md:grid-cols-3"
              aria-invalid={!!errors.templateId}
            >
              {templates.map((tpl) => (
                <TemplateOption
                  key={tpl.id}
                  card={tpl}
                  selected={templateId === tpl.id}
                  name={tt(`${tpl.id}.name`)}
                  description={tt(`${tpl.id}.description`)}
                  type={t(`siteTypes.${tpl.type}`)}
                  previewLabel={t("template.preview")}
                />
              ))}
            </RadioGroup>
            {errorText("templateId")}
          </fieldset>

          <div className="flex flex-col gap-2">
            <Label htmlFor="template-project-name">{t("form.name")}</Label>
            <Input
              id="template-project-name"
              value={name}
              maxLength={PROJECT_NAME_MAX}
              placeholder={t("form.namePlaceholder")}
              aria-invalid={!!errors.name}
              onChange={(e) => {
                setName(e.target.value);
                clearError("name");
              }}
            />
            {errorText("name")}
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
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
                    <Label
                      key={locale}
                      className="flex items-center gap-2 font-normal"
                      lang={locale}
                    >
                      <Checkbox
                        checked={extraLocales.includes(locale)}
                        onCheckedChange={(checked) =>
                          setExtraLocales((prev) =>
                            checked === true ? [...prev, locale] : prev.filter((l) => l !== locale),
                          )
                        }
                      />
                      {LOCALE_NAMES[locale]}
                    </Label>
                  ))}
              </div>
            </fieldset>
          </div>
        </form>

        <DialogFooter>
          <Button variant="outline" type="button" onClick={() => setOpen(false)} disabled={pending}>
            {t("form.cancel")}
          </Button>
          <Button type="submit" form="create-from-template" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <Plus />}
            {t("template.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TemplateOption({
  card,
  selected,
  name,
  description,
  type,
  previewLabel,
}: {
  card: TemplateCard;
  selected: boolean;
  name: string;
  description: string;
  type: string;
  previewLabel: string;
}) {
  const Icon = SITE_TYPE_ICONS[card.type];
  return (
    <Label
      htmlFor={`template-${card.id}`}
      className={cn(
        "hover:bg-accent relative flex cursor-pointer flex-col items-stretch gap-0 overflow-hidden rounded-lg border p-0 font-normal transition-colors",
        selected && "border-primary ring-primary/30 ring-2",
      )}
    >
      <RadioGroupItem id={`template-${card.id}`} value={card.id} className="sr-only" />
      {/* Превью: картинка первого экрана или цвета шаблона; сверху полоса палитры. */}
      <span
        className="relative block aspect-[16/10] w-full bg-cover bg-center"
        style={{
          backgroundColor: card.colors.background,
          backgroundImage: card.image ? `url(${card.image.replace("w=1400", "w=600")})` : undefined,
        }}
        aria-hidden
      >
        <span className="absolute inset-x-0 bottom-0 flex h-2">
          {[card.colors.primary, card.colors.accent, card.colors.foreground].map((c, i) => (
            <span key={i} className="flex-1" style={{ backgroundColor: c }} />
          ))}
        </span>
        {selected && (
          <span className="bg-primary text-primary-foreground absolute top-2 right-2 flex size-6 items-center justify-center rounded-full">
            <Check className="size-4" />
          </span>
        )}
      </span>
      <span className="flex flex-col gap-1 p-3">
        <span className="flex items-center gap-1.5 text-sm font-medium">
          <Icon className="text-primary size-4" aria-hidden />
          {name}
        </span>
        <span className="text-muted-foreground text-xs">{type}</span>
        <span className="text-muted-foreground line-clamp-2 text-xs">{description}</span>
        {/* Ссылка внутри label не выбирает шаблон — открывает его целиком в новой вкладке. */}
        <Link
          href={`/preview/template/${card.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary focus-visible:ring-ring/50 mt-1 inline-flex w-fit items-center gap-1 rounded-sm text-xs font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3"
        >
          {previewLabel}
          <ExternalLink className="size-3" aria-hidden />
        </Link>
      </span>
    </Label>
  );
}
