import { useTranslations } from "next-intl";

import { SiteHeader } from "@/components/common/site-header";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations("NotFound");

  return (
    <>
      <SiteHeader />
      <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <p className="text-muted-foreground font-mono text-sm">404</p>
        <h1 className="font-heading text-3xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-muted-foreground max-w-md">{t("description")}</p>
        <Button asChild>
          <Link href="/">{t("backHome")}</Link>
        </Button>
      </main>
    </>
  );
}
