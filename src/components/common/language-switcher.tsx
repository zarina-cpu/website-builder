"use client";

import { Check, Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Suspense, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePathname, useRouter } from "@/i18n/navigation";
import { LOCALE_NAMES, routing, type AppLocale } from "@/i18n/routing";

/**
 * Переключатель языка интерфейса. Меняет префикс в URL (/ru → /uz) и сохраняет
 * выбор в cookie NEXT_LOCALE (это делает next-intl), поэтому при следующем визите
 * откроется тот же язык.
 */
export function LanguageSwitcher() {
  // Текущий адрес на страницах с параметрами известен только при запросе.
  return (
    <Suspense fallback={<LanguageButton disabled />}>
      <LanguageMenu />
    </Suspense>
  );
}

/** Кнопка с названием языка. Пробрасывает props — её использует DropdownMenuTrigger asChild. */
function LanguageButton(props: React.ComponentProps<typeof Button>) {
  const t = useTranslations("Common");
  const locale = useLocale();
  return (
    <Button variant="ghost" size="sm" aria-label={t("changeLanguage")} {...props}>
      <Languages className="size-4" />
      <span className="hidden sm:inline">{LOCALE_NAMES[locale]}</span>
    </Button>
  );
}

function LanguageMenu() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  function onSelect(next: AppLocale) {
    if (next === locale) return;
    startTransition(() => {
      router.replace(pathname, { locale: next });
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <LanguageButton disabled={isPending} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {routing.locales.map((l) => (
          <DropdownMenuItem key={l} onSelect={() => onSelect(l)} lang={l}>
            <Check className={l === locale ? "size-4" : "size-4 opacity-0"} />
            {LOCALE_NAMES[l]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
