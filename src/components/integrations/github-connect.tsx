"use client";

import { Loader2, LogOut } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useTransition } from "react";
import { toast } from "sonner";

import { disconnectGitHubAction } from "@/app/[locale]/dashboard/integrations/actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { usePathname, useRouter } from "@/i18n/navigation";
import { GITHUB_CONNECT_RESULTS, type GitHubConnectResult } from "@/lib/github/connect-result";

/**
 * Подключение GitHub: «Подключить» ведёт на /api/github/connect (полный переход —
 * дальше страница GitHub), подключённый аккаунт можно отключить.
 */
export function GitHubConnectPanel({
  connection,
  configured,
  result,
}: {
  connection: { login: string; connectedAt: string } | null;
  configured: boolean;
  /** ?github=… после возврата из GitHub — показываем один раз. */
  result: string | null;
}) {
  const t = useTranslations("Integrations.github");
  const locale = useLocale();
  const format = useFormatter();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const shown = useRef(false);

  useEffect(() => {
    if (shown.current || !result) return;
    shown.current = true;
    const known = GITHUB_CONNECT_RESULTS.find((r) => r === result) ?? "error";
    if (known === "connected") toast.success(t("results.connected"));
    else toast.error(t(`results.${known satisfies GitHubConnectResult}`));
    router.replace(pathname, { scroll: false });
  }, [result, t, router, pathname]);

  function disconnect() {
    startTransition(async () => {
      const r = await disconnectGitHubAction();
      if (!r.ok) {
        toast.error(t(`errors.${r.error}`));
        return;
      }
      toast.success(r.revoked ? t("disconnected") : t("disconnectedNotRevoked"));
    });
  }

  if (connection) {
    return (
      <div className="flex w-full flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`https://github.com/${encodeURIComponent(connection.login)}.png?size=64`}
            alt=""
            width={32}
            height={32}
            className="size-8 rounded-full border"
          />
          <div className="min-w-0 text-sm">
            <p className="truncate font-medium">
              <a
                href={`https://github.com/${encodeURIComponent(connection.login)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:underline"
              >
                @{connection.login}
              </a>
            </p>
            <p className="text-muted-foreground text-xs">
              {t("connectedAt", {
                date: format.dateTime(new Date(connection.connectedAt), { dateStyle: "medium" }),
              })}
            </p>
          </div>
        </div>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" size="sm" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : <LogOut />}
              {t("disconnect")}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("disconnectTitle")}</AlertDialogTitle>
              <AlertDialogDescription>{t("disconnectText")}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
              <AlertDialogAction onClick={disconnect}>{t("disconnect")}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  }

  if (!configured) {
    return (
      <div className="w-full space-y-2">
        <p className="text-muted-foreground text-sm">{t("notConfigured")}</p>
        <Button variant="outline" className="w-full" disabled>
          {t("cta")}
        </Button>
      </div>
    );
  }

  return (
    <Button asChild className="w-full">
      {/* Обычная ссылка, а не Link: дальше — сайт GitHub. */}
      <a href={`/api/github/connect?locale=${encodeURIComponent(locale)}`}>{t("cta")}</a>
    </Button>
  );
}
