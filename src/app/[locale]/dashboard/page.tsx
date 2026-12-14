import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { SiteHeader } from "@/components/common/site-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { redirect } from "@/i18n/navigation";
import { auth } from "@/lib/auth/server";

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
  const { data: session } = await auth.getSession();
  const t = await getTranslations("Dashboard");
  if (!session?.user) {
    return redirect({ href: "/sign-in", locale: await getLocale() });
  }
  const { name, email } = session.user;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl">{t("welcome", { name: name || email })}</CardTitle>
        <CardDescription>{t("signedInAs", { email })}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col items-start gap-4">
        <p className="text-muted-foreground">{t("placeholder")}</p>
        <SignOutButton />
      </CardContent>
    </Card>
  );
}
