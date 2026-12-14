import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { SiteHeader } from "@/components/common/site-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { creditBalance } from "@/lib/db/queries/profiles";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Dashboard");
  return { title: t("title") };
}

// Временная страница кабинета (шаг 1.2) — полноценный дашборд появится на этапе 2.
export default function DashboardPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 py-12">
        {/* Сессия читается из cookies — это динамика, поэтому за Suspense (Cache Components). */}
        <Suspense fallback={<Skeleton className="h-40 w-full" />}>
          <UserCard />
        </Suspense>
      </main>
    </>
  );
}

async function UserCard() {
  // proxy.ts уже не пускает гостей, но данные всегда защищаем и на сервере.
  const current = await getCurrentUser();
  const t = await getTranslations("Dashboard");
  if (!current) {
    return redirect({ href: "/sign-in", locale: await getLocale() });
  }
  const { name, email } = current.user;
  const { profile } = current;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl">{t("welcome", { name: name || email })}</CardTitle>
        <CardDescription>{t("signedInAs", { email })}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col items-start gap-4">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <p className="text-muted-foreground text-sm">{t("credits")}</p>
            <p className="font-heading text-4xl font-semibold tabular-nums">
              {creditBalance(profile)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground text-sm">{t("plan")}</p>
            <Badge variant={profile.plan === "pro" ? "default" : "secondary"} className="mt-2">
              {profile.plan === "pro" ? "Pro" : "Free"}
            </Badge>
          </div>
        </div>
        <p className="text-muted-foreground">{t("placeholder")}</p>
        <SignOutButton />
      </CardContent>
    </Card>
  );
}
