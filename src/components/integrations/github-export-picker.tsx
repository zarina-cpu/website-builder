"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import { GitHubExportButton, type GitHubExportTarget } from "./github-export";

/** «Интеграции», GitHub подключён: выбор проекта с готовым сайтом → «Выгрузить в GitHub». */
export function GitHubExportPicker({
  projects,
}: {
  projects: (GitHubExportTarget & { name: string })[];
}) {
  const t = useTranslations("Integrations.zip");
  const selectId = useId();
  const [projectId, setProjectId] = useState(projects[0]?.projectId ?? "");
  const target = projects.find((p) => p.projectId === projectId);
  if (!target) return null;

  return (
    <div className="w-full space-y-2 border-t pt-3">
      <label htmlFor={selectId} className="text-sm font-medium">
        {t("project")}
      </label>
      <select
        id={selectId}
        value={projectId}
        onChange={(e) => setProjectId(e.target.value)}
        className="border-input bg-background focus-visible:ring-ring/50 h-9 w-full rounded-md border px-3 text-sm outline-none focus-visible:ring-3"
      >
        {projects.map((p) => (
          <option key={p.projectId} value={p.projectId}>
            {p.name}
          </option>
        ))}
      </select>
      <GitHubExportButton
        key={target.projectId}
        target={target}
        variant="default"
        className="w-full"
      />
    </div>
  );
}
