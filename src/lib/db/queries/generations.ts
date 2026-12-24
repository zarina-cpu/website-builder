import "server-only";

import { and, count, desc, eq, gt, lt, max, sql } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { creditTransactions, generations, profiles, projects, siteVersions } from "@/lib/db/schema";
import { GENERATION_STALE_MINUTES, GENERATIONS_PER_HOUR } from "@/lib/generation/limits";
import type { Site } from "@/lib/site-schema";

type Db = ReturnType<typeof getDb>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

import type { AiRequests, GenerationStep } from "@/lib/generation/events";
import type { AiTokens } from "@/lib/agents/llm";

export type StartGenerationResult =
  { ok: true; generationId: string } | { ok: false; error: "noCredits" | "busy" | "rateLimited" };

/**
 * Запуск генерации и списание 1 кредита — одной транзакцией (SPEC §1.7):
 * профиль блокируется (FOR UPDATE), поэтому два запроса не спишут один кредит дважды.
 * Сначала тратятся кредиты подписки (plan), потом бонусные.
 */
export async function startGeneration(
  userId: string,
  projectId: string,
): Promise<StartGenerationResult> {
  try {
    return await getDb().transaction(async (tx) => {
      const [profile] = await tx
        .select({ planCredits: profiles.planCredits, bonusCredits: profiles.bonusCredits })
        .from(profiles)
        .where(eq(profiles.id, userId))
        .for("update");
      if (!profile) return { ok: false, error: "noCredits" } as const;

      // Зависшие запуски этого проекта: закрываем и возвращаем кредит.
      const stale = await selectStale(tx, userId, projectId);
      for (const g of stale) await failInTx(tx, userId, g.id, "timeout");

      const [recent] = await tx
        .select({ value: count() })
        .from(generations)
        .where(
          and(
            eq(generations.userId, userId),
            gt(generations.startedAt, sql`now() - interval '1 hour'`),
          ),
        );
      if ((recent?.value ?? 0) >= GENERATIONS_PER_HOUR)
        return { ok: false, error: "rateLimited" } as const;

      const [running] = await tx
        .select({ id: generations.id })
        .from(generations)
        .where(and(eq(generations.projectId, projectId), eq(generations.status, "running")));
      if (running) return { ok: false, error: "busy" } as const;

      const bucket = profile.planCredits > 0 ? "plan" : profile.bonusCredits > 0 ? "bonus" : null;
      if (!bucket) return { ok: false, error: "noCredits" } as const;

      await tx
        .update(profiles)
        .set(
          bucket === "plan"
            ? { planCredits: sql`${profiles.planCredits} - 1` }
            : { bonusCredits: sql`${profiles.bonusCredits} - 1` },
        )
        .where(eq(profiles.id, userId));

      const [generation] = await tx
        .insert(generations)
        .values({ projectId, userId, kind: "site", currentStep: "planner", creditCharged: true })
        .returning({ id: generations.id });

      await tx.insert(creditTransactions).values({
        userId,
        delta: -1,
        bucket,
        reason: "generation",
        generationId: generation!.id,
      });

      await tx
        .update(projects)
        .set({ status: "generating" })
        .where(and(eq(projects.id, projectId), eq(projects.userId, userId)));

      return { ok: true, generationId: generation!.id } as const;
    });
  } catch (error) {
    // Гонка двух запросов: уникальный индекс «одна генерация на проект».
    if (isUniqueViolation(error, "generations_project_running_uq")) {
      return { ok: false, error: "busy" };
    }
    throw error;
  }
}

/** Запуски проекта, которые «идут» дольше GENERATION_STALE_MINUTES. */
function selectStale(db: Db | Tx, userId: string, projectId: string) {
  return db
    .select({ id: generations.id })
    .from(generations)
    .where(
      and(
        eq(generations.projectId, projectId),
        eq(generations.userId, userId),
        eq(generations.status, "running"),
        lt(generations.startedAt, sql`now() - make_interval(mins => ${GENERATION_STALE_MINUTES})`),
      ),
    );
}

/**
 * Закрывает зависшие запуски (функция упала, деплой) и возвращает кредит. Вызывается при
 * открытии рабочей области: пока запуск «идёт», кнопки повтора там нет.
 * true — что-то было закрыто.
 */
export async function closeStaleGenerations(userId: string, projectId: string): Promise<boolean> {
  const stale = await selectStale(getDb(), userId, projectId);
  for (const g of stale) await failGeneration(userId, g.id, "timeout");
  return stale.length > 0;
}

/** Токены Gemini за генерацию → колонки tokens_in / tokens_out (для расчёта стоимости). */
function tokenColumns(tokens?: AiTokens) {
  return tokens ? { tokensIn: tokens.input, tokensOut: tokens.output } : {};
}

/** Текущий шаг — чтобы после перезагрузки страницы показать прогресс. */
export async function setGenerationStep(
  userId: string,
  generationId: string,
  step: GenerationStep,
  aiRequests: AiRequests = {},
) {
  await getDb()
    .update(generations)
    .set({ currentStep: step, aiRequests })
    .where(
      and(
        eq(generations.id, generationId),
        eq(generations.userId, userId),
        eq(generations.status, "running"),
      ),
    );
}

/**
 * Успех: новая версия сайта, проект «готов», генерация завершена — одной транзакцией.
 * Если генерация уже закрыта (например, признана зависшей и кредит вернули) — null.
 */
export async function completeGeneration(
  userId: string,
  generationId: string,
  site: Site,
  info: { reviewAttempts: number; requests?: AiRequests; tokens?: AiTokens },
): Promise<{ versionId: string; versionNumber: number } | null> {
  return getDb().transaction(async (tx) => {
    const [generation] = await tx
      .select({ projectId: generations.projectId })
      .from(generations)
      .where(
        and(
          eq(generations.id, generationId),
          eq(generations.userId, userId),
          eq(generations.status, "running"),
        ),
      )
      .for("update");
    if (!generation) return null;

    const [last] = await tx
      .select({ value: max(siteVersions.versionNumber) })
      .from(siteVersions)
      .where(eq(siteVersions.projectId, generation.projectId));
    const versionNumber = (last?.value ?? 0) + 1;

    const [version] = await tx
      .insert(siteVersions)
      .values({
        projectId: generation.projectId,
        userId,
        versionNumber,
        content: site,
        source: "generation",
        changedSectionIds: site.pages.flatMap((p) => p.sections.map((s) => s.id)),
      })
      .returning({ id: siteVersions.id });

    await tx
      .update(projects)
      .set({ currentVersionId: version!.id, status: "ready" })
      .where(and(eq(projects.id, generation.projectId), eq(projects.userId, userId)));

    await tx
      .update(generations)
      .set({
        status: "succeeded",
        finishedAt: new Date(),
        currentStep: null,
        reviewAttempts: info.reviewAttempts,
        ...(info.requests ? { aiRequests: info.requests } : {}),
        ...tokenColumns(info.tokens),
      })
      .where(eq(generations.id, generationId));

    return { versionId: version!.id, versionNumber };
  });
}

/** Ошибка: генерация закрывается, кредит возвращается в тот же «кошелёк» (ровно один раз). */
export async function failGeneration(
  userId: string,
  generationId: string,
  error: string,
  aiRequests?: AiRequests,
  tokens?: AiTokens,
) {
  await getDb().transaction((tx) => failInTx(tx, userId, generationId, error, aiRequests, tokens));
}

async function failInTx(
  tx: Tx,
  userId: string,
  generationId: string,
  error: string,
  aiRequests?: AiRequests,
  tokens?: AiTokens,
) {
  const [generation] = await tx
    .update(generations)
    .set({
      ...(aiRequests ? { aiRequests } : {}),
      ...tokenColumns(tokens),
      status: "failed",
      error: error.slice(0, 2000),
      finishedAt: new Date(),
      currentStep: null,
    })
    .where(
      and(
        eq(generations.id, generationId),
        eq(generations.userId, userId),
        eq(generations.status, "running"),
      ),
    )
    .returning({ projectId: generations.projectId, creditCharged: generations.creditCharged });
  if (!generation) return; // уже завершена

  if (generation.creditCharged) {
    const charges = await tx
      .select({ bucket: creditTransactions.bucket, reason: creditTransactions.reason })
      .from(creditTransactions)
      .where(
        and(
          eq(creditTransactions.generationId, generationId),
          eq(creditTransactions.userId, userId),
        ),
      );
    const charge = charges.find((c) => c.reason === "generation");
    const refunded = charges.some((c) => c.reason === "refund");
    if (charge && !refunded) {
      await tx
        .update(profiles)
        .set(
          charge.bucket === "plan"
            ? { planCredits: sql`${profiles.planCredits} + 1` }
            : { bonusCredits: sql`${profiles.bonusCredits} + 1` },
        )
        .where(eq(profiles.id, userId));
      await tx.insert(creditTransactions).values({
        userId,
        delta: 1,
        bucket: charge.bucket,
        reason: "refund",
        generationId,
      });
    }
  }

  // Проект без готовой версии — «ошибка», с версией — остаётся «готов».
  await tx
    .update(projects)
    .set({
      status: sql`case when ${projects.currentVersionId} is null then 'failed'::project_status else 'ready'::project_status end`,
    })
    .where(and(eq(projects.id, generation.projectId), eq(projects.userId, userId)));
}

/** Последняя генерация проекта (для показа прогресса после перезагрузки). */
export async function getLatestGeneration(userId: string, projectId: string) {
  const [row] = await getDb()
    .select({
      id: generations.id,
      status: generations.status,
      currentStep: generations.currentStep,
      aiRequests: generations.aiRequests,
      error: generations.error,
      startedAt: generations.startedAt,
    })
    .from(generations)
    .where(and(eq(generations.projectId, projectId), eq(generations.userId, userId)))
    .orderBy(desc(generations.startedAt))
    .limit(1);
  return row;
}

function isUniqueViolation(error: unknown, constraint: string) {
  const e = (error as { cause?: unknown })?.cause ?? error;
  return (
    typeof e === "object" &&
    e !== null &&
    (e as { code?: string }).code === "23505" &&
    (e as { constraint?: string }).constraint === constraint
  );
}
