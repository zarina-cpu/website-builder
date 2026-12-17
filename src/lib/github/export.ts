import { z } from "zod";

import {
  GitHubExportError,
  type GitHubRepoClient,
  type RepoFile,
  type RepoRef,
} from "./repo-client";

/** Имя репозитория GitHub: латиница, цифры, «.», «-», «_», до 100 символов. */
export const repoNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[A-Za-z0-9._-]+$/)
  .refine((n) => n !== "." && n !== ".." && !n.toLowerCase().endsWith(".git"));

/** Сколько вариантов имени пробуем, если имя по умолчанию занято: name, name-2 … name-5. */
export const MAX_NAME_ATTEMPTS = 5;
/** Сразу после создания репозитория ветка может появиться не мгновенно. */
const PUSH_RETRIES = 3;

export const INITIAL_COMMIT = "Initial commit from AI Website Builder";
export const UPDATE_COMMIT = "Update from AI Website Builder";

export type GitHubExportResult = { repo: RepoRef; created: boolean; via: "mcp" | "rest" };

/**
 * Выгрузка сайта (SPEC §5.3): новый репозиторий + все файлы одним коммитом, либо
 * новый коммит в уже выгруженный репозиторий этого проекта. Действия строго заданы
 * кодом — модель не выбирает, какие инструменты GitHub вызывать.
 */
export async function exportToGitHub(input: {
  client: GitHubRepoClient;
  files: RepoFile[];
  /** Новый репозиторий: имя, видимость, описание. */
  create?: { name: string; private: boolean; description: string; autoSuffix: boolean };
  /** Обновить уже выгруженный репозиторий проекта. */
  update?: { owner: string; name: string; branch?: string };
  sleep?: (ms: number) => Promise<void>;
}): Promise<GitHubExportResult> {
  const { client, files } = input;
  const sleep = input.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const me = await client.getMe();

  if (input.update) {
    const { owner, name } = input.update;
    if (owner.toLowerCase() !== me.login.toLowerCase()) {
      throw new GitHubExportError("forbidden", "The repository belongs to another account");
    }
    const branch = input.update.branch ?? "main";
    await client.pushFiles({ owner, repo: name, branch, files, message: UPDATE_COMMIT });
    return {
      repo: { owner, name, url: `https://github.com/${owner}/${name}`, defaultBranch: branch },
      created: false,
      via: client.via,
    };
  }

  const create = input.create;
  if (!create) throw new GitHubExportError("invalid", "Nothing to do");
  const attempts = create.autoSuffix ? MAX_NAME_ATTEMPTS : 1;
  let repo: RepoRef | null = null;
  for (let i = 0; i < attempts && !repo; i++) {
    const name = i === 0 ? create.name : `${create.name.slice(0, 96)}-${i + 1}`;
    try {
      repo = await client.createRepository({
        name,
        private: create.private,
        description: create.description,
      });
    } catch (error) {
      if (
        !(error instanceof GitHubExportError && error.code === "nameTaken") ||
        i === attempts - 1
      ) {
        throw error;
      }
    }
  }
  if (!repo) throw new GitHubExportError("nameTaken", "No free repository name");

  for (let attempt = 1; ; attempt++) {
    try {
      await client.pushFiles({
        owner: repo.owner,
        repo: repo.name,
        branch: repo.defaultBranch,
        files,
        message: INITIAL_COMMIT,
      });
      break;
    } catch (error) {
      const retry =
        error instanceof GitHubExportError &&
        (error.code === "repoMissing" || error.code === "failed") &&
        attempt < PUSH_RETRIES;
      if (!retry) throw error;
      await sleep(1000 * attempt);
    }
  }
  return { repo, created: true, via: client.via };
}

/** https://github.com/owner/name → { owner, name }, иначе null. */
export function parseRepoUrl(url: string | null | undefined) {
  const m = /^https:\/\/github\.com\/([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+)$/.exec(url ?? "");
  return m ? { owner: m[1]!, name: m[2]! } : null;
}
