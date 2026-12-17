import { FolderPlus, Plus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";

import { ComingSoon } from "@/components/dashboard/coming-soon";
import { CreateProjectDialog } from "@/components/projects/create-project-dialog";
import { ProjectCard } from "@/components/projects/project-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { listProjects } from "@/lib/db/queries/projects";
import { creditBalance } from "@/lib/db/queries/profiles";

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
          <CreateProjectDialog
            credits={creditBalance(current.profile)}
            trigger={
              <Button className="mt-2">
                <Plus />
                {t("empty.cta")}
              </Button>
            }
          />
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
  return <CreateProjectDialog credits={current ? creditBalance(current.profile) : undefined} />;
}
