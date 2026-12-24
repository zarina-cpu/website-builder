/**
 * Схема базы данных (Drizzle ORM) — по SPEC.md §1.
 *
 * Пользователи и сессии живут в схеме neon_auth (Neon Auth управляет ею сам —
 * туда ничего не добавляем). Связь: profiles.id = neon_auth.user.id (uuid).
 *
 * Изменили схему → `npm run db:generate` (SQL-миграция в drizzle/) → `npm run db:migrate`.
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

/**
 * Сколько бесплатных AI-генераций получает новый пользователь. С этапа 9 — 0: бесплатный тариф —
 * конструктор вручную, AI доступен на Pro и с пакетом кредитов. Кто успел получить кредиты
 * раньше, оставляет их.
 */
export const FREE_SIGNUP_CREDITS: number = 0;

// ---------- Перечисления ----------

export const localeEnum = pgEnum("locale", ["ru", "en", "uz", "uz-Cyrl"]);
export const planEnum = pgEnum("plan", ["free", "pro"]);
export const siteTypeEnum = pgEnum("site_type", ["landing", "business", "portfolio"]);
export const projectStatusEnum = pgEnum("project_status", [
  "draft",
  "generating",
  "ready",
  "failed",
]);
export const versionSourceEnum = pgEnum("version_source", [
  "generation",
  "chat_edit",
  "restore",
  "template",
  "manual",
]);
export const chatRoleEnum = pgEnum("chat_role", ["user", "assistant", "system"]);
export const chatActionEnum = pgEnum("chat_action", [
  "edit",
  "github_export",
  "answer",
  "rejected",
]);
export const generationKindEnum = pgEnum("generation_kind", ["site", "edit"]);
export const generationStatusEnum = pgEnum("generation_status", ["running", "succeeded", "failed"]);
export const agentStepEnum = pgEnum("agent_step", ["planner", "designer", "builder", "reviewer"]);
export const creditBucketEnum = pgEnum("credit_bucket", ["plan", "bonus"]);
export const creditReasonEnum = pgEnum("credit_reason", [
  "signup_bonus",
  "generation",
  "refund",
  "pack_purchase",
  "subscription_renewal",
  "subscription_reset",
  "chat_edit",
]);
export const paymentKindEnum = pgEnum("payment_kind", ["pack", "subscription"]);
export const integrationProviderEnum = pgEnum("integration_provider", ["github"]);

// ---------- Общие колонки ----------

const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/** Владелец строки. Каскадное удаление: удалили профиль — удалились его данные. */
const ownerId = () =>
  uuid()
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" });

// ---------- 1.1 Профили ----------

export const profiles = pgTable(
  "profiles",
  {
    id: uuid().primaryKey(), // = neon_auth.user.id
    email: text().notNull(),
    fullName: text(),
    locale: localeEnum().notNull().default("ru"),
    plan: planEnum().notNull().default("free"),
    planCredits: integer().notNull().default(0),
    bonusCredits: integer().notNull().default(FREE_SIGNUP_CREDITS),
    stripeCustomerId: text().unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("profiles_plan_credits_non_negative", sql`${t.planCredits} >= 0`),
    check("profiles_bonus_credits_non_negative", sql`${t.bonusCredits} >= 0`),
  ],
);

// ---------- 1.2 Проекты ----------

export const projects = pgTable(
  "projects",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: ownerId(),
    name: text().notNull(),
    siteType: siteTypeEnum().notNull(),
    brief: text().notNull(),
    locales: localeEnum().array().notNull(),
    defaultLocale: localeEnum().notNull(),
    currentVersionId: uuid().references((): AnyPgColumn => siteVersions.id, {
      onDelete: "set null",
    }),
    status: projectStatusEnum().notNull().default("draft"),
    thumbnailUrl: text(),
    githubRepoUrl: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: timestamp({ withTimezone: true }), // мягкое удаление
  },
  (t) => [index("projects_user_id_idx").on(t.userId, t.updatedAt.desc())],
);

// ---------- 1.3 Версии сайта (JSON-дерево) ----------

export const siteVersions = pgTable(
  "site_versions",
  {
    id: uuid().primaryKey().defaultRandom(),
    projectId: uuid()
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: ownerId(),
    versionNumber: integer().notNull(),
    content: jsonb().notNull(), // тип Site появится на шаге 3.1
    source: versionSourceEnum().notNull(),
    patch: jsonb(),
    changedSectionIds: text()
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    summary: text(),
    /** Для source = restore: номер версии, к которой вернулись. */
    restoredFromNumber: integer(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("site_versions_project_version_uq").on(t.projectId, t.versionNumber)],
);

// ---------- 1.4 Сообщения чата ----------

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: uuid().primaryKey().defaultRandom(),
    projectId: uuid()
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: ownerId(),
    role: chatRoleEnum().notNull(),
    content: text().notNull(),
    targetSectionId: text(),
    resultVersionId: uuid().references(() => siteVersions.id, { onDelete: "set null" }),
    action: chatActionEnum(),
    createdAt: createdAt(),
  },
  (t) => [index("chat_messages_project_idx").on(t.projectId, t.createdAt)],
);

// ---------- 1.5 Запуски агентов ----------

export const generations = pgTable(
  "generations",
  {
    id: uuid().primaryKey().defaultRandom(),
    projectId: uuid()
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: ownerId(),
    kind: generationKindEnum().notNull(),
    status: generationStatusEnum().notNull().default("running"),
    currentStep: agentStepEnum(),
    reviewAttempts: integer().notNull().default(0),
    error: text(),
    tokensIn: integer().notNull().default(0),
    tokensOut: integer().notNull().default(0),
    /** Запросы к Gemini по шагам: { planner: 1, designer: 1, reviewer: 1 }. */
    aiRequests: jsonb()
      .$type<Partial<Record<"planner" | "designer" | "builder" | "reviewer", number>>>()
      .notNull()
      .default({}),
    creditCharged: boolean().notNull().default(false),
    startedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    index("generations_project_idx").on(t.projectId, t.startedAt.desc()),
    // У проекта не может быть двух генераций одновременно (двойной клик, две вкладки).
    uniqueIndex("generations_project_running_uq")
      .on(t.projectId)
      .where(sql`${t.status} = 'running'`),
  ],
);

// ---------- 1.6 Кредиты и платежи ----------

/** Журнал изменений баланса — только добавление записей, без изменений и удаления. */
export const creditTransactions = pgTable(
  "credit_transactions",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: ownerId(),
    delta: integer().notNull(),
    bucket: creditBucketEnum().notNull(),
    reason: creditReasonEnum().notNull(),
    generationId: uuid().references(() => generations.id, { onDelete: "set null" }),
    stripeEventId: text(),
    createdAt: createdAt(),
  },
  (t) => [
    index("credit_transactions_user_idx").on(t.userId, t.createdAt.desc()),
    // Бонус за регистрацию — строго один раз на пользователя.
    uniqueIndex("credit_transactions_signup_bonus_uq")
      .on(t.userId)
      .where(sql`${t.reason} = 'signup_bonus'`),
    // Одно событие Stripe не может начислить дважды.
    uniqueIndex("credit_transactions_stripe_event_uq")
      .on(t.stripeEventId)
      .where(sql`${t.stripeEventId} is not null`),
  ],
);

export const subscriptions = pgTable("subscriptions", {
  id: text().primaryKey(), // Stripe subscription id
  userId: ownerId(),
  status: text().notNull(), // статус Stripe: active, past_due, canceled, ...
  priceId: text().notNull(),
  currentPeriodStart: timestamp({ withTimezone: true }).notNull(),
  currentPeriodEnd: timestamp({ withTimezone: true }).notNull(),
  cancelAtPeriodEnd: boolean().notNull().default(false),
  updatedAt: updatedAt(),
});

export const payments = pgTable(
  "payments",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: ownerId(),
    stripeCheckoutSessionId: text().unique(),
    stripeInvoiceId: text().unique(),
    kind: paymentKindEnum().notNull(),
    amount: integer().notNull(), // в центах
    currency: text().notNull(),
    status: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("payments_user_idx").on(t.userId, t.createdAt.desc())],
);

/** Обработанные события Stripe — идемпотентность webhook. */
export const stripeEvents = pgTable("stripe_events", {
  id: text().primaryKey(), // Stripe event.id
  type: text().notNull(),
  processedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

/** Счётчик бесплатных правок в чате за день (лимит Free 30 / Pro 300). */
export const dailyUsage = pgTable(
  "daily_usage",
  {
    userId: ownerId(),
    date: date().notNull(),
    chatEdits: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.date] })],
);

/**
 * Лимиты частоты запросов к API (ZIP, GitHub, оплата): счётчик в окне по ключу.
 * Хранится в базе, а не в памяти — на Vercel у каждого запроса может быть свой сервер.
 */
export const rateLimits = pgTable(
  "rate_limits",
  {
    userId: ownerId(),
    bucket: text().notNull(),
    windowStart: timestamp({ withTimezone: true }).notNull().defaultNow(),
    count: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.bucket] })],
);

/**
 * Подключённые сервисы (GitHub). Токен хранится зашифрованным (AES-256-GCM)
 * и никогда не уходит в браузер: в запросах для UI колонку не выбираем.
 */
export const integrations = pgTable(
  "integrations",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: ownerId(),
    provider: integrationProviderEnum().notNull(),
    accountLogin: text().notNull(),
    accessTokenEncrypted: text().notNull(),
    scopes: text()
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("integrations_user_provider_uq").on(t.userId, t.provider)],
);

// ---------- Типы ----------

export type Profile = typeof profiles.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type SiteVersion = typeof siteVersions.$inferSelect;
export type AppLocaleValue = (typeof localeEnum.enumValues)[number];
