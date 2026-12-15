import { Check, FileArchive, FolderGit2, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Dashboard.nav");
  return { title: t("integrations") };
}

/** Заглушка: GitHub подключим на шагах 6.3–6.4, скачивание ZIP — на шаге 6.2. */
export default async function IntegrationsPage() {
  const [t, ti] = await Promise.all([
    getTranslations("Dashboard.integrations"),
    getTranslations("Integrations"),
  ]);

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <div className="grid gap-4 md:grid-cols-2">
        <IntegrationCard
          icon={FolderGit2}
          title={ti("github.title")}
          description={ti("github.description")}
          status={ti("github.status")}
          features={[ti("github.f1"), ti("github.f2"), ti("github.f3")]}
          cta={ti("github.cta")}
          soon={ti("soon")}
        />
        <IntegrationCard
          icon={FileArchive}
          title={ti("zip.title")}
          description={ti("zip.description")}
          features={[ti("zip.f1"), ti("zip.f2"), ti("zip.f3")]}
          cta={ti("zip.cta")}
          soon={ti("soon")}
        />
      </div>
    </>
  );
}

function IntegrationCard({
  icon: Icon,
  title,
  description,
  status,
  features,
  cta,
  soon,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  status?: string;
  features: string[];
  cta: string;
  soon: string;
}) {
  return (
    <Card className="flex flex-col">
      <CardHeader>
        <span className="bg-primary/10 text-primary mb-2 flex size-10 items-center justify-center rounded-lg">
          <Icon className="size-5" />
        </span>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        <CardAction>
          <Badge variant="outline">{soon}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex-1 space-y-3">
        {status && <p className="text-muted-foreground text-sm">{status}</p>}
        <ul className="space-y-2 text-sm">
          {features.map((feature) => (
            <li key={feature} className="flex gap-2">
              <Check className="text-primary mt-0.5 size-4 shrink-0" />
              {feature}
            </li>
          ))}
        </ul>
      </CardContent>
      <CardFooter>
        <Button variant="outline" className="w-full" disabled>
          {cta}
        </Button>
      </CardFooter>
    </Card>
  );
}
