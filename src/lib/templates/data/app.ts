import type { SiteInput } from "@/lib/site-schema";

import { cta, pic, tx } from "../helpers";

/** Лендинг мобильного приложения / сервиса. */
export const appTemplate = {
  schemaVersion: 1,
  type: "landing",
  locales: ["ru", "en", "uz", "uz-Cyrl"],
  defaultLocale: "ru",
  brand: { name: tx("Taskly", "Taskly", "Taskly") },
  meta: {
    title: tx(
      "Taskly — планировщик задач для команды",
      "Taskly — task planner for teams",
      "Taskly — jamoa uchun vazifalar rejalashtiruvchisi",
    ),
    description: tx(
      "Задачи, сроки и командная работа в одном приложении. Начните бесплатно.",
      "Tasks, deadlines and teamwork in one app. Start for free.",
      "Vazifalar, muddatlar va jamoaviy ish bitta ilovada. Bepul boshlang.",
    ),
  },
  theme: {
    colors: {
      primary: "#4f46e5",
      primaryForeground: "#ffffff",
      secondary: "#eef2ff",
      accent: "#f59e0b",
      background: "#ffffff",
      foreground: "#1e1b4b",
      muted: "#f5f5ff",
      mutedForeground: "#5b5b7b",
      border: "#e0e0f5",
    },
    fonts: { heading: "Manrope", body: "Inter" },
    radius: "lg",
    spacing: "normal",
    shadow: "soft",
    style: "corporate",
  },
  nav: {
    items: [
      { label: tx("Возможности", "Features", "Imkoniyatlar"), href: "#features" },
      { label: tx("Тарифы", "Pricing", "Tariflar"), href: "#pricing" },
      { label: tx("Вопросы", "FAQ", "Savollar"), href: "#faq" },
    ],
  },
  pages: [
    {
      id: "page_home",
      slug: "home",
      title: tx("Главная", "Home", "Bosh sahifa"),
      sections: [
        {
          id: "hero",
          type: "hero",
          variant: "centered",
          props: {
            eyebrow: tx(
              "Новое: умные напоминания",
              "New: smart reminders",
              "Yangi: aqlli eslatmalar",
            ),
            title: tx(
              "Все задачи команды — в одном месте",
              "All your team's tasks in one place",
              "Jamoaning barcha vazifalari — bir joyda",
            ),
            subtitle: tx(
              "Ставьте задачи, назначайте сроки и следите за прогрессом. Без таблиц и бесконечных чатов.",
              "Create tasks, set deadlines and track progress. No spreadsheets, no endless chats.",
              "Vazifa qoʻying, muddat belgilang va jarayonni kuzating. Jadvallar va cheksiz chatlarsiz.",
            ),
            primaryCta: cta("Начать бесплатно", "Start for free", "Bepul boshlash", "#pricing"),
            secondaryCta: cta("Возможности", "See features", "Imkoniyatlar", "#features"),
            image: pic(
              "photo-1460925895917-afdab827c52f",
              "Ноутбук с графиками и задачами",
              "Laptop with charts and tasks",
              "Grafik va vazifalar koʻrsatilgan noutbuk",
            ),
          },
        },
        {
          id: "features",
          type: "features",
          variant: "grid",
          props: {
            title: tx(
              "Всё для работы без хаоса",
              "Everything for a calm workflow",
              "Tartibli ish uchun hammasi",
            ),
            items: [
              {
                icon: "check",
                title: tx("Простые задачи", "Simple tasks", "Oddiy vazifalar"),
                text: tx(
                  "Создавайте задачу за пару секунд и распределяйте по проектам.",
                  "Create a task in seconds and sort it into projects.",
                  "Vazifani bir necha soniyada yarating va loyihalarga ajrating.",
                ),
              },
              {
                icon: "calendar",
                title: tx("Сроки и напоминания", "Deadlines and reminders", "Muddat va eslatmalar"),
                text: tx(
                  "Приложение напомнит вовремя — ничего не потеряется.",
                  "The app reminds you in time — nothing gets lost.",
                  "Ilova oʻz vaqtida eslatadi — hech narsa yoʻqolmaydi.",
                ),
              },
              {
                icon: "users",
                title: tx("Работа в команде", "Teamwork", "Jamoada ishlash"),
                text: tx(
                  "Назначайте исполнителей, комментируйте и делитесь файлами.",
                  "Assign people, comment and share files.",
                  "Ijrochilarni tayinlang, izoh qoldiring va fayllarni ulashing.",
                ),
              },
              {
                icon: "chart-bar",
                title: tx("Отчёты", "Reports", "Hisobotlar"),
                text: tx(
                  "Видно, кто что сделал и где задержки.",
                  "See who did what and where the delays are.",
                  "Kim nima qilgani va qayerda kechikish borligi koʻrinadi.",
                ),
              },
              {
                icon: "smartphone",
                title: tx("Телефон и компьютер", "Phone and desktop", "Telefon va kompyuter"),
                text: tx(
                  "Данные синхронизируются между всеми устройствами.",
                  "Your data syncs across all devices.",
                  "Ma'lumotlar barcha qurilmalar orasida sinxronlanadi.",
                ),
              },
              {
                icon: "shield-check",
                title: tx("Безопасность", "Security", "Xavfsizlik"),
                text: tx(
                  "Данные шифруются, а доступом управляете вы.",
                  "Data is encrypted and you control access.",
                  "Ma'lumotlar shifrlanadi, kirishni esa siz boshqarasiz.",
                ),
              },
            ],
          },
        },
        {
          id: "pricing",
          type: "pricing",
          variant: "cards",
          props: {
            title: tx("Простые тарифы", "Simple pricing", "Oddiy tariflar"),
            subtitle: tx(
              "Начните бесплатно, переходите на платный тариф, когда команда вырастет.",
              "Start free and upgrade when your team grows.",
              "Bepul boshlang va jamoa kengayganda pullik tarifga oʻting.",
            ),
            plans: [
              {
                name: tx("Старт", "Starter", "Start"),
                price: tx("0 сум", "$0", "0 soʻm"),
                period: tx("навсегда", "forever", "doimiy"),
                features: [
                  tx("До 3 участников", "Up to 3 members", "3 tagacha ishtirokchi"),
                  tx("5 проектов", "5 projects", "5 ta loyiha"),
                  tx("Мобильное приложение", "Mobile app", "Mobil ilova"),
                ],
                cta: cta("Начать", "Get started", "Boshlash", "#faq"),
              },
              {
                name: tx("Команда", "Team", "Jamoa"),
                price: tx("49 000 сум", "$4", "49 000 soʻm"),
                period: tx("в месяц за человека", "per member / month", "oyiga bir kishi uchun"),
                features: [
                  tx("Безлимитные проекты", "Unlimited projects", "Cheksiz loyihalar"),
                  tx("Отчёты и аналитика", "Reports and analytics", "Hisobotlar va tahlil"),
                  tx("Приоритетная поддержка", "Priority support", "Ustuvor yordam"),
                ],
                cta: cta("Попробовать 14 дней", "Try 14 days", "14 kun sinash", "#faq"),
                highlighted: true,
              },
              {
                name: tx("Бизнес", "Business", "Biznes"),
                price: tx("Договорная", "Custom", "Kelishilgan"),
                features: [
                  tx("Свой сервер", "Your own server", "Oʻz serveringiz"),
                  tx("Единый вход (SSO)", "Single sign-on (SSO)", "Yagona kirish (SSO)"),
                  tx("Личный менеджер", "Personal manager", "Shaxsiy menejer"),
                ],
                cta: cta("Связаться", "Contact us", "Bogʻlanish", "#faq"),
              },
            ],
          },
        },
        {
          id: "reviews",
          type: "testimonials",
          variant: "single",
          props: {
            title: tx("Нам доверяют команды", "Teams trust us", "Jamoalar bizga ishonadi"),
            items: [
              {
                quote: tx(
                  "Перешли с таблиц на Taskly за один вечер. Теперь на планёрки уходит вдвое меньше времени.",
                  "We moved from spreadsheets to Taskly in one evening. Stand-ups take half the time now.",
                  "Jadvallardan Taskly’ga bir kechada oʻtdik. Endi yigʻilishlarga ikki baravar kam vaqt ketadi.",
                ),
                author: tx("Мадина Рашидова", "Madina Rashidova", "Madina Rashidova"),
                role: tx("руководитель студии", "studio lead", "studiya rahbari"),
              },
            ],
          },
        },
        {
          id: "faq",
          type: "faq",
          variant: "two-column",
          props: {
            title: tx("Частые вопросы", "FAQ", "Koʻp soʻraladigan savollar"),
            items: [
              {
                question: tx(
                  "Нужна ли карта для старта?",
                  "Do I need a card to start?",
                  "Boshlash uchun karta kerakmi?",
                ),
                answer: tx(
                  "Нет. Тариф «Старт» бесплатный, карта не нужна.",
                  "No. The Starter plan is free and needs no card.",
                  "Yoʻq. «Start» tarifi bepul, karta shart emas.",
                ),
              },
              {
                question: tx(
                  "Можно ли перенести задачи из других сервисов?",
                  "Can I import tasks from other tools?",
                  "Boshqa xizmatlardan vazifalarni koʻchirsa boʻladimi?",
                ),
                answer: tx(
                  "Да, импорт из CSV занимает пару минут.",
                  "Yes, CSV import takes a couple of minutes.",
                  "Ha, CSV importi bir necha daqiqa oladi.",
                ),
              },
            ],
          },
        },
        {
          id: "cta",
          type: "cta",
          variant: "split",
          props: {
            title: tx(
              "Наведите порядок в задачах сегодня",
              "Get your tasks in order today",
              "Vazifalarni bugunoq tartibga soling",
            ),
            text: tx(
              "Регистрация занимает минуту.",
              "Sign-up takes a minute.",
              "Roʻyxatdan oʻtish bir daqiqa oladi.",
            ),
            cta: cta("Начать бесплатно", "Start for free", "Bepul boshlash", "#pricing"),
          },
        },
        {
          id: "footer",
          type: "footer",
          variant: "columns",
          props: {
            tagline: tx("Задачи без хаоса.", "Tasks without chaos.", "Xaossiz vazifalar."),
            copyright: tx("© 2026 Taskly", "© 2026 Taskly", "© 2026 Taskly"),
            links: [
              { label: tx("Возможности", "Features", "Imkoniyatlar"), href: "#features" },
              { label: tx("Тарифы", "Pricing", "Tariflar"), href: "#pricing" },
              { label: tx("Вопросы", "FAQ", "Savollar"), href: "#faq" },
            ],
            socials: [{ network: "telegram", href: "https://t.me/taskly" }],
          },
        },
      ],
    },
  ],
} satisfies SiteInput;
