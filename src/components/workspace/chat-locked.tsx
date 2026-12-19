import { Lock } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Вместо AI-чата на бесплатном тарифе: чат доступен на Pro и с пакетом кредитов. */
export function ChatLocked({ className }: { className?: string }) {
  const t = useTranslations("Workspace.chat.locked");

  return (
    <section
      aria-label={t("title")}
      className={cn("flex flex-col items-center justify-center gap-3 p-6 text-center", className)}
    >
      <span className="bg-muted text-muted-foreground flex size-10 items-center justify-center rounded-full">
        <Lock className="size-5" aria-hidden />
      </span>
      <h3 className="font-heading font-semibold">{t("title")}</h3>
      <p className="text-muted-foreground max-w-xs text-sm">{t("text")}</p>
      <Button asChild size="sm">
        <Link href="/dashboard/billing">{t("cta")}</Link>
      </Button>
    </section>
  );
}
