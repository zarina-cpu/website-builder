import { FolderPlus, Plus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";

import { ComingSoon } from "@/components/dashboard/coming-soon";
import { CreateFromTemplateDialog } from "@/components/projects/create-from-template-dialog";
import { CreateProjectDialog } from "@/components/projects/create-project-dialog";
import { ProjectCard } from "@/components/projects/project-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { redirect } from "@/i18n/navigation";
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
            <CreateProjectDialog
              credits={creditBalance(current.profile)}
              trigger={
                <Button variant="outline">
                  <Plus />
                  {t("empty.cta")}
                </Button>
              }
            />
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
  const current = await getCurrentUser();
  return (
    <div className="flex flex-wrap gap-2">
      <CreateFromTemplateDialog templates={listTemplateCards()} />
      <CreateProjectDialog credits={current ? creditBalance(current.profile) : undefined} />
    </div>
  );
}
