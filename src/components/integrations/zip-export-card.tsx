"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import { Link } from "@/i18n/navigation";

import { DownloadZipButton } from "./download-zip-button";

/** Выбор проекта и «Скачать ZIP» на странице «Интеграции». Только проекты с готовым сайтом. */
export function ZipExportPicker({ projects }: { projects: { id: string; name: string }[] }) {
  const t = useTranslations("Integrations.zip");
  const selectId = useId();
  const [projectId, setProjectId] = useState(projects[0]?.id ?? null);

  if (projects.length === 0) {
    return (
      <p className="text-muted-foreground w-full text-sm">
        {t("noProjects")}{" "}
        <Link
          href="/dashboard/projects"
          className="text-primary underline-offset-2 hover:underline"
        >
          {t("toProjects")}
        </Link>
      </p>
    );
  }

  return (
    <div className="w-full space-y-2">
      <label htmlFor={selectId} className="text-sm font-medium">
        {t("project")}
      </label>
      <select
        id={selectId}
        value={projectId ?? ""}
        onChange={(e) => setProjectId(e.target.value)}
        className="border-input bg-background focus-visible:ring-ring/50 h-9 w-full rounded-md border px-3 text-sm outline-none focus-visible:ring-3"
      >
        {projects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <DownloadZipButton projectId={projectId} className="w-full" />
    </div>
  );
}
