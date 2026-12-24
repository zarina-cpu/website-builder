# AI Website Builder — CLAUDE.md

SaaS-платформа для сайтов (лендинг, бизнес-сайт, портфолио) в двух режимах: **бесплатно** — конструктор вроде WordPress (выбрать шаблон, вручную менять тексты, картинки, цвета, шрифты, секции); **платно (Pro / пакет кредитов)** — AI: описываете идею простыми словами, система генерирует сайт и правит его через чат. Готовый сайт можно выгрузить в GitHub или скачать ZIP-архивом.

**Документы:** [PRD.md](PRD.md) — что и для кого строим; [SPEC.md](SPEC.md) — техническая спецификация (данные, страницы, агенты, чат, GitHub, Stripe). При расхождениях источник истины по технике — SPEC.md.

---

## 🚦 Правила работы (обязательно)

1. **Строго поэтапно.** Выполняй ровно ОДИН шаг из плана ниже, затем остановись и жди ответа пользователя. Никогда не пиши весь проект сразу и не начинай следующий шаг без разрешения.
2. **Отмечай прогресс.** После шага ставь `[x]` в плане этого файла и, если нужно, коротко дописывай заметку под шагом.
3. **Отчёт после шага** — коротко и простыми словами (на русском):
   - что сделано;
   - как это проверить (конкретные команды / что открыть / что нажать);
   - что нужно от пользователя (ключи, аккаунты, решения), если нужно.
4. **Секреты.** Все ключи API, пароли и токены — только в `.env.local`. Он должен быть в `.gitignore`. В репозиторий кладём только `.env.example` с пустыми значениями. Никогда не вставляй секреты в код, логи, коммиты или ответы. Перед каждым коммитом проверяй, что `.env*` (кроме `.env.example`) не попал в индекс.
5. **Секретные ключи только на сервере.** Ключи Gemini, Stripe secret, `DATABASE_URL`, `NEON_AUTH_COOKIE_SECRET`, GitHub токены — только в серверном коде (Route Handlers, Server Actions). В клиент идут только переменные с `NEXT_PUBLIC_`.
6. Если требование неясно — спроси, а не угадывай.

---

## ⚙️ Команды

```bash
npm install          # установить зависимости
npm run dev          # dev-сервер: http://localhost:3000
npm run build        # production-сборка
npm run lint         # ESLint
npm run typecheck    # проверка типов TypeScript
npm run format       # отформатировать код (Prettier)
npm run format:check # проверить форматирование
npm run i18n:check   # одинаковые ключи во всех messages/*.json
npm test             # юнит-тесты (Vitest), npm run test:watch — в режиме наблюдения
npm run test:coverage # покрытие тестами (отчёт в coverage/)
# CI (.github/workflows/ci.yml): на push в main и на каждый PR — lint, typecheck, i18n:check, test (без секретов)
npm run db:check     # проверить подключение к Neon (Postgres + Auth)
npm run ai:check     # проверить ключ Gemini: по запросу к каждой модели
npm run ai:try       # живая генерация сайта всеми агентами (тратит запросы Gemini)
npm run stripe:setup # создать товары и цены в Stripe (тестовый ключ) → STRIPE_PRICE_* в .env.local
npm run db:generate  # создать SQL-миграцию из src/lib/db/schema.ts
npm run db:migrate   # применить миграции к текущей ветке Neon
npm run db:studio    # просмотр базы в браузере (Drizzle Studio)

# Neon CLI (вы уже авторизованы: neon login)
neon env pull        # обновить переменные ветки в .env.local
neon deploy          # применить neon.ts (сервисы) и обновить .env.local
neon checkout dev-<задача> --create   # отдельная ветка базы для задачи
```

> ⚠️ **Next.js 16** — API отличаются от старых версий (например, `middleware.ts` → `proxy.ts`, Cache Components включены). Перед написанием кода сверяйся с документацией в `node_modules/next/dist/docs/` — см. [AGENTS.md](AGENTS.md).

## 🧱 Стек

| Слой | Технология |
|---|---|
| Фреймворк | Next.js 16 (App Router, Turbopack, Cache Components), React 19, TypeScript (strict) |
| Стили / UI | Tailwind CSS 4, shadcn/ui (Radix), lucide-react, Motion (`motion/react`, бывший Framer Motion), next-themes, sonner |
| Мультиязычность | `next-intl` — языки **en / ru / uz (латиница) / uz-Cyrl (кириллица)** |
| База | **Neon** (Lakebase Postgres 18, регион Франкфурт `aws-eu-central-1`), драйвер `pg` + `attachDatabasePool` (Vercel Fluid), **Drizzle ORM** + drizzle-kit (миграции) |
| Вход | **Neon Auth** (Managed Better Auth, `@neon/auth`): email/пароль, Google; пользователи и сессии в схеме `neon_auth` |
| Файлы | Neon Object Storage (S3-совместимое, бакеты в `neon.ts`) — подключим, когда понадобятся миниатюры |
| AI | LangGraph.js (`@langchain/langgraph`) + Google Gemini (`@langchain/google`, `ChatGoogle`) |
| Валидация | Zod (схемы сайта, ответы агентов, формы) |
| GitHub | MCP-сервер GitHub (создание репозитория и загрузка файлов от имени пользователя) |
| ZIP | `jszip` |
| Оплата | Stripe (Checkout + Webhooks) |
| Деплой | Vercel |
| Качество | ESLint, Prettier, Vitest (юнит), Playwright (e2e, позже) |

---

## 🌍 Мультиязычность (en / ru / uz / uz-Cyrl)

- **Интерфейс платформы** (лендинг сервиса, вход, дашборд) переведён на: `en` (английский), `ru` (русский), `uz` (узбекский, латиница — `oʻzbekcha`), `uz-Cyrl` (узбекский, кириллица — `ўзбекча`).
- Библиотека: `next-intl`, роуты вида `/[locale]/...`, язык по умолчанию — по браузеру (`Accept-Language`), fallback `ru`; автоопределение по `Accept-Language` + переключатель языка в шапке, выбор сохраняется в cookie и в профиле пользователя.
- Все строки — в `messages/en.json`, `messages/ru.json`, `messages/uz.json`, `messages/uz-Cyrl.json`. Никаких «захардкоженных» текстов в компонентах. Ключи во всех файлах должны совпадать (проверка скриптом/тестом).
- **Генерируемые сайты** тоже поддерживают эти языки: пользователь выбирает основной язык сайта (и, опционально, дополнительные). Агенты пишут тексты сразу на нужном языке; в JSON-дереве тексты хранятся по локалям (`{ "en": "...", "ru": "...", "uz": "...", "uz-Cyrl": "..." }`). Тексты `uz-Cyrl` получаются детерминированной транслитерацией из `uz`.
- AI-чат понимает запросы на любом из этих языков и отвечает на языке пользователя.
- Форматирование дат, цен и чисел — через `Intl` с учётом локали.

---

## 🏗️ Архитектура

### Модель сайта — JSON, а не свободный код
Сайт хранится как структурированное **JSON-дерево секций + дизайн-токены**, описанное Zod-схемой (`src/lib/site-schema/`). Это позволяет безопасно менять сайт через чат (агент правит только данные, а не произвольный код).

```ts
Site {
  id, type: "landing" | "business" | "portfolio",
  locales: ("en" | "ru" | "uz")[], defaultLocale,
  meta: { title: LocalizedText, description: LocalizedText },
  theme: DesignTokens,            // цвета, шрифты, радиусы, отступы, тени
  pages: Page[]                   // Page { slug, sections: Section[] }
}
Section = Hero | Features | About | Services | Pricing | Testimonials
        | Gallery | Projects | FAQ | CTA | Contact | Footer ...
         // у каждой: id, type, variant, props (с LocalizedText)
```
- Рендер: один набор React-компонентов секций (`src/components/site-sections/`) используется и для живого превью, и для экспорта.
- Экспорт: из JSON генерируется самостоятельный Next.js + Tailwind проект (для GitHub и ZIP).
- Каждое изменение сохраняется как новая версия (можно откатиться).

### AI-агенты (LangGraph.js + Gemini)
Граф генерации (`src/lib/agents/`):
1. **Planner / Копирайтер** — по описанию бизнеса продумывает тип сайта, структуру страниц и секций, пишет тексты на нужных языках.
2. **Designer** — подбирает стиль, цветовую палитру, шрифты и варианты секций → дизайн-токены.
3. **Builder** — собирает итоговое JSON-дерево сайта по схеме.
4. **Reviewer / QA** — валидирует JSON по Zod-схеме, проверяет полноту текстов на всех языках, контраст цветов, битые ссылки, пустые поля; при ошибках возвращает на доработку (с лимитом попыток).

Граф правок через чат: агент получает текущий JSON + запрос пользователя → возвращает точечный патч (JSON Patch) → Reviewer проверяет → сохраняется новая версия.

Модели Gemini — актуальные на момент реализации (вынести названия в конфиг). Ответы агентов — только structured output, проверенный Zod. Прогресс генерации стримится в интерфейс.

### Дашборд (4 раздела)
1. **Мои проекты** — список сайтов, создание нового (форма «опишите идею»), удаление, дублирование.
2. **Рабочая область** — живое превью (переключатель Компьютер / Телефон, переключатель языка сайта) + AI-чат для точечных правок + история версий.
3. **Интеграции** — подключение GitHub, кнопка «Выгрузить в GitHub», кнопка «Скачать ZIP».
4. **Оплата** — текущий тариф, остаток кредитов, покупка Pro или пакета кредитов, история платежей.

### GitHub через MCP
- Пользователь подключает GitHub (OAuth), токен хранится зашифрованно на сервере.
- По кнопке или команде в чате («загрузи на GitHub») агент через MCP-инструменты GitHub создаёт репозиторий в аккаунте пользователя и загружает файлы сгенерированного проекта.
- Перед созданием — подтверждение пользователя (имя репозитория, публичный/приватный).

### Оплата и кредиты (Stripe)
- Free — конструктор без AI (с этапа 9); бесплатных AI-генераций при регистрации больше нет (`FREE_SIGNUP_CREDITS` → 0, шаг 9.1; у тех, кто уже получил кредиты, они остаются). AI (генерация и чат) — только Pro или кредиты из пакета.
- Кредиты — единая валюта AI: новый сайт — 10 (при ошибке — возврат), выполненная правка в чате — 1.
- Ответы чата и неудачные правки бесплатны; дневного лимита нет (защита — сообщений в минуту).
- **Pro** — $19/мес, 500 кредитов на каждый период (не переносятся). **Пакет** — 200 кредитов за $9 (не сгорают).
- Покупка: **Pro-подписка** или **пакет кредитов** через Stripe Checkout.
- Кредиты начисляются **только** в webhook-обработчике Stripe (с проверкой подписи и идемпотентностью по `event.id`), никогда — по редиректу на success-страницу.
- Списание кредитов — атомарно в базе (функция Postgres / транзакция).

### База данных (Neon Postgres)
`profiles` (язык, план, кредиты), `projects`, `site_versions` (JSON-дерево), `chat_messages`, `generations` (логи запусков агентов), `integrations` (GitHub, токен зашифрован), `payments` / `stripe_events`. Подробно — SPEC.md §1.

**Доступ к данным — только с сервера.** Браузер никогда не ходит в базу напрямую. Каждый запрос в Server Action / Route Handler: сначала `auth.getSession()` → нет пользователя = 401, затем запрос **всегда** с фильтром `user_id = session.user.id`. Деньги и кредиты меняются только в транзакциях на сервере (webhook Stripe, списание кредита).

---

## 📁 Планируемая структура

```
src/
  app/[locale]/
    (marketing)/          # публичный лендинг сервиса
    (auth)/               # вход / регистрация
    dashboard/
      projects/
      workspace/[projectId]/
      integrations/
      billing/
  app/api/
    generate/  chat/  export/zip/  github/  stripe/webhook/
  components/
    ui/                   # shadcn/ui
    dashboard/
    site-sections/        # секции генерируемых сайтов
  lib/
    agents/               # графы LangGraph, промпты
    site-schema/          # Zod-схема сайта
    export/               # JSON → Next.js проект
    db/  auth/  stripe/  github/
  i18n/                   # конфиг next-intl
messages/ en.json ru.json uz.json
drizzle/                  # SQL-миграции (drizzle-kit)
neon.ts                   # сервисы Neon (Auth, бакеты) как код
```

---

## 🔐 Переменные окружения (`.env.local`, не коммитить!)

```
DATABASE_URL=                           # заполняет neon env pull / neon deploy
DATABASE_URL_UNPOOLED=
NEON_AUTH_BASE_URL=
NEON_AUTH_JWKS_URL=
NEON_AUTH_COOKIE_SECRET=                # генерируется вручную, 32+ символа
GOOGLE_API_KEY=
GEMINI_MODEL_SMART=                     # необязательно, по умолчанию — models.json
GEMINI_MODEL_FAST=
OPENROUTER_API_KEY=                     # необязательно: запасная модель, если Gemini недоступен
OPENROUTER_MODEL=
GENERATION_FAKE_AI=                     # только разработка: 1 — генерация без Gemini
UNSPLASH_ACCESS_KEY=                    # фото для сайтов (пусто — без фото)
ADMIN_USER_IDS=                         # id администраторов (profiles.id) через запятую — /dashboard/admin
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=
STRIPE_PRICE_PRO=
STRIPE_PRICE_CREDITS=
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
TOKEN_ENCRYPTION_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## 🗺️ План по шагам

Отмечай `[x]` после выполнения. Один шаг за раз → отчёт → ждать ответа.

### Этап 0. Подготовка
- [x] 0.1 Создать CLAUDE.md с планом и правилами
- [x] 0.1b Написать PRD.md и SPEC.md
- [x] 0.2 Инициализировать Next.js + TypeScript + Tailwind + ESLint/Prettier, git, `.gitignore` (с `.env*`), `.env.example`
- [x] 0.3 Подключить shadcn/ui, Framer Motion, базовую тему (светлая/тёмная), шрифты
  - shadcn/ui (стиль radix-nova, база neutral, бренд — палитра `#60246a #c07ad2 #ecebe7 #a5b367 #58b4e3` (светлая и тёмная тема — `src/app/globals.css`, цвета `brand-*`)), `motion` (бывший Framer Motion, импорт из `motion/react`), `next-themes`, шрифт Geist (latin, latin-ext, cyrillic).
  - Провайдеры: `src/components/providers/app-providers.tsx`; анимации: `src/components/motion/`.
- [x] 0.4 Настроить `next-intl`: локали en/ru/uz/uz-Cyrl, роутинг `/[locale]`, переключатель языка, файлы переводов + проверка совпадения ключей
  - Корневой layout — `src/app/[locale]/layout.tsx` (язык читается через `next/root-params`, `generateStaticParams` обязателен из-за Cache Components). Конфиг: `src/i18n/{routing,request,navigation}.ts`, `src/proxy.ts`. Ссылки и навигация — только через `@/i18n/navigation`.
  - Эталон переводов — `messages/ru.json` (по нему типизированы ключи, `src/global.d.ts`). Проверка: `npm run i18n:check`.

### Этап 1. Аутентификация и база
- [x] 1.1 Создать проект базы, подключить клиенты (**переведено с Supabase на Neon**)
  - Проект Neon `ai-website-builder` (`purple-poetry-92017725`), Франкфурт, ветка `main`; папка привязана (`.neon`, в git не попадает). Neon Auth включён через `neon.ts`.
  - `src/lib/db/index.ts` — `getDb()` (Drizzle + pg pool, только сервер); `src/lib/db/schema.ts` — схема; `drizzle.config.ts` — миграции через `DATABASE_URL_UNPOOLED`; `src/lib/auth/server.ts` — `auth` (Neon Auth). Проверка: `npm run db:check`.
- [x] 1.2 Страницы входа/регистрации (Neon Auth: email + Google), `app/api/auth/[...path]`, защита дашборда в `src/proxy.ts` (`auth.middleware()` совместно с next-intl)
  - Страницы `/[locale]/sign-in`, `/[locale]/sign-up` (`src/components/auth/auth-form.tsx`), временный кабинет `/[locale]/dashboard`, кнопка «Войти/Кабинет» в шапке. Защищённые разделы — `PROTECTED_SECTIONS` в `src/proxy.ts`.
  - ⚠️ Клиент `@neon/auth` при ошибке **бросает исключение** (а не возвращает `{ error }`): всегда `try/catch` + `authErrorKey()` из `src/lib/auth/errors.ts`.
  - Google работает на общих ключах Neon (только для разработки); для продакшена — свои OAuth-ключи Google (шаг 8.4). Тестовый аккаунт для локальных проверок — `E2E_TEST_*` в `.env.local`.
- [x] 1.3 Схема Drizzle и миграции: таблицы из SPEC.md §1, создание профиля с 5 бесплатными кредитами при первом входе
  - 11 таблиц в `src/lib/db/schema.ts`, миграция `drizzle/0000_init.sql` применена к ветке `main`. id пользователя Neon Auth — `uuid`, поэтому все `user_id` — `uuid`.
  - `getCurrentUser()` (`src/lib/auth/current-user.ts`) — сессия + профиль; профиль создаёт `ensureProfile()` (`src/lib/db/queries/profiles.ts`) с `FREE_SIGNUP_CREDITS = 5`. Бонус за регистрацию защищён уникальным индексом — начисляется ровно один раз.

### Этап 2. Каркас дашборда
- [x] 2.1 Layout дашборда: сайдбар с 4 разделами, шапка, переключатель языка, анимации переходов
  - `src/app/[locale]/dashboard/layout.tsx` + `template.tsx` (анимация смены раздела); компоненты — `src/components/dashboard/` (пункты меню — `nav-items.ts`). Разделы: `/dashboard/{projects,workspace,integrations,billing}`; `/dashboard` → `/dashboard/projects` (redirects в `next.config.ts`).
  - На телефоне меню — выезжающая панель (`mobile-nav.tsx`). Внизу сайдбара — остаток генераций, тариф и меню пользователя с выходом.
- [x] 2.2 «Мои проекты»: список, пустое состояние, создание/удаление проекта
  - Запросы — `src/lib/db/queries/projects.ts` (userId первым аргументом), Server Actions — `dashboard/projects/actions.ts` (возвращают код ошибки, перевод — в браузере), Zod-схема формы — `src/lib/projects/schema.ts`. UI — `src/components/projects/`. Удаление мягкое (`deleted_at`). Лимит — 100 проектов.
  - ⚠️ В Server Actions нельзя читать язык из URL (`next/root-params`, `getLocale`) — используйте `getSessionUser()`, а не `getCurrentUser()`.
  - ⚠️ На страницах с параметрами (`[projectId]`) клиентские хуки адреса (`usePathname`) — только внутри `<Suspense>`, иначе сборка падает. `SidebarNav`, `SectionTitle`, `LanguageSwitcher` уже обёрнуты.
  - `/dashboard/workspace/[projectId]` — пока заглушка с названием проекта (чужой/удалённый → 404).
- [x] 2.3 Заглушки «Интеграции» и «Оплата»
  - «Оплата»: текущий тариф и баланс из базы, карточки Free / Pro / Пакет (кнопки неактивны до этапа 7), история кредитов из `credit_transactions`. Компоненты — `src/components/billing/`.
  - Цены и лимиты — только в `src/lib/billing/plans.ts` (Pro $19 / 500 кредитов, пакет $9 / 200; сайт — 10, правка — 1).
  - «Интеграции»: карточки GitHub и ZIP с неактивными кнопками (шаги 6.2–6.4).

### Этап 3. Модель сайта и рендер
- [x] 3.1 Zod-схема сайта (секции, дизайн-токены, LocalizedText) + типы
  - `src/lib/site-schema/` — `siteSchema`, 13 типов секций с вариантами (`SECTION_VARIANTS`), дизайн-токены (шрифты с кириллицей — `FONT_NAMES`), белые списки иконок lucide и хостов картинок, безопасные ссылки, запрет HTML.
  - `fillUzCyrl()` — тексты uz-Cyrl только транслитерацией из uz (`uzLatinToCyrillic`); `findMissingTranslations()` — проверка полноты для Reviewer; `pickText()` — текст с запасным языком.
  - Тестовый сайт — `examples/coffee-shop.ts`. Тесты: `npm test` (Vitest).
- [x] 3.2 Компоненты секций (по 1–2 варианта каждой) и рендерер JSON → React
  - `src/components/site-sections/`: `SiteRenderer` (сайт + язык → React), шапка сайта, 13 секций со всеми вариантами (`sections/`), общие блоки (`primitives.tsx`). Секции — серверные компоненты без JS (аккордеон и мобильное меню на `<details>`), чтобы тот же код годился для экспорта.
  - Вид сайта — только через CSS-переменные `--site-*` из дизайн-токенов (`theme.ts`); шрифты — `fonts.ts` (next/font, `preload: false`, литеральные параметры — иначе next/font не собирается). Иконки — `icons.ts`; брендовых иконок соцсетей в lucide нет — показываем подписи.
  - В схему добавлено `brand.name` (название в шапке). Playfair Display без узбекской кириллицы — `FONTS_WITHOUT_UZ_CYRL`.
  - Второй пример — `examples/portfolio.ts`. Dev-превью: `/ru/dev/site-preview?site=coffee|portfolio&lang=…` (в production — 404).
- [x] 3.3 Рабочая область: живое превью (десктоп/телефон, выбор языка сайта) на тестовом JSON
  - `/dashboard/workspace/[projectId]` — превью во фрейме (`src/components/workspace/site-preview.tsx`): фрейм рендерится в ширине устройства (1280 / 390 px) и уменьшается под панель — видна настоящая десктопная или мобильная вёрстка. Язык сайта, обновить, открыть в новой вкладке.
  - Сам сайт — `/[locale]/preview/[projectId]?lang=…` (без интерфейса дашборда, `noindex`, только владелец; `preview` добавлен в `PROTECTED_SECTIONS` в `src/proxy.ts`).
  - `getProjectSite()` (`src/lib/projects/site.ts`) — текущая версия из `site_versions` (с проверкой `siteSchema`), а пока её нет — пример по типу проекта на его языках (`sample-site.ts`) с плашкой «Это пример сайта».

### Этап 4. AI-агенты
- [x] 4.1 Подключить Gemini через LangChain, конфиг моделей, тестовый вызов
  - `@langchain/google` (`ChatGoogle` из `@langchain/google/node`) — `@langchain/google-genai` устарел. Модели — `src/lib/agents/models.json` (smart: `gemini-4-hydrogen`, fast: `gemini-3.5-flash-lite`, проверено по aistudio.google.com/docs/models, дек. 2026); роль агента → модель и `reasoningEffort` — `models.ts`; замена без правки кода — `GEMINI_MODEL_SMART` / `GEMINI_MODEL_FAST`.
  - `src/lib/agents/llm.ts` (server-only): `getChatModel(role)`, `invokeStructured(role, zodSchema, input)` — structured output + повторная проверка Zod (`AiOutputError`); нет ключа → `AiConfigError`.
  - Проверка ключа: `npm run ai:check`.
- [x] 4.2 Агенты Planner и Designer (structured output + Zod)
  - `planner.ts` (`runPlanner`) и `designer.ts` (`runDesigner`) в `src/lib/agents/`; промпты — `prompts/`; описание бизнеса передаётся блоком `<brief>` как данные, не инструкции.
  - Схемы ответов (`schemas.ts`) строятся под запрос: тексты обязательны на каждом языке (uz-Cyrl → пишем uz), поля секций — из общей фабрики `defineSections()` в `site-schema/sections.ts`; у Designer — варианты только допустимые для типа каждой секции, шрифты без Playfair для uz-Cyrl.
  - `invokeAgent()` (`llm.ts`): Gemini `responseSchema` + повторная проверка Zod и правил (`validate.ts`: hero первым, footer последним, уникальные id, якоря, контраст WCAG — `site-schema/contrast.ts`); при ошибках — до 3 попыток со списком проблем.
  - Planner не выдумывает факты: контакты, цены, цифры, отзывы и команду — только из описания.
  - Сайт пока одностраничный (см. SPEC §3.1).
- [x] 4.3 Агенты Builder и Reviewer, граф LangGraph с циклом исправлений
  - `src/lib/agents/graph.ts` — `createGenerationGraph(deps)`: planner → designer → builder → reviewer → finalize/failed, до 2 кругов исправлений (`MAX_FIX_ROUNDS`). Агенты — зависимости (`generate.ts` — настоящие, в тестах — заглушки).
  - Builder: первая сборка — кодом (`assemble.ts`), LLM (`builder.ts`) — только исправления по замечаниям. Reviewer: проверки кодом (`review.ts`) + вычитка моделью (`reviewer.ts`, быстрая модель).
  - Фото — Unsplash (`unsplash.ts`, `createUnsplashResolver`, ключ `UNSPLASH_ACCESS_KEY` — только сервер, в Vercel тоже): поиск по запросу Planner-а + стиль Designer-а, без повторов, hotlink с images.unsplash.com, учёт `download_location`, автор в `image.credit` → подпись «Фото: … · Unsplash» внизу сайта (`site-sections/photo-credits.tsx`). Нет ключа или ошибка Unsplash — сайт без этого фото. Демо-режим ключа — 50 поисков в час; для 5000 — заявка на Production в unsplash.com/oauth/applications.
- [x] 4.4 API генерации со стримингом прогресса, списание кредита, сохранение версии
  - `POST /api/generate { projectId }` → поток SSE (`started` → `step` … → `done` | `error`), коды ошибок до старта: 401/400/404/402/409/429/503 — SPEC §3.4. Прогон графа и события — `src/lib/generation/run.ts`.
  - Кредиты и версии — `src/lib/db/queries/generations.ts`: списание, сохранение версии и возврат кредита при ошибке — каждое одной транзакцией. Одна генерация на проект (уникальный индекс, миграция `0001_generation_lock`), не больше 10 в час (`src/lib/generation/limits.ts`).
  - Без ключа Gemini кредит не списывается (503). Для разработки без Gemini — `GENERATION_FAKE_AI=1` (или `fail`), конфигурация `dev-fake-ai` в `.claude/launch.json`.
- [x] 4.5 Форма «опишите идею» (выбор типа сайта и языков) → генерация → открытие в рабочей области
  - Кнопка формы — «Создать и сгенерировать»: проект создаётся, открывается `/dashboard/workspace/[id]?generate=1`, генерация стартует сама (параметр сразу убирается из адреса, чтобы перезагрузка не списала кредит повторно).
  - `src/components/workspace/generation-panel.tsx`: кнопка «Сгенерировать» (остаток генераций; при 0 — «Купить»), живой прогресс по 4 шагам из потока SSE, ошибки с повтором. После перезагрузки или из другой вкладки — шаг из `generations.current_step` и опрос сервера раз в 3 с. Готово → `router.refresh()`, превью перезагружается (`key` = id версии).
  - Общие типы событий и разбор SSE — `src/lib/generation/events.ts` (сервер и браузер). Переводы — `Workspace.generation.*`; в uz-Cyrl «генерация» и «AI» исправлены вручную после транслитерации.

### Этап 5. AI-чат для правок
- [x] 5.1 Граф правок: запрос → JSON Patch → проверка → новая версия
  - `src/lib/agents/edit/`: `graph.ts` (router → editor → reviewer, до 2 попыток), `apply.ts` (разрешённые пути, применение, проверки кодом), `json-patch.ts` (свой RFC 6902), `context.ts` (компактный контекст), `agents.ts` (настоящие агенты Gemini; роль `router` — быстрая модель). Подробно — SPEC §4.1.
  - Сохранение — `saveChatEdit()` в `src/lib/db/queries/edits.ts`: новая версия + дневной лимит правок (Free 30 / Pro 300) одной транзакцией; конфликт, если версия сменилась во время правки.
  - API `/api/chat` и окно чата — шаг 5.2. Добавление языка сайта через чат пока не поддерживается (router отвечает текстом).
- [x] 5.2 UI чата в рабочей области, история сообщений, подсветка изменённых секций
  - `POST /api/chat` → поток SSE (`started` → `step` … → `reply` | `error`), прогон — `src/lib/chat/run.ts`, сообщения — `src/lib/db/queries/chat.ts`. Лимит правок проверяется в графе до Editor (`editsLeft`). Подробно — SPEC §4.1.
  - UI: `chat-panel.tsx` + `workspace-view.tsx` (превью и чат рядом, на телефоне — друг под другом); после правки превью перезагружается без сброса режима/языка, изменённые секции подсвечиваются один раз (фрейм → `preview-ready`, ответ — `postMessage` с id секций).
  - В режиме `GENERATION_FAKE_AI` чат тоже работает без Gemini: вопрос с «?» — ответ, «github» — выгрузка, иначе текст становится заголовком первого экрана.
- [x] 5.3 История версий и откат
  - Вкладка «Версии» рядом с чатом (`src/components/workspace/version-history.tsx`): номер, откуда версия (генерация / правка в чате / возврат), когда, «Посмотреть» (новая вкладка, `/preview/[id]?version=…` с плашкой) и «Вернуть». У последней правки в чате — кнопка «Отменить».
  - Откат — новая версия `source = restore` (история не теряется), `restoreSiteVersion()` в `src/lib/db/queries/site-versions.ts`, Server Actions — `dashboard/workspace/[projectId]/actions.ts`. Колонка `restored_from_number` — миграция `0002_version_restore`. Откат бесплатный и не тратит дневной лимит правок.

### Этап 6. Экспорт и GitHub
- [x] 6.1 Генератор проекта: JSON → самостоятельный Next.js + Tailwind проект
  - `buildExportProject({ site, name })` (`src/lib/export/`) → `{ slug, files }`: сгенерированные настройки и страницы (`project.ts`) + исходники секций и схемы, скопированные как есть по тем же путям (`sources.ts`, обход импортов; тесты/примеры не копируются, пакеты — по белому списку). Подробно — SPEC §5.2.
  - ⚠️ Секции и схема сайта (`src/components/site-sections`, `src/lib/site-schema`) попадают в проекты пользователей: импортировать в них можно только `next`, `react`, `lucide-react`, `zod`, `cn` и друг друга; никаких `server-only`, `process.env`, `@/i18n` и т. п. Это проверяет тест `src/lib/export/export.test.ts`. Экспорт читает эти файлы с диска, поэтому на Vercel они добавлены в функции через `src/lib/export/tracing.ts` (`outputFileTracingIncludes`); новый файл вне этих папок — допишите туда, иначе выгрузка на сайте упадёт (тест это ловит).
  - Проверено: экспорт примера кофейни собирается `npm run build` (4 языка — статические страницы) и выглядит как превью; переключатель языков в шапке — только в экспорте.
- [x] 6.2 Кнопка «Скачать ZIP»
  - `GET /api/export/zip?projectId=` → архив `<slug>.zip` с папкой проекта (`src/lib/export/zip.ts`, `jszip`); только владелец, пока сайта нет — 409 `noSite`. Подробно — SPEC §5.2.
  - Кнопка `DownloadZipButton` (`src/components/integrations/`) — в шапке рабочей области и в «Интеграциях» (выбор среди проектов с готовым сайтом, `listProjects().hasSite`). Ошибки — тостом на языке интерфейса (`Integrations.zip.errors.*`).
- [x] 6.3 Подключение GitHub (OAuth), безопасное хранение токена
  - `/api/github/connect` → GitHub (scope `repo read:user`) → `/api/github/callback`: `state` в httpOnly-cookie + проверка пользователя сессии (`src/lib/github/state.ts`), обмен кода — `src/lib/github/oauth.ts`. Токен — AES-256-GCM (`src/lib/crypto/token.ts`, ключ `TOKEN_ENCRYPTION_KEY`) в `integrations`; запросы — `src/lib/db/queries/integrations.ts` (`getGitHubToken()` — только сервер, для шага 6.4). Подробно — SPEC §5.1.
  - «Интеграции»: карточка GitHub (`src/components/integrations/github-connect.tsx`) — подключить / аккаунт / отключить с подтверждением (отзыв доступа в GitHub); результат возврата — тостом по `?github=…`. Без ключей OAuth App кнопка неактивна («сервис не настроен»).
  - Нужны ключи OAuth App в `.env.local`: `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` (Callback URL — `http://localhost:3000/api/github/callback`). `TOKEN_ENCRYPTION_KEY` уже сгенерирован в `.env.local`.
- [x] 6.4 Агент с GitHub MCP: создание репозитория и загрузка файлов по кнопке и по команде в чате
  - `src/lib/github/`: `mcp-client.ts` (официальный удалённый GitHub MCP, белый список `get_me` / `create_repository` / `push_files`), `rest-client.ts` (запасной путь через REST API), `github-client.ts` (выбор), `export.ts` (`exportToGitHub` — сценарий задан кодом, модель инструменты не выбирает). Подробно — SPEC §5.3.
  - `POST /api/github/export` (создать репозиторий или новый коммит в уже выгруженный), ссылка — `projects.github_repo_url` (`setProjectRepoUrl`).
  - Диалог подтверждения `GitHubExportButton` — в шапке рабочей области, в «Интеграциях» и под ответом чата на «загрузи на GitHub». После выгрузки — ссылки на репозиторий и «Опубликовать на Vercel».
  - Настоящая выгрузка требует ключей OAuth App (`GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`) и подключённого GitHub. Если GitHub MCP не примет токен OAuth App — сработает REST.

### Этап 7. Оплата
- [x] 7.1 Продукты и цены в Stripe (Pro + пакет кредитов), Checkout
  - Товары — `src/lib/stripe/products.ts` (цены из `plans.ts`); `npm run stripe:setup` создаёт их в Stripe (только тестовый ключ) и записывает `STRIPE_PRICE_*` в `.env.local`. Клиент Stripe — `src/lib/stripe/server.ts` (`stripeConfig()`, `getStripe()`, только сервер).
  - `POST /api/stripe/checkout` → ссылка на оплату Stripe (`createCheckoutSession`, клиент Stripe — `profiles.stripe_customer_id`). Кнопки «Перейти на Pro» / «Купить пакет» — `CheckoutButton`; без ключей — неактивны с плашкой «Оплата пока не настроена». Подробно — SPEC §6.2.
  - Страница после оплаты `/dashboard/billing/success` ничего не начисляет — ждёт webhook (шаг 7.2) и обновляется сама.
- [x] 7.2 Webhook: проверка подписи, идемпотентность, начисление кредитов/активация Pro
  - `POST /api/stripe/webhook`: подпись по сырому телу; событие → действие (`decideBillingAction`, `src/lib/stripe/webhook.ts`) → одна транзакция с записью в `stripe_events` (`processStripeEvent`, `src/lib/db/queries/stripe-events.ts`). Подробно — SPEC §6.3.
  - Пакет: +20 бонусных. Pro: `invoice.paid` → `plan = pro`, 50 генераций тарифа (остаток сгорает); отмена подписки → Free. Одна покупка не начисляется дважды (уникальные id сессии / счёта в `payments`).
  - Локально без Stripe CLI `STRIPE_WEBHOOK_SECRET` сгенерирован в `.env.local`; при `stripe listen` замените его секретом, который выдаст CLI.
- [x] 7.3 Раздел «Оплата»: тариф, кредиты, история; блокировка генерации при 0 кредитов
  - Подписка: дата продления / «отменена — до …» / «не удалось списать оплату» и «Управлять подпиской» → кабинет Stripe (`POST /api/stripe/portal`, настройку портала создаёт `npm run stripe:setup`). Компоненты — `src/components/billing/` (`current-plan`, `payment-history`, `manage-subscription-button`, `billing-alert`).
  - История платежей (`listPayments`), плашка `past_due` во всём кабинете. При 0 генераций диалог нового проекта создаёт проект без генерации и ведёт в «Оплату»; сервер в любом случае отвечает `402`. Подробно — SPEC §6.3.

### Этап 8. Полировка и запуск
- [x] 8.1 Публичный лендинг сервиса (все языки)
  - `src/app/[locale]/page.tsx` + `src/components/landing/`: первый экран с живым примером сайта (настоящий `SiteRenderer` кофейни, уменьшенный `ScaledFrame`, `inert` + `data-nosnippet`), «Как это работает», возможности, для кого, тарифы (цифры из `plans.ts`, тексты — `Billing.pricing`), вопросы, призыв, подвал. Тексты — `Landing.*`; все кнопки ведут в регистрацию.
  - ⚠️ Якоря лендинга (`how-it-works`, `platform-features`, `plans`, `questions`) не должны совпадать с id секций сайтов (`hero`, `faq`, `features` …) — пример сайта на той же странице.
  - SEO: `src/lib/seo.ts` (`appUrl()`, `languageAlternates()` — canonical + hreflang), `src/app/sitemap.ts`, `src/app/robots.ts` (кабинет, превью, API закрыты); шаблон заголовков `%s — AI Website Builder` в корневом layout. Адрес берётся из `NEXT_PUBLIC_APP_URL`.
  - Временная витрина `src/components/showcase/` и переводы `Showcase` удалены.
- [x] 8.2 Обработка ошибок, лимиты запросов, loading/empty-состояния, адаптивность
  - Ошибки страниц: `src/app/[locale]/error.tsx`, `dashboard/error.tsx` (общий `ErrorState` в `src/components/common/`, тексты `Errors.*`), `src/app/global-error.tsx` (без next-intl — тексты внутри файла). Загрузка раздела — `dashboard/loading.tsx`.
  - Лимиты API — `src/lib/rate-limit/` (`hitRateLimit(userId, bucket)`, числа — `buckets.ts`), таблица `rate_limits` (миграция `0003_rate_limits`). Подключены к ZIP, GitHub (выгрузка и подключение), Checkout и порталу Stripe; генерация и чат — свои лимиты (шаги 4.4, 5.2). Новый маршрут с внешними вызовами — добавьте ему bucket. Подробно — SPEC §7.
  - Пустые состояния и скелетоны уже были в разделах; кабинет проверен на ширине 375 px (ничего не вылезает).
- [x] 8.3 Тесты (схема, агенты на моках, webhook), проверка переводов
  - Переводы — `src/i18n/messages.test.ts`: одинаковые ключи без пустых строк, одинаковые подстановки ICU (`{count}`, plural), в uz-Cyrl нет латиницы, кроме названий (AI, GitHub, Pro …), uz-Cyrl в основном совпадает с транслитерацией uz. Новое латинское название в uz-Cyrl — добавьте в список разрешённых в тесте.
  - Маршруты API (`route.test.ts` рядом с маршрутом): generate (поток SSE в режиме заглушек, без ключа Gemini кредит не трогается, 402/409/429), chat, export/zip (настоящий архив), github/export, stripe/checkout, stripe/portal, stripe/webhook. Внешние сервисы и база — заглушки `vi.mock`.
  - Лимиты частоты проверены на ветке базы: 25 параллельных запросов → ровно 20 разрешено (атомарный UPSERT). Покрытие `src/lib` + `src/app/api` — ~70 % строк (`npm run test:coverage`); непокрыто в основном `db/queries` — они проверяются вживую.
- [x] 8.4 Деплой на Vercel: переменные окружения, Stripe webhook на прод-URL, доверенный домен в Neon Auth (`neon neon-auth domain add`), миграции на ветку `main`
  - Сайт: https://website-builder-eight-chi.vercel.app (проект Vercel `website-builder`, регион `fra1` — `vercel.json`). Код — публичный репозиторий https://github.com/zarina-cpu/website-builder; **каждый push в `main` сам публикует сайт**. Ручная публикация — `vercel deploy --prod`; логи — `vercel logs --since 30m`.
  - База одна для разработки и сайта — ветка Neon `main` (так решили): миграции применяются `npm run db:migrate` сразу для обоих, локальные проверки меняют настоящие данные.
  - Переменные Production в Vercel (`vercel env ls`): база, Neon Auth, `TOKEN_ENCRYPTION_KEY` (тот же, что локально — иначе не расшифровать токены GitHub), Gemini, Stripe (тестовый режим), `NEXT_PUBLIC_APP_URL` = адрес сайта, `STRIPE_WEBHOOK_SECRET` — от webhook на `/api/stripe/webhook` (создан через API Stripe, события `HANDLED_EVENTS`). `GENERATION_FAKE_AI` и `E2E_TEST_*` на сайт не переносятся.
  - ⚠️ Значения из `.env.local` переносить **без кавычек**: Next.js убирает их локально, Vercel — нет (из-за `"…"` в `DATABASE_URL` кабинет падал с React #441, `ENOTFOUND base`).
  - Neon Auth: адрес сайта — в доверенных (`neon neon-auth domain list`), localhost тоже разрешён.
  - GitHub: у сайта свой OAuth App «AI Website Builder» (callback `https://website-builder-eight-chi.vercel.app/api/github/callback`, токены без срока действия), ключи — только в Vercel; для localhost — отдельный OAuth App из `.env.local`.
  - Gemini — на бесплатном тарифе (так решили): при лимите запросов (429 «quota», 503 «high demand») генерация и чат отвечают `aiBusy` («подождите минуту»), кредит возвращается. Для стабильной работы с пользователями — включить оплату ключа в Google AI Studio. Схема ответа для Gemini упрощается (`src/lib/agents/gemini-schema.ts`: без лимитов длины — иначе «too many states»), лимиты проверяет Zod.
  - Админка `/dashboard/admin` (вне плана, 20.12.2026): сводка, оплаты, генерации (с запросами к AI), пользователи — только чтение. Доступ — по id из `ADMIN_USER_IDS` (`src/lib/admin/access.ts`, остальным 404), ссылка — в меню пользователя. Запросы по всем пользователям — только в `src/lib/db/queries/admin.ts`.
  - Осталось: свои OAuth-ключи Google вместо общих ключей Neon; настоящий приём платежей (Stripe не работает в Узбекистане); свой SMTP для писем Neon Auth.

### Этап 9. Конструктор для Free, AI — платно
Решения (19.12.2026): бесплатные AI-генерации при регистрации убираем; картинки — загрузка файла (Neon Object Storage) + ссылка; редактор умеет тексты, картинки, цвета, шрифты, вкл/выкл и порядок секций, добавление секций из каталога; к запуску 5–6 шаблонов (по 2 на тип). Ручные правки бесплатны для всех тарифов (в т. ч. Pro); сайт в обоих режимах — тот же JSON и те же компоненты секций, поэтому превью, версии, ZIP и GitHub работают без изменений.
- [x] 9.1 Тарифы и доступ: `canUseAi` (Pro или кредиты > 0), `FREE_SIGNUP_CREDITS = 0`, AI-генерация и чат закрыты для Free (сервер отвечает 402/403, UI — замок и «Перейти на Pro»), обновить `plans.ts`, «Оплату», тесты
  - `canUseAi()` (`src/lib/billing/access.ts`): Pro или есть кредиты. `FREE_SIGNUP_CREDITS = 0` (бонус в журнал не пишется; у старых пользователей кредиты остались). `POST /api/chat` для Free без кредитов → `402 aiRequired` (`getProfile()` в `queries/profiles.ts`); вместо чата — `ChatLocked` с кнопкой «Посмотреть тарифы». Генерация уже закрыта нулём кредитов (`402 noCredits`). Карточки тарифов и лендинг переписаны: Free = конструктор.
  - ⚠️ Колонка `profiles.bonus_credits` в БД всё ещё с `DEFAULT 5`; код всегда передаёт значение явно, поэтому на работу это не влияет. Миграцию `ALTER … SET DEFAULT 0` создаст следующий `npm run db:generate`.
- [x] 9.2 Шаблоны: 5–6 сайтов (JSON по `siteSchema`) в `src/lib/templates/`, галерея с превью при создании проекта, проект «из шаблона» → версия `source = template` (миграция)
  - `src/lib/templates/`: 6 шаблонов (coffee, app, clinic, repair, designer, photographer; по 2 на тип), `buildTemplateSite()`, `listTemplateCards()` (карточки для галереи без JSON сайта). Версия `source = template` — миграция `0005_site_templates` (она же ставит `bonus_credits DEFAULT 0`); применена к ветке Neon `main`. Проект из шаблона — `createProjectFromTemplateAction` (без AI и кредитов); диалог «Из шаблона» — `create-from-template-dialog.tsx` рядом с «Новый проект». Просмотр шаблонов — `/ru/dev/site-preview?site=<id>`.
  - ⚠️ `tsc --noEmit` с `incremental` иногда не видит новые ключи переводов — проверяйте `npx tsc --noEmit --incremental false`.
  - Не проверено в браузере: сам диалог и создание проекта (нужен вход под тестовым аккаунтом); проверены типы, тесты шаблонов и отрисовка каждого шаблона.
- [x] 9.3 Редактор текстов: панель свойств секции, тексты по языкам сайта (uz-Cyrl — автотранслитерация), сохранение версии `source = manual` через Server Action (проверка `siteSchema`, только владелец), выбор секции кликом в превью
  - Вкладка «Редактор» в рабочей области: `src/components/workspace/text-editor.tsx` (секции списком, поля выбранной секции на выбранном языке, «Сохранить» / «Сбросить»), выбор секции кликом в превью (`section-highlight.tsx` + `useEditorBridge` в `site-preview.tsx`). Логика — `src/lib/site-editor/` (чистые функции, тесты). Подробно — SPEC §1.3.
  - `saveTextEditsAction` → версия `source = manual` (миграция `0006_manual_edits`, применена к ветке Neon `main`); лимит `siteEdit` в `rate-limit/buckets.ts`. Правятся только существующие тексты (добавление пунктов и секций — шаг 9.6); uz-Cyrl автоматически из uz.
  - Не проверено в браузере целиком: сохранение из рабочей области (нужен вход). Проверены: форма редактора на демо-странице, тесты, запись версии и конфликт в настоящей базе.
- [x] 9.4 Редактор дизайна: цвета (с проверкой контраста) и шрифты (`FONT_NAMES`), живое превью
  - Вкладка «Дизайн»: `src/components/workspace/design-editor.tsx`; черновик виден в превью сразу (сообщение `theme-preview` во фрейм, `themeBaseVars()` в `site-sections/theme-vars.ts`), на сервер уходит по «Сохранить» (`saveThemeAction`, `applyThemeChange()` — контраст WCAG блокирует сохранение, у сайта с uz-Cyrl шрифты без қ ғ ҳ недоступны). Подробно — SPEC §1.3.
  - Не проверено в браузере целиком: сохранение из рабочей области (нужен вход). Проверены: подмена и возврат переменных темы во фрейме, тесты логики.
- [x] 9.5 Картинки: подключить Neon Object Storage, загрузка (тип/размер/лимиты, только владелец) и вставка по ссылке (белый список хостов в схеме), замена картинок в секциях
  - Бакет `site-images` (`public_read`) объявлен в `neon.ts` и создан на ветке `main` (`neon deploy`); ключи `AWS_*` теперь в `.env.local`. ⚠️ **Для работы загрузки на сайте те же `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` нужно добавить в Vercel (Production)**, без них `/api/images` отвечает 503 `notConfigured` (остальное работает).
  - `POST /api/images` (файл или ссылка, защита от SSRF, проверка типа по содержимому, ≤ 4 МБ), `src/lib/images/`; `ImageField` в редакторе: «Загрузить файл» / «По ссылке» → `replaceImageAction`. Хосты в схеме — `isAllowedImageUrl()`. Подробно — SPEC §1.3.
  - Не проверено в браузере: кнопки замены в рабочей области (нужен вход). Проверены вживую: загрузка в бакет, публичная выдача без ключа, удаление; тесты логики и SSRF-проверок. Объекты из проектов не удаляются (чистка — позже).
- [x] 9.6 Секции: включение/выключение, порядок, добавление из каталога 13 типов с готовыми значениями
  - Новое поле секции `hidden` (схема, `SiteRenderer`, контекст чат-агента). Логика — `src/lib/site-editor/sections.ts` (`applySectionOp`, каталог `defaultSection` для всех 13 типов), Server Action `sectionOpAction`, кнопки в строке секции во вкладке «Редактор» + «Добавить секцию». hero первым и footer последним — всегда. Подробно — SPEC §1.3.
  - Контакты и ссылки (21.12.2026): в открытой секции блок «Контакты и ссылки» — email, телефон, соцсети («Контакты», подвал) и адреса кнопок; `src/lib/site-editor/links.ts` (`listLinkFields`, `applyLinkEdits`, `normalizeHref`: почта → mailto:, «@имя» → профиль), сохраняются той же кнопкой через `saveTextEditsAction` (поле `links`). Подсказка чата (router) описывает настоящий интерфейс редактора.
  - Не проверено в браузере целиком: операции из рабочей области (нужен вход). Проверены: вид списка секций, тесты логики (все 13 типов проходят схему на всех наборах языков).
- [x] 9.7 Рабочая область: вкладки «Редактор» / «AI-чат» (у Free — приглашение на Pro), новый проект: Free — выбор шаблона, Pro — шаблон или AI-генерация
  - Вкладки рабочей области — «Редактор» (внутри: «Тексты и секции» / «Дизайн») · «AI-чат» (у Free — замок и «Посмотреть тарифы») · «Версии» (`workspace-view.tsx`).
  - Новый проект: «Из шаблона» доступен всем; «Создать с AI» — только Pro или с кредитами (`canUseAi`), у Free вместо него замок со ссылкой на «Оплату». Сервер тоже закрыт: `createProjectAction` → `aiRequired` без Pro/кредитов.
  - ⚠️ Старые проекты Free без сайта (созданные до 9.1) остаются пустыми — шаблон на них пока не накладывается.
  - Не проверено в браузере целиком: сам список проектов под входом. Проверены: вкладки и замок чата на демо-странице, типы и тесты.
- [x] 9.8 Лендинг, тарифы и тексты на 4 языках, PRD/SPEC, тесты, деплой
  - Лендинг (`Landing.*`), тарифы (`Billing.pricing.free`) и `Metadata.description` переписаны под «конструктор бесплатно, AI платно» на 4 языках; PRD (F0, тарифы, сценарий) и SPEC (тарифы, профиль) обновлены.
  - Проверено: tsc, eslint, i18n:check, тесты, `npm run build`. Деплой — только по команде пользователя: push в `main` публикует сайт (ключи `AWS_*` уже в Vercel; миграции 0004–0006 уже на общей ветке Neon).

---

- [x] 9.9 Единые кредиты вместо генераций и дневного лимита правок; новые карточки тарифов
  - Цены в `plans.ts`; списание и возврат — `src/lib/db/queries/credit-ledger.ts`. Миграция `0007_unified_credits` (значение `chat_edit`, остатки и журнал ×10). ⚠️ При выпуске: сначала `npm run db:migrate`, сразу затем push.

---

## ✅ Соглашения по коду

- TypeScript strict, без `any` без причины.
- Серверная логика — в Server Actions / Route Handlers; секреты не попадают в клиент.
- Все входные данные (формы, ответы AI, webhook) проверяются Zod.
- Компоненты — маленькие, переиспользуемые; Tailwind-классы, без инлайн-стилей.
- Коммиты небольшие и осмысленные, по одному на шаг.
