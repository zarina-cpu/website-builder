import { FolderPlus, Lock, Plus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";

import { ComingSoon } from "@/components/dashboard/coming-soon";
import { CreateFromTemplateDialog } from "@/components/projects/create-from-template-dialog";
import { CreateProjectDialog } from "@/components/projects/create-project-dialog";
import { ProjectCard } from "@/components/projects/project-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, redirect } from "@/i18n/navigation";
import { canUseAi } from "@/lib/billing/access";
import { getCurrentUser } from "@/lib/auth/current-user";
import { listProjects } from "@/lib/db/queries/projects";
import { creditBalance } from "@/lib/db/queries/profiles";
import { listTemplateCards } from "@/lib/templates";

/** Сетка проектов пользователя или пустое состояние. Читает сессию — только внутри Suspense. */
export async function ProjectList() {
  const current = await getCurrentUser();
  if (!current) {
    return redirect({ href: "/sign-in", locale: await getLocale() });
  }
  const [projects, t] = await Promise.all([
    listProjects(current.user.id),
    getTranslations("Projects"),
  ]);

  if (projects.length === 0) {
    return (
      <ComingSoon
        icon={FolderPlus}
        title={t("empty.title")}
        text={t("empty.text")}
        action={
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <CreateFromTemplateDialog
              templates={listTemplateCards()}
              trigger={
                <Button>
                  <Plus />
                  {t("template.button")}
                </Button>
              }
            />
            <AiProjectButton profile={current.profile} label={t("empty.cta")} />
          </div>
        }
      />
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {projects.map((project) => (
        <ProjectCard key={project.id} project={project} />
      ))}
    </div>
  );
}

export function ProjectListSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="h-44 rounded-xl" />
      ))}
    </div>
  );
}

/** «Новый проект» в шапке раздела — с остатком генераций (читает сессию, внутри Suspense). */
export async function NewProjectButton() {
  const [current, t] = await Promise.all([getCurrentUser(), getTranslations("Projects")]);
  return (
    <div className="flex flex-wrap gap-2">
      <CreateFromTemplateDialog templates={listTemplateCards()} />
      {current && <AiProjectButton profile={current.profile} label={t("form.openAi")} />}
    </div>
  );
}

/**
 * Создание сайта с AI: диалог с описанием идеи — на Pro и с кредитами; на бесплатном тарифе
 * вместо него замок со ссылкой на тарифы (бесплатно — конструктор из шаблона).
 */
async function AiProjectButton({
  profile,
  label,
}: {
  profile: Parameters<typeof canUseAi>[0];
  label: string;
}) {
  if (canUseAi(profile)) {
    return (
      <CreateProjectDialog
        credits={creditBalance(profile)}
        trigger={
          <Button variant="outline">
            <Plus />
            {label}
          </Button>
        }
      />
    );
  }
  const t = await getTranslations("Projects");
  return (
    <Button asChild variant="outline" title={t("form.aiLockedHint")}>
      <Link href="/dashboard/billing">
        <Lock />
        {label}
        <span className="text-muted-foreground text-xs">{t("form.aiLockedBadge")}</span>
      </Link>
    </Button>
  );
}
