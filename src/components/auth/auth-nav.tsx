"use client";

import { LayoutDashboard, LogIn } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { authClient } from "@/lib/auth/client";

/** Кнопка в шапке: «Войти» для гостей, «Кабинет» для вошедших. */
export function AuthNav() {
  const t = useTranslations("Nav");
  const { data: session, isPending } = authClient.useSession();

  if (isPending) return <span className="h-8 w-20" aria-hidden="true" />;

  return session?.user ? (
    <Button asChild size="sm">
      <Link href="/dashboard/projects">
        <LayoutDashboard /> {t("dashboard")}
      </Link>
    </Button>
  ) : (
    <Button asChild size="sm" variant="outline">
      <Link href="/sign-in">
        <LogIn /> {t("signIn")}
      </Link>
    </Button>
  );
}
