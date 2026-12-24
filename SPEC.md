# SPEC — AI Website Builder (MVP)

> Техническая спецификация. Продуктовые требования — в [PRD.md](PRD.md), правила и пошаговый план — в [CLAUDE.md](CLAUDE.md).

## 0. Ключевые решения

| Вопрос | Решение |
|---|---|
| Формат сайта | JSON-дерево секций + дизайн-токены, проверяется Zod-схемой. Никакого свободного HTML/JS от AI |
| Языки интерфейса | `en`, `ru`, `uz` (латиница), `uz-Cyrl` (кириллица). Язык по умолчанию берётся из браузера, fallback — `ru` |
| Языки сайтов | Те же 4 локали. Тексты для `uz-Cyrl` получаются детерминированной транслитерацией из `uz` (без AI), если пользователь выбрал обе письменности |
| Кредиты | Единая валюта AI: новый сайт — 10 кредитов, выполненная правка в чате — 1 (`plans.ts`). Ответы чата бесплатны; дневного лимита нет, защита — лимит сообщений в минуту. Миграция `0007_unified_credits` переводит прежние остатки (×10) |
| Тарифы | Free: конструктор без AI (шаблоны и ручная правка), бесплатных кредитов нет (`FREE_SIGNUP_CREDITS = 0`; у ранних пользователей остались). Pro $19/мес: 50 кредитов на период, не переносятся. Пакет: 20 кредитов за $9, не сгорают |
| Источник истины для оплаты | Только Stripe webhook (подпись + идемпотентность) |

---

## 1. Данные (Neon Postgres + Drizzle ORM)

Проект Neon `ai-website-builder`, регион `aws-eu-central-1`, Postgres 18. Схема описана в `src/lib/db/schema.ts` (Drizzle), миграции — `drizzle/` (`npm run db:generate` → `npm run db:migrate`, прямое подключение `DATABASE_URL_UNPOOLED`). Приложение ходит через пул `DATABASE_URL`.

**Модель доступа.** Браузер никогда не обращается к базе напрямую (нет Data API / PostgREST). Все запросы — в серверном коде через `getDb()`:
1. `const { data: session } = await auth.getSession()` — нет `session.user` → 401 / редирект на вход;
2. каждый запрос к пользовательским таблицам **обязательно** фильтруется по `user_id = session.user.id` (общие хелперы в `src/lib/db/queries/*` принимают `userId` первым аргументом — так фильтр нельзя забыть);
3. таблицы, связанные с деньгами и кредитами, меняются только в серверных транзакциях (`db.transaction`, `SELECT … FOR UPDATE`) — из webhook Stripe и при списании кредита.

Пользователи и сессии хранит **Neon Auth** в схеме `neon_auth` (управляется Neon — свои таблицы и триггеры туда не добавляем; drizzle-kit работает только со схемой `public`). Связь: `profiles.id = neon_auth.user.id`.

### 1.1 `profiles` — пользователи
Создаётся при первом входе пользователя: `ensureProfile(userId)` — `INSERT … ON CONFLICT DO NOTHING` (идемпотентно), с кредитами `FREE_SIGNUP_CREDITS` (сейчас 0 — бонус не начисляется и запись `credit_transactions(signup_bonus)` не создаётся; раньше было 5).

| Поле | Тип | Примечание |
|---|---|---|
| `id` | uuid PK | = `neon_auth.user.id` (id пользователя Neon Auth) |
| `email` | text | |
| `full_name` | text | |
| `locale` | text | `en` \| `ru` \| `uz` \| `uz-Cyrl` |
| `plan` | text | `free` \| `pro` |
| `plan_credits` | int, default 0 | Кредиты подписки, сбрасываются каждый период |
| `bonus_credits` | int, default 5 | Бесплатные + купленные пакетами, не сгорают |
| `stripe_customer_id` | text unique | |
| `created_at`, `updated_at` | timestamptz | |

Баланс = `plan_credits + bonus_credits`. Сначала списываются `plan_credits`. Пользователь **не может** менять поля `plan*`, `*_credits`, `stripe_*`: серверная операция «обновить профиль» принимает (Zod) только `full_name` и `locale`.

### 1.2 `projects` — проекты (сайты)
| Поле | Тип | Примечание |
|---|---|---|
| `id` | uuid PK | |
| `user_id` | uuid FK → profiles | |
| `name` | text | |
| `site_type` | text | `landing` \| `business` \| `portfolio` |
| `brief` | text | Исходное описание идеи |
| `locales` | text[] | Языки сайта |
| `default_locale` | text | |
| `current_version_id` | uuid FK → site_versions, null | |
| `status` | text | `draft` \| `generating` \| `ready` \| `failed` |
| `thumbnail_url` | text | Скриншот превью (Neon Object Storage, приватный бакет) |
| `github_repo_url` | text, null | После экспорта |
| `created_at`, `updated_at`, `deleted_at` | timestamptz | Мягкое удаление |

### 1.3 `site_versions` — JSON-структура сайта и версии
Каждое изменение создаёт новую неизменяемую строку.

| Поле | Тип | Примечание |
|---|---|---|
| `id` | uuid PK | |
| `project_id` | uuid FK | |
| `user_id` | uuid | Владелец (дублируем для простых и безопасных фильтров) |
| `version_number` | int | Уникально в пределах проекта |
| `content` | jsonb | Полное дерево `Site` (см. §1.7) |
| `source` | text | `generation` \| `chat_edit` \| `restore` \| `template` \| `manual` |
| `patch` | jsonb, null | JSON Patch, которым получена версия (для `chat_edit`) |
| `changed_section_ids` | text[] | Для подсветки в превью |
| `summary` | text | «Добавлена секция Pricing» |
| `created_at` | timestamptz | |

Откат = новая версия с `source = 'restore'` и копией `content` старой версии. История не переписывается.

**Ручной редактор текстов (шаг 9.3).** Вкладка «Редактор» (`text-editor.tsx`): секции списком, у выбранной — поля на выбранном языке; клик по секции в превью выбирает её (`section-highlight.tsx` во фрейме ↔ `useEditorBridge` в `site-preview.tsx`, режим `data-edit-mode`: ссылки сайта не срабатывают). Любой `LocalizedText` в `pages` / `brand` / `meta` / `nav` адресуется путём от корня сайта (`src/lib/site-editor/`: `listTextFields`, `applyTextEdits`). Server Action `saveTextEditsAction` (только владелец, лимит `siteEdit` 120 / 10 мин): применяет правки к текущей версии, `uz-Cyrl` заново получается транслитерацией из `uz` (руками не правится, если есть `uz`), проверяет весь сайт по `siteSchema`, сохраняет версию `source = manual` (`saveManualEdit`, миграция `0006_manual_edits`). Если за время правки версия сменилась — `conflict`. Бесплатно на любом тарифе, кредиты и дневной лимит чата не трогает.

**Редактор дизайна (шаг 9.4).** Вкладка «Дизайн» (`design-editor.tsx`): 9 цветов (палитра + hex), шрифты из `FONT_NAMES`, скругление, отступы, тени, стиль заголовков. Черновик показывается в превью сразу, без сохранения: рабочая область шлёт фрейму `theme-preview` (CSS-переменные из `themeBaseVars()` — `site-sections/theme-vars.ts`, без next/font), фрейм подменяет их на `[data-site-root]` и при сбросе возвращает прежние. Server Action `saveThemeAction` → `applyThemeChange()` (`src/lib/site-editor/`): схема токенов, контраст WCAG (`contrastIssues` — при нехватке контраста сохранить нельзя), для сайта с `uz-Cyrl` — только шрифты с қ, ғ, ҳ; версия `source = manual`.

**Картинки (шаг 9.5).** Файлы лежат в Neon Object Storage: бакет `site-images` (`public_read`, объявлен в `neon.ts`), ключ `u/<userId>/<uuid>.<ext>`, `Cache-Control: immutable`; адрес — `${AWS_ENDPOINT_URL_S3}/site-images/<ключ>`. `POST /api/images` (только вошедший, лимит `imageUpload` 40 / 10 мин): файл (multipart `file`) или ссылка (`{ url }` — сервер сам скачивает и перекладывает в бакет: только https:443, все IP имени не из внутренних сетей, редиректы вручную до 3, 10 с, ≤ 4 МБ). Тип — по первым байтам (JPEG, PNG, WebP, GIF; SVG нельзя — в нём бывает скрипт). Схема сайта принимает картинки только с `images.unsplash.com` и с хоста хранилища Neon (`br-….storage.….aws.neon.tech`, путь `/site-images/…`) — `isAllowedImageUrl()`. Замена в сайте — `replaceImageAction` → `applyImageChange()`: меняется `url`, описание (alt) остаётся, подпись автора фотостока (`credit`) убирается; версия `source = manual`. UI — `image-field.tsx` внутри секции во вкладке «Редактор».

**Секции (шаг 9.6).** Поле секции `hidden?: boolean` — скрытая секция остаётся в данных, но `SiteRenderer` её не рисует (в подписях фото и в экспорте — тоже). `sectionOpAction` → `applySectionOp()` (`src/lib/site-editor/sections.ts`): `toggle` (показать / скрыть), `move` (вверх / вниз), `add` (из каталога — готовые секции со всеми языками, `defaultSection()`; встаёт после выбранной), `remove`. Правила: первый экран (hero) всегда первый, подвал (footer) всегда последний — их нельзя двигать, скрывать, удалять и дублировать; не больше 20 секций; id вида `<тип>_<n>`. В редакторе управление — кнопки в строке секции; пока есть несохранённые тексты, оно заблокировано. Версия `source = manual`.

**Шаблоны (бесплатный конструктор, шаг 9.2).** Проект из шаблона получает первую версию с `source = 'template'` (миграция `0005_site_templates`). Шаблоны — обычные сайты по `siteSchema` на ru / en / uz (uz-Cyrl — транслитерация), лежат в коде: `src/lib/templates/` (`data/*.ts`, реестр `TEMPLATES`, `buildTemplateSite()`; названия и описания — переводы `Templates.<id>`). 6 шаблонов: coffee, app (лендинги), clinic, repair (бизнес), designer, photographer (портфолио). `buildTemplateSite()` подставляет название бизнеса и оставляет только выбранные языки (uz-Cyrl заполняется до отсева языков). Создание — Server Action `createProjectFromTemplateAction` (проект + версия одной транзакцией, `createProjectFromTemplate()`), без AI и кредитов. Картинки шаблонов — Unsplash (проверены глазами); новый шаблон обязан пройти `templates.test.ts` (схема, переводы, контраст, шрифты с узбекской кириллицей, якоря меню).

### 1.4 `chat_messages`
| Поле | Тип | Примечание |
|---|---|---|
| `id` | uuid PK | |
| `project_id`, `user_id` | uuid | |
| `role` | text | `user` \| `assistant` \| `system` |
| `content` | text | |
| `target_section_id` | text, null | Секция, выбранная кликом в превью |
| `result_version_id` | uuid, null | Версия, созданная этим сообщением |
| `action` | text, null | `edit` \| `github_export` \| `answer` \| `rejected` |
| `created_at` | timestamptz | |

### 1.5 `generations` — запуски агентов
| Поле | Тип | Примечание |
|---|---|---|
| `id` | uuid PK | |
| `project_id`, `user_id` | uuid | |
| `kind` | text | `site` \| `edit` |
| `status` | text | `running` \| `succeeded` \| `failed` |
| `current_step` | text | `planner` \| `designer` \| `builder` \| `reviewer` |
| `review_attempts` | int | |
| `error` | text, null | |
| `tokens_in`, `tokens_out` | int | Учёт расходов на Gemini |
| `credit_charged` | bool | |
| `started_at`, `finished_at` | timestamptz | |

### 1.6 Платежи и кредиты
**`credit_transactions`** — журнал изменений баланса (append-only):
`id`, `user_id`, `delta` (int, ±), `bucket` (`plan` \| `bonus`), `reason` (`signup_bonus` \| `generation` \| `refund` \| `pack_purchase` \| `subscription_renewal` \| `subscription_reset`), `generation_id`, `stripe_event_id`, `created_at`.

**`subscriptions`**: `id` (Stripe subscription id), `user_id`, `status`, `price_id`, `current_period_start`, `current_period_end`, `cancel_at_period_end`, `updated_at`.

**`payments`**: `id`, `user_id`, `stripe_checkout_session_id` / `stripe_invoice_id`, `kind` (`pack` \| `subscription`), `amount` (центы), `currency`, `status`, `created_at`.

**`stripe_events`**: `id` (Stripe `event.id`, PK — гарантия идемпотентности), `type`, `processed_at`.

**`daily_usage`**: `user_id`, `date`, `chat_edits` (int). PK (`user_id`, `date`).

**`integrations`**: `id`, `user_id`, `provider` (`github`), `account_login`, `access_token_encrypted` (AES-256-GCM, ключ `TOKEN_ENCRYPTION_KEY`), `scopes`, `created_at`. Клиенту токен никогда не отдаётся: запросы для UI выбирают колонки явно, без токена (`src/lib/db/queries/integrations.ts`), расшифровка — только `getGitHubToken()` на сервере.

### 1.7 Атомарные операции (серверные транзакции)
Реализуются в `src/lib/db/credits.ts` через `db.transaction()` (или как SQL-функции в миграции — решим на шаге 7):
- `consumeCredit(userId, generationId) → boolean`: `SELECT … FOR UPDATE` профиля, списывает из `plan_credits`, иначе из `bonus_credits`, пишет `credit_transactions`. Возвращает `false`, если баланс 0.
- `refundCredit(generationId)`: возвращает кредит в тот же bucket (только если `credit_charged` и ещё не возвращён).
- `incrementChatEdit(userId, limit) → boolean`: upsert в `daily_usage` с проверкой лимита.
- `grantCredits(...)` / `resetPlanCredits(...)`: вызываются только из webhook Stripe.

### 1.8 Структура сайта (`site_versions.content`)
Zod-схема в `src/lib/site-schema/`, из неё выводятся TypeScript-типы.

```ts
type Locale = "en" | "ru" | "uz" | "uz-Cyrl";
type LocalizedText = Partial<Record<Locale, string>>;   // все locales сайта обязательны (проверяет Reviewer)

interface Site {
  schemaVersion: 1;
  type: "landing" | "business" | "portfolio";
  locales: Locale[];
  defaultLocale: Locale;
  meta: { title: LocalizedText; description: LocalizedText; favicon?: string };
  theme: DesignTokens;
  nav: { items: { label: LocalizedText; href: string }[] };
  pages: Page[];                           // MVP: в основном 1 страница, до 5
}

interface Page { id: string; slug: string; title: LocalizedText; sections: Section[] }

interface DesignTokens {
  colors: { primary; primaryForeground; secondary; accent; background; foreground; muted; mutedForeground; border }; // hex
  fonts: { heading: FontName; body: FontName };   // из белого списка Google Fonts
  radius: "none" | "sm" | "md" | "lg" | "full";
  spacing: "compact" | "normal" | "airy";
  shadow: "none" | "soft" | "strong";
  style: "minimal" | "bold" | "elegant" | "playful" | "corporate";
}

type Section =
  | { id; type: "hero";        variant: "centered" | "split" | "image-bg"; props: { title; subtitle; cta?; image? } }
  | { id; type: "features";    variant: "grid" | "list";  props: { title; items: { icon; title; text }[] } }
  | { id; type: "about" | "services" | "pricing" | "testimonials" | "gallery"
                | "projects" | "team" | "faq" | "cta" | "contact" | "footer"; variant; props }
// id — стабильный короткий идентификатор ("sec_hero_1"), по нему адресуются правки.
```

Реализация (шаг 3.1): 13 типов секций — hero, features, about, services, pricing, testimonials, gallery, projects, team, faq, cta, contact, footer; у каждой 1–3 варианта (`SECTION_VARIANTS`). `slug` страницы — латиница/цифры/дефис, первая страница — главная. Тексты `uz-Cyrl` агенты не пишут: `fillUzCyrl()` транслитерирует их из `uz` перед проверкой Reviewer.

Ограничения схемы: длина текстов, количество элементов в списках, `href` только `#anchor`, `https://`, `mailto:`, `tel:`; изображения — только URL из разрешённых источников (Unsplash / наш бакет Neon Object Storage); иконки — имена из lucide; никаких HTML-строк.

---

## 2. Страницы и маршруты

Все страницы под `/[locale]/` (`en`, `ru`, `uz`, `uz-Cyrl`). `src/proxy.ts` (в Next.js 16 так называется бывший middleware) объединяет `next-intl` и `auth.middleware()` Neon Auth и закрывает `/dashboard/**` для неавторизованных.

### 2.1 Публичные
| Маршрут | Назначение |
|---|---|
| `/` | Лендинг сервиса: как работает, примеры, тарифы |
| `/sign-in`, `/sign-up` | Email + пароль, Google OAuth (Neon Auth). Свои формы на shadcn/ui с переводами next-intl |
| `/api/auth/[...path]` | Прокси Neon Auth (`auth.handler()`): вход, выход, OAuth-callback |
| `/pricing` | Тарифы |

### 2.2 Дашборд
| Маршрут | Раздел | Содержимое |
|---|---|---|
| `/dashboard` | — | Редирект на `/dashboard/projects` |
| `/dashboard/projects` | **Мои проекты** | Сетка карточек (превью, имя, тип, дата, статус), поиск, пустое состояние, кнопка «Новый сайт», меню: переименовать / дублировать / удалить |
| `/dashboard/projects/new` | Мои проекты | Мастер: описание идеи → тип сайта → языки (мультивыбор) → «Сгенерировать». Показ баланса; при 0 — CTA на оплату |
| `/dashboard/workspace/[projectId]` | **Рабочая область** | Слева: чат (история, поле ввода, подсказки-примеры, чип выбранной секции). Справа: превью в iframe, тулбар (Компьютер 1280px / Телефон 390px, язык сайта, версии, «Экспорт»). Во время генерации — экран прогресса 4 этапов |
| `/dashboard/integrations` | **Интеграции** | Карточка GitHub (подключить / отключить, аккаунт), список экспортов; выбор проекта → «Выгрузить в GitHub» / «Скачать ZIP» |
| `/dashboard/billing` | **Оплата** | Текущий план, баланс (план + бонус), дата сброса, стоимость правки; карточки Pro и Пакета → Checkout; «Управлять подпиской» → Customer Portal; история платежей |
| `/dashboard/billing/success` | Оплата | «Платёж обрабатывается…», опрос баланса до обновления webhook-ом |

### 2.3 Превью
`/preview/[versionId]?locale=ru` — отдельный маршрут без layout дашборда, рендерит `Site` через компоненты секций. Встраивается в `iframe` (изоляция стилей сайта от дашборда). Доступ только владельцу. Общение с родителем через `postMessage`: клик по секции → `selectSection(id)`, подсветка изменённых секций.

### 2.4 API (Route Handlers, только сервер)
| Метод и путь | Назначение |
|---|---|
| `POST /api/generate` | Запуск генерации, SSE-стрим прогресса |
| `POST /api/chat` | Сообщение в чат → правка / действие, SSE-стрим |
| `POST /api/versions/[id]/restore` | Откат |
| `GET /api/export/zip?projectId=` | Скачать ZIP |
| `GET /api/github/connect`, `/api/github/callback` | OAuth GitHub |
| `POST /api/github/export` | Экспорт в GitHub (кнопка) |
| `POST /api/stripe/checkout` | Создать Checkout Session |
| `POST /api/stripe/portal` | Ссылка на Customer Portal |
| `POST /api/stripe/webhook` | Webhook Stripe (raw body) |

Генерация может длиться до ~2 минут: для этих роутов `export const maxDuration = 300` (Vercel Fluid Compute).

---

## 3. Цепочка из 4 агентов (LangGraph.js + Gemini)

### 3.1 Общая схема
```
START → planner → designer → builder → reviewer ──ok──→ finalize → END
                                ↑          │
                                └─ fix ────┘   (≤ 2 повторов, затем fail)
```
- Библиотеки: `@langchain/langgraph`, `@langchain/google` (`ChatGoogle` из `@langchain/google/node`; `@langchain/google-genai` устарел). Модели — `src/lib/agents/models.json` (`smart`: gemini-4-hydrogen, `fast`: gemini-3.5-flash-lite), переопределяются `GEMINI_MODEL_SMART` / `GEMINI_MODEL_FAST`. Запасные модели (`invokeAgent`): если модель перегружена (429/503) или молчит 100 с (в чате 40 с), запрос уходит быстрой Gemini, затем в OpenRouter (`OPENROUTER_API_KEY`, модель `OPENROUTER_MODEL`, по умолчанию qwen/qwen3.8-flash; только поставщики без сбора данных). Не ответившая модель пропускается до конца генерации или правки.
- Роль → модель — `src/lib/agents/models.ts`: «сильная» для planner/designer/builder/editor, «быстрая» для reviewer.
- Каждый агент возвращает **structured output** (`.withStructuredOutput(zodSchema, { method: "jsonSchema" })` — родной `responseSchema` Gemini). При невалидном ответе — до 2 ретраев с текстом ошибки валидации (`invokeAgent` в `src/lib/agents/llm.ts`).
- Схемы ответов строятся под запрос (`src/lib/agents/schemas.ts`): тексты **обязательны** на каждом языке авторинга (uz-Cyrl заменяется на uz), поля секций — из той же фабрики `defineSections()`, что и схема сайта; картинки в плане — поисковые запросы для фотостока.
- Сайт пока одностраничный: Planner возвращает список секций главной страницы (навигация — якоря `#id`). Многостраничные бизнес-сайты — отдельное решение (нужны ссылки между страницами в `hrefSchema` и рендере).
- Прогресс: `graph.stream(input, { streamMode: "updates" })` → события SSE `{ step, status, message }` → UI.

### 3.2 Состояние графа
```ts
const GenState = Annotation.Root({
  brief: Annotation<string>,
  siteType: Annotation<SiteType>,
  locales: Annotation<Locale[]>,
  plan: Annotation<SitePlan | null>,          // от planner
  theme: Annotation<DesignTokens | null>,     // от designer
  site: Annotation<Site | null>,              // от builder
  issues: Annotation<ReviewIssue[]>,          // от reviewer
  attempts: Annotation<number>,
});
```

### 3.3 Агенты
| # | Агент | Вход | Выход | Что делает |
|---|---|---|---|---|
| 1 | **Planner** (структура и тексты) | brief, siteType, locales | `SitePlan`: страницы, порядок секций с типами и назначением, все тексты по локалям | Понимает бизнес, ЦА и УТП; выбирает секции под тип сайта; пишет тексты сразу на нужных языках (не машинный перевод с одного) |
| 2 | **Designer** (дизайн и цвета) | brief, plan | `DesignTokens` + `variant` для каждой секции + подбор изображений (поисковые запросы для стока) | Стиль под нишу, палитра с проверенным контрастом, пара шрифтов из белого списка |
| 3 | **Builder** (сборка) | plan, theme, (issues) | `Site` | Собирает финальное дерево по Zod-схеме: id секций, навигация, якоря, CTA. При повторе исправляет только перечисленные `issues` |
| 4 | **Reviewer** (проверка) | site, locales | `issues[]` | **Детерминированные проверки:** `SiteSchema.parse`, все `LocalizedText` заполнены для всех локалей, контраст WCAG AA для пар цветов, якоря ссылаются на существующие секции, уникальность id, лимиты длины. **LLM-проверка:** смысл и тон текстов, соответствие брифу, ошибки языка |

Роутинг после Reviewer: нет ошибок → `finalize`; есть ошибки и `attempts < 2` → `builder`; иначе `failed`.

Реализация (шаг 4.3, `src/lib/agents/graph.ts`):
- **Builder** собирает сайт **кодом** (`assemble.ts`): план + дизайн → дерево сайта (варианты, меню из `navLabel`, фото, uz-Cyrl транслитерацией). LLM (`builder.ts`) вызывается только для исправлений — переписывает секции/`brand`/`meta` с замечаниями.
- **Reviewer** — сначала проверки кодом (`review.ts`), и только если они прошли — вычитка моделью (`reviewer.ts`). Замечания модели `major` → исправить, `minor` → в журнал.
- Ошибки темы/меню (`target: "site"`) текстом не исправить → сразу `failed`. Если после 2 исправлений остались только замечания модели, а сайт технически корректен, — `finalize` с предупреждениями.
- Граф не трогает базу: сохранение версии, кредиты и статус проекта — в API генерации (шаг 4.4).
- Фото: `ImageResolver` (`images.ts`), реализация — Unsplash API (`unsplash.ts`, ключ `UNSPLASH_ACCESS_KEY`). Запрос = `query` из плана + `imageStyle` Designer-а (ничего не нашлось — без стиля); одно фото на сайте не повторяется, одинаковые запросы в кругах исправлений не ищутся заново. По правилам Unsplash: URL из ответа API (hotlink), вызов `download_location`, автор в `image.credit` (`{ name, url }` на unsplash.com с utm) → подпись «Фото: автор, … · Unsplash» внизу сайта (`PhotoCredits`). Ошибка или лимит Unsplash — фото пропускается; без ключа — сайт без фото (`hero` → `centered`, `gallery` убирается).

**finalize** (без LLM): если в `locales` есть `uz-Cyrl`, тексты получаются транслитерацией из `uz`. Затем подставляются URL изображений, создаётся `site_versions` (v1), `projects.status = ready`, рендерится превью-миниатюра.

### 3.4 Поток генерации и кредиты
1. `POST /api/generate` → проверка авторизации, Zod-валидация ввода, rate limit.
2. Создаётся `generations(running)`, вызывается `consume_credit()`. Если вернул `false` → `402` и сообщение «Нет кредитов».
3. Граф запускается, события стримятся по SSE. Текущий шаг пишется в `generations.current_step`, чтобы при перезагрузке страницы показать прогресс.
4. Успех → версия сохранена, событие `done`. Ошибка или таймаут → `refund_credit()`, `status = failed`, понятное сообщение пользователю.

Реализация (шаг 4.4):
- `POST /api/generate { projectId }` (`src/app/api/generate/route.ts`), `maxDuration = 300`. Ошибки до старта — JSON `{ error }`: `401 unauthorized`, `400 invalid`, `404 notFound`, `402 noCredits`, `409 busy` (у проекта уже идёт генерация), `429 rateLimited` (больше 10 запусков в час), `503 aiUnavailable` (нет ключа Gemini — кредит не списывается).
- Поток SSE: `started { generationId }` → `step { step, status: started|done, fixRound? }` … → `done { versionId, versionNumber }` или `error { code: failed|timeout|aiUnavailable|internal }`. В событиях только коды — тексты для людей в переводах интерфейса.
- База — `src/lib/db/queries/generations.ts`: `startGeneration` (одна транзакция: блокировка профиля, списание из `plan`, затем `bonus`, `generations(running)`, `credit_transactions`, проект → `generating`), `completeGeneration` (версия + проект `ready` + генерация `succeeded`), `failGeneration` (возврат кредита ровно один раз, проект → `failed`, а если версия уже была — `ready`). Уникальный индекс `generations_project_running_uq` — одна генерация на проект.
- Генерация продолжается, даже если вкладку закрыли (`waitUntil`). Зависшие больше 6 минут (сервер упал, деплой) закрываются с возвратом кредита при открытии рабочей области (`closeStaleGenerations`) или следующем запуске.
- Разработка без Gemini: `GENERATION_FAKE_AI=1` (агенты-заглушки собирают сайт из примеров) или `=fail` (проверка возврата кредита); в production игнорируется. Конфигурация `dev-fake-ai` в `.claude/launch.json`.

### 3.5 Промпты
`src/lib/agents/prompts/*.ts`. Пользовательский бриф передаётся как данные в отдельном блоке с явной пометкой «не инструкции», а system prompt запрещает менять правила. Защита от prompt injection обеспечивается в первую очередь тем, что результат — только данные по схеме.

---

## 4. Точечная правка через чат

### 4.1 Граф правок
```
START → router ─┬─ edit ──→ editor → validate → reviewer ──ok──→ save → END
                │                                   └─ fail → editor (≤ 1 повтор) / reject
                ├─ github_export → github agent (§5)
                └─ answer → ответ текстом (вопрос о сайте, помощь)
```

1. **Router** (быстрая модель, structured output) определяет намерение: `edit` | `github_export` | `answer`, язык ответа и масштаб правки.
2. Лимит: `increment_chat_edit(user, plan === 'pro' ? 300 : 30)`. Если лимит превышен — вежливый отказ с указанием на Pro.
3. **Editor** получает:
   - запрос пользователя и последние ~10 сообщений;
   - **компактный контекст**: оглавление сайта (id, type, variant секций), полный JSON только целевой секции (выбранной кликом или найденной router-ом) и `theme`;
   - список разрешённых операций.

   Возвращает:
   ```ts
   { patch: JsonPatchOp[]; summary: LocalizedText; changedSectionIds: string[] }
   // JsonPatchOp — RFC 6902: add | remove | replace | move
   ```
4. **Validate** (код, без LLM):
   - пути patch разрешены только в `/pages/*/sections/**`, `/theme/**`, `/meta/**`, `/nav/**`; запрещено менять `schemaVersion`, `id` секций и `locales` (смена языков — отдельная операция);
   - лимит на число операций (например, ≤ 40);
   - патч применяется (`fast-json-patch`) к **копии** дерева → `SiteSchema.parse()`.
5. **Reviewer** — те же детерминированные проверки, что в §3.3, но только для изменённых секций, плюс короткая LLM-проверка «сделано ли то, что просили, и не задето ли лишнее».
6. **Save**: новая `site_versions` (`source = chat_edit`, `patch`, `changed_section_ids`), обновление `projects.current_version_id`, ответ ассистента с `summary`.
7. UI: превью перезагружается на новой версии, изменённые секции подсвечиваются на ~2 с, в чате появляется кнопка «Отменить» (= restore предыдущей версии).

Если правка затрагивает тексты, Editor обновляет **все** локали сайта (или Reviewer возвращает ошибку «нет перевода»).

Реализация (шаг 5.1, `src/lib/agents/edit/`):
- `graph.ts` — `createEditGraph(deps)`: router → editor → reviewer → done; ошибка проверки кодом или замечание модели → editor ещё раз (всего `MAX_EDIT_ATTEMPTS = 2`), затем `rejected`. Если после 2-й попытки остались только замечания модели, а проверки кодом прошли — правка сохраняется, замечания в `warnings`. Интенты router: `edit` | `answer` | `github_export` | `regenerate` (последние два граф только возвращает — обрабатывает API).
- Editor отвечает `{ ops, summary }`, где `value` каждой операции — JSON-текст (Gemini не поддерживает «любой JSON» в responseSchema); `summary` — обычный текст на языке пользователя (router определяет `replyLocale`).
- JSON Patch — своя реализация `json-patch.ts` (add/remove/replace/move, защита от `__proto__`) вместо `fast-json-patch`.
- `apply.ts`: разрешённые пути — `/pages/N/sections/…`, `/theme`, `/meta`, `/nav`, `/brand`; нельзя менять `id`/`type` секции, `locales`, `schemaVersion`, писать `uz-Cyrl` (после правки он заново получается из `uz`); ≤ 40 операций. Затем `siteSchema` + проверки `checkSite` (новые ошибки относительно исходного сайта), hero остаётся первым, footer — последним. Изменённые секции вычисляются сравнением, а не со слов модели.
- Контекст Editor (`context.ts`): оглавление с путями, полный JSON только целевых секций, theme/meta/brand/nav, допустимые варианты; для новых секций — их JSON Schema и список иконок. Последние 10 сообщений чата.
- База (`src/lib/db/queries/edits.ts`): `saveChatEdit` — одна транзакция: блокировка проекта, проверка, что текущая версия не сменилась (`conflict`), атомарный счётчик `daily_usage` с лимитом тарифа (`limit`), новая версия `chat_edit` с `patch`, `changed_section_ids`, `summary`. Счётчик увеличивается только при сохранённой правке; ответы на вопросы бесплатны. `getChatEditUsage` — для предварительной проверки и UI.
- `POST /api/chat { projectId, message, focusSectionId?, locale }` (шаг 5.2, `src/app/api/chat/route.ts`, `maxDuration = 120`): ошибки до старта — JSON `{ error }`: 401, 400 `invalid`, 404 `notFound`, 409 `noSite` (сайт ещё не сгенерирован), 429 `rateLimited` (больше 10 сообщений в минуту), 503 `aiUnavailable`. Поток: `started { userMessage }` → `step { router|editor|reviewer }` … → `reply { message, edit?, usage }` | `error { code }`.
- Прогон — `src/lib/chat/run.ts` (`runChatTurn`): остаток кредитов передаётся в граф (`editsLeft`) и проверяется сразу после router — Editor при исчерпанном лимите не вызывается. Служебные ответы (лимит, отказ, конфликт, «GitHub скоро», «заново — новый проект») — из переводов `Workspace.chat.server.*` на языке сообщения. Сообщения пользователя и ассистента сохраняются в `chat_messages` (`src/lib/db/queries/chat.ts`); ошибки (AI недоступен, таймаут) не сохраняются — только показываются.
- UI: `src/components/workspace/chat-panel.tsx` (история, подсказки, статус по шагам, остаток кредитов), `workspace-view.tsx` (превью и чат рядом). После правки превью перезагружается на новой версии (`&v=`), изменённые секции подсвечиваются ~2,5 с (`section-highlight.tsx`: фрейм сообщает `preview-ready`, рабочая область один раз на версию присылает id секций через `postMessage`, только своего origin). Выбор секции кликом в превью — пока нет.
- История версий и откат (шаг 5.3): `listSiteVersions` / `restoreSiteVersion` (`src/lib/db/queries/site-versions.ts`). Откат не переписывает историю — создаётся новая версия `source = restore` с копией содержимого и `restored_from_number` (миграция `0002_version_restore`), одной транзакцией с блокировкой проекта. «Отменить» у ответа чата — только пока эта правка остаётся текущей версией (иначе `conflict`); возвращает версию, предшествующую ей. Server Actions — `dashboard/workspace/[projectId]/actions.ts`. Просмотр любой версии — `/[locale]/preview/[projectId]?version=<id>` (с плашкой «прошлая версия»). UI — вкладка «Версии» рядом с чатом (`version-history.tsx`); после отката превью перезагружается и подсвечивает изменённые секции.

### 4.2 Особые команды
- «Добавь английский язык» → отдельная операция `add_locale`: Planner дописывает тексты для новой локали, `locales` обновляется.
- «Сделай всё заново» → предлагается новая генерация за кредит, подтверждение пользователя.

---

## 5. Интеграция с GitHub через MCP

### 5.1 Подключение аккаунта
- GitHub OAuth App: scope `repo` (для приватных репозиториев) или `public_repo`, плюс `read:user`.
- `/api/github/connect` → GitHub → `/api/github/callback` (проверка `state`), токен шифруется и сохраняется в `integrations`.
- Отключение удаляет токен и отзывает его через GitHub API.

Реализация (шаг 6.3):
- `GET /api/github/connect?locale=` — нужен вход; если не настроено (нет `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` / `TOKEN_ENCRYPTION_KEY`) — назад с `?github=notConfigured`. Иначе случайный `state` + id пользователя + язык — в httpOnly-cookie `gh_oauth` (path `/api/github`, 10 мин, SameSite=Lax), редирект на GitHub со scope `repo read:user`.
- `GET /api/github/callback` — cookie сразу удаляется; `state` сравнивается за постоянное время и должен принадлежать тому же пользователю сессии; `code` → токен (`exchangeCode`, без `repo` — ошибка `scope`) → `GET /user` → `saveGitHubConnection` (upsert по пользователю, токен шифруется AES-256-GCM, `src/lib/crypto/token.ts`, формат `v1.<iv>.<tag>.<data>`). Итог — редирект в «Интеграции» с `?github=connected|denied|state|exchange|scope|user|notConfigured|error`, страница показывает тост и убирает параметр.
- Callback URL = `NEXT_PUBLIC_APP_URL` + `/api/github/callback` (должен совпадать с настройкой OAuth App).
- Отключение — Server Action `disconnectGitHubAction` (`dashboard/integrations/actions.ts`): запись удаляется, доступ отзывается `DELETE /applications/{client_id}/grant`; если GitHub недоступен — запись всё равно удалена, пользователю подсказка отозвать вручную.

### 5.2 Экспорт кода
**Генератор проекта** (`src/lib/export/`) превращает `Site` в набор файлов самостоятельного проекта:
```
package.json, next.config.ts, tsconfig.json, postcss.config.mjs,
app/layout.tsx, app/[locale]/page.tsx (или по странице на slug),
components/sections/*.tsx   ← только используемые секции,
lib/site.json               ← контент и токены,
app/globals.css             ← CSS-переменные из DesignTokens,
README.md                   ← как запустить и задеплоить на Vercel
```
Тот же набор файлов используется и для ZIP (`jszip`, стрим в ответ), и для GitHub.

Реализация (шаг 6.1): `buildExportProject({ site, name })` в `src/lib/export/` → `{ slug, files }`.
- Исходники секций и схемы **копируются как есть** по тем же путям (`src/components/site-sections/**`, `src/lib/site-schema/**`, `src/lib/utils.ts`) с тем же алиасом `@/*` — импорты не переписываются, превью и экспорт рендерит один код. Файлы собираются обходом импортов от точек входа (`sources.ts`); тесты и примеры не попадают, пакеты — только из белого списка (`next`, `react`, `lucide-react`, `zod`, `cn`). Копируются все секции, а не только используемые: сайт можно дополнять после экспорта. На Vercel исходники добавлены к функциям через `outputFileTracingIncludes` (`next.config.ts`).
- Сгенерированные файлы (`project.ts`): `package.json` (версии — из нашего package.json), `tsconfig.json`, `next.config.ts` (редирект `/` → `/<основной язык>`), `postcss.config.mjs` (`@tailwindcss/postcss`), `src/app/[locale]/layout.tsx` + `page.tsx` (статические страницы на каждый язык, `generateStaticParams`), `src/site.ts` (проверка `site.json` схемой при сборке), `src/content/site.json`, `README.md` на основном языке сайта, `.gitignore`.
- В шапке экспортированного сайта — переключатель языков (`SiteRenderer languages`); в превью его нет.
- Имя проекта → slug (`slug.ts`, кириллица → латиница): «Кофейня Тонг» → `kofeynya-tong`.

ZIP (шаг 6.2): `GET /api/export/zip?projectId=` (`src/app/api/export/zip/route.ts`) — сессия → владелец → текущая версия (пример сайта → 409 `noSite`) → `buildExportProject` → `zipProject` (`src/lib/export/zip.ts`, `jszip`: всё в папке `<slug>/`, фиксированная дата — одинаковый сайт даёт одинаковый архив). Ответ — `application/zip`, `Content-Disposition: attachment; filename="<slug>.zip"`, `no-store`; ошибки — JSON `{ error }` (401/400/404/409/500). Кнопка `DownloadZipButton` (`src/components/integrations/`) скачивает через fetch, чтобы показать ошибку тостом; есть в шапке рабочей области (когда сайт готов) и в «Интеграциях» с выбором проекта.

### 5.3 Агент с GitHub MCP
- Используется официальный **GitHub MCP Server** (удалённый HTTP-эндпоинт) с токеном пользователя в заголовке `Authorization`. Подключение к LangGraph через `@langchain/mcp-adapters` (`MultiServerMCPClient`) — инструменты MCP становятся инструментами агента.
- **Белый список инструментов:** только `get_me`, `create_repository`, `push_files` (и при необходимости чтение для проверки имени). Остальные инструменты MCP агенту не передаются.
- Сценарий:
  1. Триггер — кнопка (`POST /api/github/export`) или намерение `github_export` в чате.
  2. Проверка, что GitHub подключён; иначе — ссылка на «Интеграции».
  3. **Подтверждение пользователем** (карточка в UI): имя репозитория (по умолчанию slug проекта, при занятости — суффикс), публичный / приватный. Без подтверждения агент ничего не создаёт.
  4. Агент вызывает `create_repository`, затем `push_files` (все файлы одним коммитом «Initial commit from AI Website Builder»).
  5. Ссылка на репозиторий сохраняется в `projects.github_repo_url` и показывается в чате с кнопкой «Задеплоить на Vercel» (ссылка Vercel Deploy Button на этот репозиторий).
  6. Повторный экспорт того же проекта — `push_files` новым коммитом в существующий репозиторий.
- Ошибки (нет прав, имя занято, лимиты API) переводятся в понятные сообщения на языке пользователя.
- Fallback: если MCP-сервер недоступен, тот же сценарий выполняется напрямую через Octokit (тот же интерфейс `GitHubExporter`).
- **Реализация (шаг 6.4).** Модель не выбирает инструменты: шаги выгрузки жёстко заданы кодом (`exportToGitHub`, `src/lib/github/export.ts`), а MCP — транспорт до GitHub. Так содержимое сайта или чата не может заставить агента вызвать, например, `delete_repository`. Клиент — `@modelcontextprotocol/client` (`StreamableHTTPClientTransport`) к `https://api.githubcopilot.com/mcp/` с заголовками `Authorization: Bearer <токен>`, `X-MCP-Toolsets: context,repos`, `X-MCP-Tools: get_me,create_repository,push_files`; список инструментов проверяется после подключения, любой другой вызов отклоняется (`mcp-client.ts`). Запасной путь — REST API без Octokit (`rest-client.ts`: `POST /user/repos` + Git Data API одним коммитом); выбор — `openGitHubClient()` (`github-client.ts`), принудительно REST — `GITHUB_EXPORT_VIA=rest`. Общий интерфейс — `GitHubRepoClient` (`repo-client.ts`).
  - `POST /api/github/export` — `{ mode: "create", projectId, repoName, private }` или `{ mode: "update", projectId }` → `{ repoUrl, created }` | `{ error }` (коды — `GITHUB_EXPORT_ERRORS`: `notConnected`, `nameTaken`, `repoMissing`, `forbidden`, `rateLimited`, `unavailable`…). Репозиторий создаётся с `autoInit` (ветка по умолчанию существует), затем `push_files`; пока новый репозиторий не готов — до 3 попыток. Имя по умолчанию занято → `name-2` … `name-5`; имя, введённое вручную, не меняется (`nameTaken`). Обновление — только в репозиторий того же аккаунта GitHub, коммит «Update from AI Website Builder».
  - UI — `GitHubExportButton` (`src/components/integrations/github-export.tsx`): диалог с именем и видимостью (по умолчанию приватный) или «Обновить owner/repo» / «Создать новый»; после выгрузки — «Открыть на GitHub» и «Опубликовать на Vercel». Кнопка — в шапке рабочей области, в «Интеграциях» (выбор проекта) и под ответом чата на «загрузи на GitHub» (`server.githubConfirm`). GitHub не подключён — кнопка ведёт в «Интеграции».

---

## 6. Оплата через Stripe

### 6.1 Продукты (в Stripe Dashboard)
| Продукт | Цена | Режим Checkout | env |
|---|---|---|---|
| Pro | $19 / месяц, recurring | `subscription` | `STRIPE_PRICE_PRO` |
| Пакет 20 кредитов | $9, one-time | `payment` | `STRIPE_PRICE_CREDITS` |

### 6.2 Checkout
`POST /api/stripe/checkout { product: "pro" | "credits" }`:
1. Создать или найти `stripe_customer_id` для пользователя.
2. `stripe.checkout.sessions.create({ customer, mode, line_items, metadata: { user_id, product }, success_url: /dashboard/billing/success, cancel_url: /dashboard/billing, locale })`.
3. Вернуть `url` → редирект на клиенте.

Success-страница **ничего не начисляет**, а только ждёт обновления баланса.

**Реализация (шаг 7.1).**
- Товары и цены — `BILLING_PRODUCTS` (`src/lib/stripe/products.ts`, суммы из `plans.ts`, lookup_key `aiwb_pro_monthly` / `aiwb_credits_20`). `npm run stripe:setup` (`scripts/stripe-setup.mts`) создаёт их в Stripe без дублей (поиск по lookup_key; при смене цены — новая цена, старая архивируется) и пишет `STRIPE_PRICE_PRO` / `STRIPE_PRICE_CREDITS` в `.env.local`. Только `sk_test_…`, если не передать `--live`.
- `POST /api/stripe/checkout { product: "pro" | "credits", locale }` → `{ url }` | `{ error }` (`unauthorized` 401, `invalid` 400, `notConfigured` 503, `alreadyPro` 409, `unavailable` 502). Логика — `createCheckoutSession()` (`src/lib/stripe/checkout.ts`): клиент Stripe создаётся один раз (idempotency key `customer-<userId>`, сохраняется в `profiles.stripe_customer_id` только если там пусто), `client_reference_id` и `metadata { user_id, product }` — в сессии и в `subscription_data` / `payment_intent_data`. Язык Checkout: `ru` / `en`, для узбекского — `auto`.
- `/[locale]/dashboard/billing/success?session_id=` — статус сессии из Stripe (`getCheckoutStatus`, чужая сессия → «не найден»): «оплата не завершена» / «начисляем…» (обновление раз в 3 с до минуты) / «готово» — когда webhook записал `payments` по этой сессии или профиль уже Pro. Отмена → `?checkout=canceled` → сообщение.

### 6.3 Webhook `POST /api/stripe/webhook`
1. Читаем raw body, `stripe.webhooks.constructEvent(body, sig, STRIPE_WEBHOOK_SECRET)`. Неверная подпись → `400`.
2. `INSERT INTO stripe_events(id) ON CONFLICT DO NOTHING`. Если событие уже было → `200` без обработки (идемпотентность).
3. Обработка (в транзакции `db.transaction`):

| Событие | Действие |
|---|---|
| `checkout.session.completed` (`mode = payment`, оплачено) | `bonus_credits += 20`, `credit_transactions(pack_purchase)`, `payments` |
| `checkout.session.completed` (`mode = subscription`) | Связать subscription с пользователем, upsert `subscriptions` |
| `invoice.paid` (подписка) | `plan = 'pro'`, `plan_credits = 50` (сброс, не накопление), `credit_transactions(subscription_reset/renewal)`, `payments` |
| `customer.subscription.updated` | Обновить статус и период в `subscriptions` |
| `customer.subscription.deleted` | `plan = 'free'`, `plan_credits = 0` |
| `invoice.payment_failed` | Пометить статус, показать баннер в дашборде |

4. Ответ `200` быстро. Ошибка обработки → `500`, Stripe повторит (строку в `stripe_events` удаляем в той же транзакции при откате).

**Реализация (шаг 7.2).**
- `POST /api/stripe/webhook` (`src/app/api/stripe/webhook/route.ts`): сырое тело + `stripe.webhooks.constructEvent` (нет / неверная подпись → `400`, нет `STRIPE_WEBHOOK_SECRET` → `503`), необрабатываемые типы → `200 { ignored }`. Обрабатываются `HANDLED_EVENTS`: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted`.
- Решение по событию — `decideBillingAction()` (`src/lib/stripe/webhook.ts`, без базы): `grantPack` (оплаченный Checkout `mode=payment`, `metadata.product=credits`), `syncSubscription` (Checkout подписки, обновление подписки, неудачная оплата — только таблица `subscriptions`), `renewPro` (`invoice.paid` с `billing_reason` `subscription_create` / `subscription_cycle`; подписка — `invoice.parent.subscription_details`), `endPro` (`customer.subscription.deleted`). Период подписки — из `items.data[0].current_period_*`.
- Выполнение — `processStripeEvent()` (`src/lib/db/queries/stripe-events.ts`): одна транзакция — `INSERT stripe_events ON CONFLICT DO NOTHING` (повтор → `duplicate`), блокировка профиля, действие. Ошибка → откат всего и `500`. Пользователь — `metadata.user_id` (если профиль есть и его клиент Stripe не чужой), иначе по `stripe_customer_id`; не найден → `noOwner` (событие записано, без начислений). Платёж — в `payments` с уникальными `stripe_checkout_session_id` / `stripe_invoice_id`: одна покупка не начисляется дважды даже разными событиями. Продление Pro: остаток тарифа сгорает (`subscription_reset`, без `stripe_event_id` — уникальность по событию у начисления), затем `plan_credits = 50` (`subscription_renewal`). Отмена: если нет другой живой подписки (`active` / `trialing` / `past_due`) — `plan = free`, `plan_credits = 0`.

**Раздел «Оплата» (шаг 7.3).**
- Текущий тариф: для подписки — «продлится {дата}» / «отменена — Pro до {дата}» / «не удалось списать оплату» (`getActiveSubscription`: статусы `active` / `trialing` / `past_due`) и кнопка «Управлять подпиской» → `POST /api/stripe/portal { locale }` → Stripe Customer Portal (карта, счета, отмена в конце периода; изменения приходят webhook'ом). Настройку портала (`metadata.app = ai-website-builder`, `PORTAL_FEATURES` в `src/lib/stripe/portal.ts`) создаёт `npm run stripe:setup`.
- История генераций (`credit_transactions`) и платежей (`payments`, `listPayments`).
- `past_due` → плашка «обновите карту» во всём кабинете (`BillingAlert` в layout дашборда).
- 0 генераций: сервер не запускает генерацию (`402 noCredits`, шаг 4.4); в рабочей области — «Купить»; диалог нового проекта предупреждает и создаёт проект без генерации («Создать проект»).

### 6.4 Локальная разработка
`stripe listen --forward-to localhost:3000/api/stripe/webhook` — выдаёт `STRIPE_WEBHOOK_SECRET` для `.env.local`. Тестовые карты Stripe, test-mode ключи. Без Stripe CLI webhook проверяется переотправкой настоящих событий из API Stripe, подписанных локальным секретом (`stripe.webhooks.generateTestHeaderString`). В продакшене — endpoint в Stripe Dashboard → Developers → Webhooks на `https://<домен>/api/stripe/webhook` с событиями из `HANDLED_EVENTS` (шаг 8.4: создан для `https://website-builder-eight-chi.vercel.app/api/stripe/webhook` в тестовом режиме, секрет — только в Vercel).

---

## 6.5 Публикация (Vercel)

- Проект Vercel `website-builder` привязан к GitHub `zarina-cpu/website-builder`: push в `main` → production-деплой. Функции — в `fra1` (`vercel.json`), рядом с Neon (Франкфурт).
- Переменные окружения — только в Vercel (Production), значения без кавычек. `NEXT_PUBLIC_APP_URL` — адрес сайта (ссылки Stripe, GitHub callback, sitemap, canonical).
- Сервисы, привязанные к адресу: доверенный домен Neon Auth, webhook Stripe, OAuth App GitHub (callback `/api/github/callback`). Новый домен → обновить все три.

## 7. Безопасность (сводка)

- Секреты: только `.env.local` (в `.gitignore`), в репозитории `.env.example`; на Vercel — Environment Variables.
- Серверные ключи (`DATABASE_URL`, `NEON_AUTH_COOKIE_SECRET`, `GOOGLE_API_KEY`, `STRIPE_SECRET_KEY`, `TOKEN_ENCRYPTION_KEY`, GitHub secret) импортируются только в модулях с `import "server-only"`.
- База доступна только с сервера; каждый запрос фильтруется по текущему пользователю; деньги и кредиты меняются только в серверных транзакциях (webhook, списание).
- Весь вывод AI проходит через Zod и валидатор patch; сайт рендерится только из данных (нет `dangerouslySetInnerHTML`).
- Лимиты частоты (по пользователю, в базе — на Vercel память у запросов не общая):
  - `/api/generate` — 10 генераций в час (`generations`), `/api/chat` — сообщений в минуту (`chat_messages`) (правки оплачиваются кредитами);
  - ZIP 20, выгрузка в GitHub 10, подключение GitHub 10, Checkout 10, портал Stripe 20 — за 10 минут: таблица `rate_limits` (фиксированное окно, один атомарный UPSERT), `hitRateLimit()` / `RATE_LIMITS` в `src/lib/rate-limit/`. Превышение → `429 { error: "rateLimited" }` + `Retry-After`; браузер показывает перевод (`…errors.rateLimited`). Подключение GitHub — редирект `?github=rateLimited`.
  - Очистка: `purgeOldRateLimits()` удаляет записи, чьё окно началось больше суток назад (самое длинное окно — 10 минут, поэтому живые лимиты не задеваются). Вызывается из `hitRateLimit()` примерно в 1 % запросов (`PURGE_PROBABILITY`), без отдельного cron; ошибка очистки запрос не ломает. Тест — `src/lib/rate-limit/index.test.ts`.
- Заголовки безопасности на всех маршрутах (`next.config.ts`, `SECURITY_HEADERS`): `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN` (не `DENY`: превью рабочей области — фрейм с того же адреса), `Permissions-Policy` (камера, микрофон, геолокация, payment, usb отключены). Проверка: `curl -I http://localhost:3000/ru`.
- Картинка для соцсетей: `src/app/opengraph-image.tsx` (`ImageResponse`, 1200×630, фирменная палитра, текст латиницей — встроенный шрифт без кириллицы). Подключена в `openGraph.images` лендинга (`src/app/[locale]/page.tsx`: своё `openGraph` страницы заменяет файловую картинку); путь исключён из `src/proxy.ts`, чтобы next-intl не добавлял к нему язык. Новой странице со своим `openGraph` картинку нужно указывать так же.
- Непредвиденные ошибки страниц: `error.tsx` (публичные страницы и кабинет — с повтором и кодом `digest` для поиска в логах; меню кабинета остаётся), `global-error.tsx` — встроенные тексты на 4 языках, если упал корневой layout. Загрузка раздела кабинета — `dashboard/loading.tsx` (скелетоны).
- Превью в `iframe` с `sandbox`, ссылки сайта только по разрешённым схемам.
- GitHub: минимальные scope, токен зашифрован, белый список MCP-инструментов, подтверждение перед созданием репозитория.

## 8. Мультиязычность (сводка)

- `next-intl`, `messages/{en,ru,uz,uz-Cyrl}.json`; `uz-Cyrl` поддерживается вручную или генерируется транслитерацией из `uz` с последующей вычиткой.
- Тест: ключи всех 4 файлов совпадают.
- Агенты получают язык ответа явно; тексты сайтов — по локалям в `LocalizedText`.
- Stripe Checkout открывается на языке пользователя (для `uz` / `uz-Cyrl` — fallback `auto`, так как Stripe не поддерживает узбекский).
