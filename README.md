# AI Website Builder

SaaS-платформа: опишите идею бизнеса простыми словами — AI сгенерирует готовый сайт (лендинг, бизнес-сайт или портфолио). Сайт можно дорабатывать через AI-чат, выгрузить в GitHub или скачать ZIP.

- Что и для кого строим — [PRD.md](PRD.md)
- Техническая спецификация — [SPEC.md](SPEC.md)
- Правила работы и пошаговый план — [CLAUDE.md](CLAUDE.md)

## Стек

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Neon (Postgres + Auth) · Drizzle ORM · LangGraph.js + Google Gemini · Stripe · Vercel

## Быстрый старт

Требуется **Node.js 22+**.

```bash
npm install
neon link                    # привязать папку к проекту Neon (нужен `neon login`)
                             # — переменные базы сами попадут в .env.local
cp .env.example .env.local   # если .env.local ещё нет; затем заполните остальные ключи
npm run db:check             # проверить подключение к базе
npm run dev                  # http://localhost:3000
```

> `.env.local` содержит секреты и игнорируется git. Никогда не коммитьте его.

## Команды

| Команда | Что делает |
|---|---|
| `npm run dev` | Dev-сервер с горячей перезагрузкой |
| `npm run build` | Production-сборка |
| `npm start` | Запуск собранного проекта |
| `npm run lint` | Проверка кода ESLint |
| `npm run typecheck` | Проверка типов TypeScript |
| `npm run format` | Форматирование Prettier |
| `npm run format:check` | Проверка форматирования |
| `npm run i18n:check` | Проверка, что переводы совпадают во всех языках |
| `npm run db:check` | Проверка подключения к Neon (Postgres + Auth) |
| `npm run db:generate` / `db:migrate` | Создать / применить миграции базы |
| `npm run db:studio` | Просмотр базы в браузере |
| `npm run ai:check` | Проверка ключа Gemini: по одному запросу к каждой модели (нужен `GOOGLE_API_KEY`) |
| `npm run mcp:check` | Проверка GitHub MCP: подключение, нужные инструменты, `get_me`. Только чтение, репозитории не создаются (нужен `GITHUB_TEST_TOKEN`) |

### Переменная `GITHUB_TEST_TOKEN`

Нужна только для `npm run mcp:check`; сайту она не нужна.

- Это личный токен доступа GitHub (PAT). Создайте его в GitHub → Settings → Developer settings → Personal access tokens. Для `mcp:check` хватает прав на чтение; для настоящей выгрузки через MCP нужен доступ `repo`.
- Запишите его в `.env.local` одной строкой, без кавычек: `GITHUB_TEST_TOKEN=ваш_токен`. В `.env.example` ключ есть с пустым значением.
- Не коммитьте токен и не вставляйте его в код или чат. Скрипт нигде его не выводит.

## Структура

```
src/
  app/                  # маршруты Next.js (App Router)
  components/
    ui/                 # базовые UI-компоненты (shadcn/ui)
    dashboard/          # компоненты дашборда
    site-sections/      # секции генерируемых сайтов
  lib/
    agents/             # AI-агенты (LangGraph.js + Gemini)
    site-schema/        # Zod-схема сайта
    export/             # генерация кода сайта (GitHub / ZIP)
    db/  auth/  stripe/  github/
  i18n/                 # настройки мультиязычности
messages/               # переводы интерфейса (en, ru, uz, uz-Cyrl)
drizzle/                # SQL-миграции базы (drizzle-kit)
neon.ts                 # сервисы Neon как код
```
