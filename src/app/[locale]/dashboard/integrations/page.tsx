import { Check, FileArchive, FolderGit2, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense, type ReactNode } from "react";

import { PageHeader } from "@/components/dashboard/page-header";
import { ZipExportPicker } from "@/components/integrations/zip-export-card";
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
import { Skeleton } from "@/components/ui/skeleton";
import { getSessionUser } from "@/lib/auth/current-user";
import { listProjects } from "@/lib/db/queries/projects";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Dashboard.nav");
  return { title: t("integrations") };
}

/** GitHub — заглушка до шагов 6.3–6.4; скачивание ZIP работает (шаг 6.2). */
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
          footer={
            <Suspense fallback={<Skeleton className="h-[4.75rem] w-full" />}>
              <ZipProjects />
            </Suspense>
          }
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
  footer,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  status?: string;
  features: string[];
  cta?: string;
  /** Есть — карточка «скоро», кнопка неактивна. */
  soon?: string;
  /** Своё содержимое низа карточки вместо неактивной кнопки. */
  footer?: ReactNode;
}) {
  return (
    <Card className="flex flex-col">
      <CardHeader>
        <span className="bg-primary/10 text-primary mb-2 flex size-10 items-center justify-center rounded-lg">
          <Icon className="size-5" />
        </span>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        {soon && (
          <CardAction>
            <Badge variant="outline">{soon}</Badge>
          </CardAction>
        )}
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
        {footer ?? (
          <Button variant="outline" className="w-full" disabled>
            {cta}
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}

/** Проекты с готовым сайтом — для выбора в карточке ZIP (данные пользователя — в Suspense). */
async function ZipProjects() {
  const user = await getSessionUser();
  const projects = user ? await listProjects(user.id) : [];
  return (
    <ZipExportPicker
      projects={projects.filter((p) => p.hasSite).map((p) => ({ id: p.id, name: p.name }))}
    />
  );
}
