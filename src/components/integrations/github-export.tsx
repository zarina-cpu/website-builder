"use client";

import { ExternalLink, FolderGit2, Loader2, Rocket } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, type ComponentProps } from "react";
import { toast } from "sonner";

import type { GitHubExportResponse } from "@/app/api/github/export/route";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Link, useRouter } from "@/i18n/navigation";
import { GITHUB_EXPORT_ERRORS, type GitHubExportErrorCode } from "@/lib/github/repo-client";

/** Всё, что нужно кнопке выгрузки проекта. */
export type GitHubExportTarget = {
  projectId: string;
  /** Имя репозитория по умолчанию — slug проекта. */
  defaultRepoName: string;
  /** Уже выгружен — https://github.com/owner/name. */
  repoUrl: string | null;
  /** Логин подключённого GitHub; null — GitHub не подключён. */
  login: string | null;
};

const REPO_NAME_RE = /^[A-Za-z0-9._-]{1,100}$/;

/**
 * «Выгрузить в GitHub» (SPEC §5.3): без подтверждения ничего не создаётся — диалог
 * показывает имя репозитория и видимость (или предлагает обновить уже выгруженный).
 * GitHub не подключён — ведёт в «Интеграции».
 */
export function GitHubExportButton({
  target,
  ...buttonProps
}: { target: GitHubExportTarget } & Omit<ComponentProps<typeof Button>, "onClick" | "asChild">) {
  const t = useTranslations("Integrations.github.export");
  const router = useRouter();
  const ids = { name: useId(), private: useId() };
  const existing = target.repoUrl?.replace("https://github.com/", "") ?? null;

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"update" | "create">(existing ? "update" : "create");
  const [name, setName] = useState(target.defaultRepoName);
  const [isPrivate, setPrivate] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<GitHubExportErrorCode | null>(null);
  const [done, setDone] = useState<{ repoUrl: string; created: boolean } | null>(null);

  if (!target.login) {
    return (
      <Button variant="outline" {...buttonProps} asChild>
        <Link href="/dashboard/integrations">
          <FolderGit2 />
          {t("connectFirst")}
        </Link>
      </Button>
    );
  }

  const nameValid = REPO_NAME_RE.test(name.trim());

  function reset(nextOpen: boolean) {
    if (pending) return;
    setOpen(nextOpen);
    if (nextOpen) {
      setMode(existing ? "update" : "create");
      setError(null);
      setDone(null);
    }
  }

  async function submit() {
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/github/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "update"
            ? { mode, projectId: target.projectId }
            : { mode, projectId: target.projectId, repoName: name.trim(), private: isPrivate },
        ),
      });
      const body = (await response.json().catch(() => null)) as GitHubExportResponse | null;
      if (!body || "error" in body) {
        const code = GITHUB_EXPORT_ERRORS.find((e) => e === body?.error) ?? "unavailable";
        setError(code);
        return;
      }
      setDone(body);
      toast.success(body.created ? t("created") : t("updated"));
      router.refresh();
    } catch {
      setError("unavailable");
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={reset}>
      <DialogTrigger asChild>
        <Button variant="outline" {...buttonProps}>
          <FolderGit2 />
          {existing ? t("updateCta") : t("cta")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        {done ? (
          <>
            <DialogHeader>
              <DialogTitle>{done.created ? t("created") : t("updated")}</DialogTitle>
              <DialogDescription>
                {t("doneText", { repo: done.repoUrl.replace("https://github.com/", "") })}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2 sm:justify-start">
              <Button asChild>
                <a href={done.repoUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink />
                  {t("openRepo")}
                </a>
              </Button>
              <Button variant="outline" asChild>
                <a
                  href={`https://vercel.com/new/clone?repository-url=${encodeURIComponent(done.repoUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Rocket />
                  {t("deployVercel")}
                </a>
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{t("title")}</DialogTitle>
              <DialogDescription>{t("description", { login: target.login })}</DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              {existing && (
                <RadioGroup value={mode} onValueChange={(v) => setMode(v as "update" | "create")}>
                  <label className="flex items-start gap-3 text-sm">
                    <RadioGroupItem value="update" className="mt-0.5" />
                    <span>
                      <span className="font-medium">{t("modeUpdate", { repo: existing })}</span>
                      <span className="text-muted-foreground block">{t("modeUpdateHint")}</span>
                    </span>
                  </label>
                  <label className="flex items-start gap-3 text-sm">
                    <RadioGroupItem value="create" className="mt-0.5" />
                    <span className="font-medium">{t("modeCreate")}</span>
                  </label>
                </RadioGroup>
              )}

              {mode === "create" && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor={ids.name}>{t("repoName")}</Label>
                    <Input
                      id={ids.name}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={100}
                      aria-invalid={!nameValid}
                      spellCheck={false}
                      autoComplete="off"
                    />
                    <p className="text-muted-foreground text-xs">
                      {nameValid
                        ? t("repoNameHint", { login: target.login })
                        : t("repoNameInvalid")}
                    </p>
                  </div>
                  <label htmlFor={ids.private} className="flex items-start gap-3 text-sm">
                    <Checkbox
                      id={ids.private}
                      checked={isPrivate}
                      onCheckedChange={(v) => setPrivate(v === true)}
                      className="mt-0.5"
                    />
                    <span>
                      <span className="font-medium">{t("private")}</span>
                      <span className="text-muted-foreground block">
                        {isPrivate ? t("privateHint") : t("publicHint")}
                      </span>
                    </span>
                  </label>
                </>
              )}

              {error && (
                <p role="alert" className="text-destructive text-sm">
                  {t(`errors.${error}`)}{" "}
                  {error === "notConnected" && (
                    <Link href="/dashboard/integrations" className="underline">
                      {t("toIntegrations")}
                    </Link>
                  )}
                </p>
              )}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => reset(false)} disabled={pending}>
                {t("cancel")}
              </Button>
              <Button onClick={submit} disabled={pending || (mode === "create" && !nameValid)}>
                {pending && <Loader2 className="animate-spin" />}
                {pending ? t("pending") : mode === "update" ? t("confirmUpdate") : t("confirm")}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
