"use client";

import { Loader2, MoreHorizontal, Trash2 } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { deleteProjectAction } from "@/app/[locale]/dashboard/projects/actions";
import { SITE_TYPE_ICONS } from "@/components/projects/site-type-meta";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link } from "@/i18n/navigation";
import type { ProjectListItem } from "@/lib/db/queries/projects";

const STATUS_VARIANT = {
  draft: "secondary",
  generating: "outline",
  ready: "default",
  failed: "destructive",
} as const;

export function ProjectCard({ project }: { project: ProjectListItem }) {
  const t = useTranslations("Projects");
  const format = useFormatter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const Icon = SITE_TYPE_ICONS[project.siteType];

  function onDelete() {
    startTransition(async () => {
      const result = await deleteProjectAction(project.id);
      if (!result.ok) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      setConfirmOpen(false);
      toast.success(t("deleted", { name: project.name }));
    });
  }

  return (
    <article className="group bg-card hover:border-primary/40 relative flex flex-col gap-4 rounded-xl border p-5 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <span className="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-lg">
          <Icon className="size-5" />
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="relative z-10 -mt-1 -mr-2"
              aria-label={t("actions", { name: project.name })}
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem variant="destructive" onSelect={() => setConfirmOpen(true)}>
              <Trash2 />
              {t("delete")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="min-w-0 space-y-1">
        <h2 className="font-heading truncate text-lg font-semibold">
          {/* Растянутая ссылка: вся карточка кликабельна, меню остаётся поверх. */}
          <Link
            href={`/dashboard/workspace/${project.id}`}
            className="focus-visible:ring-ring/50 rounded-sm outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:ring-3"
          >
            {project.name}
          </Link>
        </h2>
        <p className="text-muted-foreground text-sm">{t(`siteTypes.${project.siteType}`)}</p>
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-2 text-xs">
        <Badge variant={STATUS_VARIANT[project.status]}>{t(`statuses.${project.status}`)}</Badge>
        <span className="text-muted-foreground uppercase">{project.locales.join(" · ")}</span>
        <span className="text-muted-foreground ml-auto">
          {format.dateTime(project.updatedAt, { dateStyle: "medium" })}
        </span>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={(open) => !pending && setConfirmOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("confirmDelete.title", { name: project.name })}</AlertDialogTitle>
            <AlertDialogDescription>{t("confirmDelete.text")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>{t("form.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={pending}
              onClick={(e) => {
                e.preventDefault(); // закрываем сами — после ответа сервера
                onDelete();
              }}
            >
              {pending && <Loader2 className="animate-spin" />}
              {t("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </article>
  );
}
