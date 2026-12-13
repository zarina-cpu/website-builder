# AI Website Builder

SaaS-платформа: опишите идею бизнеса простыми словами — AI сгенерирует готовый сайт (лендинг, бизнес-сайт или портфолио). Сайт можно дорабатывать через AI-чат, выгрузить в GitHub или скачать ZIP.

- Что и для кого строим — [PRD.md](PRD.md)
- Техническая спецификация — [SPEC.md](SPEC.md)
- Правила работы и пошаговый план — [CLAUDE.md](CLAUDE.md)

## Стек

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Supabase · LangGraph.js + Google Gemini · Stripe · Vercel

## Быстрый старт

Требуется **Node.js 22+**.

```bash
npm install
cp .env.example .env.local   # затем заполните ключи в .env.local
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
    supabase/  stripe/  github/
  i18n/                 # настройки мультиязычности
messages/               # переводы интерфейса (en, ru, uz, uz-Cyrl)
supabase/migrations/    # SQL-миграции базы
```
