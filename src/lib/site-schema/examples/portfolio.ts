import type { SiteInput } from "../site";

/**
 * Второй тестовый сайт — портфолио фотографа (en / ru). Покрывает секции и варианты,
 * которых нет в coffee-shop: image-bg, projects, gallery, team, pricing, two-column и т. д.
 */
const img = (id: string, w = 1200) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`;
const alt = (en: string, ru: string) => ({ en, ru });

export const portfolioSite = {
  schemaVersion: 1,
  type: "portfolio",
  locales: ["en", "ru"],
  defaultLocale: "en",
  brand: { name: { en: "Aziz Karimov", ru: "Азиз Каримов" } },
  meta: {
    title: { en: "Aziz Karimov — Wedding photographer", ru: "Азиз Каримов — свадебный фотограф" },
    description: {
      en: "Wedding and portrait photography in Samarkand and across Uzbekistan.",
      ru: "Свадебная и портретная съёмка в Самарканде и по всему Узбекистану.",
    },
  },
  theme: {
    colors: {
      primary: "#111827",
      primaryForeground: "#ffffff",
      secondary: "#f3f4f6",
      accent: "#c2410c",
      background: "#ffffff",
      foreground: "#111827",
      muted: "#f9fafb",
      mutedForeground: "#6b7280",
      border: "#e5e7eb",
    },
    fonts: { heading: "Unbounded", body: "Inter" },
    radius: "sm",
    spacing: "normal",
    shadow: "none",
    style: "bold",
  },
  nav: {
    items: [
      { label: { en: "Work", ru: "Работы" }, href: "#work" },
      { label: { en: "Prices", ru: "Цены" }, href: "#prices" },
      { label: { en: "Contact", ru: "Контакты" }, href: "#contact" },
    ],
  },
  pages: [
    {
      id: "page_home",
      slug: "home",
      title: { en: "Home", ru: "Главная" },
      sections: [
        {
          id: "hero",
          type: "hero",
          variant: "image-bg",
          props: {
            eyebrow: {
              en: "Wedding photographer · Samarkand",
              ru: "Свадебный фотограф · Самарканд",
            },
            title: { en: "Your day, told in light", ru: "Ваш день, рассказанный светом" },
            subtitle: {
              en: "Honest, unposed wedding photography for couples who love real moments.",
              ru: "Честная репортажная съёмка для пар, которые ценят настоящие моменты.",
            },
            primaryCta: { label: { en: "Check dates", ru: "Узнать даты" }, href: "#contact" },
            image: {
              url: img("photo-1519741497674-611481863552", 2000),
              alt: alt("Newlyweds at sunset", "Молодожёны на закате"),
            },
          },
        },
        {
          id: "approach",
          type: "features",
          variant: "list",
          props: {
            title: { en: "How I work", ru: "Как я работаю" },
            subtitle: {
              en: "Calm, invisible and prepared.",
              ru: "Спокойно, незаметно и подготовленно.",
            },
            items: [
              {
                icon: "calendar",
                title: { en: "Planning call", ru: "Созвон-планирование" },
                text: {
                  en: "We go through the timeline and key people.",
                  ru: "Обсуждаем план дня и важных гостей.",
                },
              },
              {
                icon: "camera",
                title: { en: "The day", ru: "День съёмки" },
                text: {
                  en: "Up to 10 hours of coverage with backup gear.",
                  ru: "До 10 часов съёмки с запасной техникой.",
                },
              },
              {
                icon: "gift",
                title: { en: "Gallery in 3 weeks", ru: "Галерея за 3 недели" },
                text: {
                  en: "400+ edited photos in a private online gallery.",
                  ru: "400+ обработанных фото в личной онлайн-галерее.",
                },
              },
            ],
          },
        },
        {
          id: "work",
          type: "projects",
          variant: "grid",
          props: {
            title: { en: "Selected weddings", ru: "Избранные свадьбы" },
            items: [
              {
                title: { en: "Malika & Jasur", ru: "Малика и Жасур" },
                description: { en: "Registan at dawn.", ru: "Регистан на рассвете." },
                image: {
                  url: img("photo-1511285560929-80b456fea0bc"),
                  alt: alt("Couple at Registan", "Пара на Регистане"),
                },
                tags: [
                  { en: "Samarkand", ru: "Самарканд" },
                  { en: "Summer", ru: "Лето" },
                ],
              },
              {
                title: { en: "Nigora & Bekzod", ru: "Нигора и Бекзод" },
                description: {
                  en: "Garden ceremony in Tashkent.",
                  ru: "Церемония в саду в Ташкенте.",
                },
                image: {
                  url: img("photo-1465495976277-4387d4b0b4c6"),
                  alt: alt("Garden ceremony", "Церемония в саду"),
                },
                tags: [{ en: "Tashkent", ru: "Ташкент" }],
              },
              {
                title: { en: "Sara & Tom", ru: "Сара и Том" },
                description: {
                  en: "Destination wedding in Bukhara.",
                  ru: "Выездная свадьба в Бухаре.",
                },
                image: {
                  url: img("photo-1606216794074-735e91aa2c92"),
                  alt: alt("Couple in Bukhara", "Пара в Бухаре"),
                },
                href: "https://example.com/sara-tom",
              },
            ],
          },
        },
        {
          id: "gallery",
          type: "gallery",
          variant: "masonry",
          props: {
            title: { en: "Moments", ru: "Моменты" },
            images: [
              { url: img("photo-1522673607200-164d1b6ce486", 800), alt: alt("Rings", "Кольца") },
              { url: img("photo-1460978812857-470ed1c77af0", 800), alt: alt("Bouquet", "Букет") },
              {
                url: img("photo-1532712938310-34cb3982ef74", 800),
                alt: alt("First dance", "Первый танец"),
              },
              { url: img("photo-1525258946800-98cfd641d0de", 800), alt: alt("Guests", "Гости") },
              { url: img("photo-1529636798458-92182e662485", 800), alt: alt("Veil", "Фата") },
              {
                url: img("photo-1591604466107-ec97de577aff", 800),
                alt: alt("Table setting", "Сервировка"),
              },
            ],
          },
        },
        {
          id: "about",
          type: "about",
          variant: "centered",
          props: {
            title: { en: "Hi, I'm Aziz", ru: "Привет, я Азиз" },
            text: {
              en: "I have photographed over 200 weddings in ten years. I believe the best photos happen between the planned ones.",
              ru: "За десять лет я снял больше 200 свадеб. Лучшие кадры случаются между запланированными.",
            },
            stats: [
              { value: "200+", label: { en: "weddings", ru: "свадеб" } },
              { value: "10", label: { en: "years", ru: "лет" } },
            ],
          },
        },
        {
          id: "team",
          type: "team",
          variant: "grid",
          props: {
            title: { en: "The team", ru: "Команда" },
            members: [
              {
                name: { en: "Aziz", ru: "Азиз" },
                role: { en: "Lead photographer", ru: "Главный фотограф" },
                photo: {
                  url: img("photo-1500648767791-00dcc994a43e", 600),
                  alt: alt("Aziz", "Азиз"),
                },
              },
              {
                name: { en: "Kamola", ru: "Камола" },
                role: { en: "Second shooter", ru: "Второй фотограф" },
                photo: {
                  url: img("photo-1494790108377-be9c29b29330", 600),
                  alt: alt("Kamola", "Камола"),
                },
              },
            ],
          },
        },
        {
          id: "prices",
          type: "pricing",
          variant: "cards",
          props: {
            title: { en: "Packages", ru: "Пакеты" },
            plans: [
              {
                name: { en: "Ceremony", ru: "Церемония" },
                price: { en: "$600", ru: "$600" },
                features: [
                  { en: "4 hours", ru: "4 часа" },
                  { en: "200 photos", ru: "200 фото" },
                ],
                cta: { label: { en: "Book", ru: "Забронировать" }, href: "#contact" },
              },
              {
                name: { en: "Full day", ru: "Весь день" },
                price: { en: "$1,200", ru: "$1 200" },
                features: [
                  { en: "10 hours", ru: "10 часов" },
                  { en: "400+ photos", ru: "400+ фото" },
                  { en: "Second shooter", ru: "Второй фотограф" },
                ],
                cta: { label: { en: "Book", ru: "Забронировать" }, href: "#contact" },
                highlighted: true,
              },
              {
                name: { en: "Elopement", ru: "Свадьба вдвоём" },
                price: { en: "$400", ru: "$400" },
                features: [
                  { en: "2 hours", ru: "2 часа" },
                  { en: "100 photos", ru: "100 фото" },
                ],
              },
            ],
          },
        },
        {
          id: "services",
          type: "services",
          variant: "list",
          props: {
            title: { en: "Extras", ru: "Дополнительно" },
            items: [
              {
                title: { en: "Photo album", ru: "Фотокнига" },
                text: { en: "30 pages, linen cover.", ru: "30 страниц, льняная обложка." },
                price: { en: "$150", ru: "$150" },
              },
              {
                title: { en: "Engagement shoot", ru: "Love story" },
                text: { en: "One hour before the wedding.", ru: "Час съёмки до свадьбы." },
                price: { en: "$200", ru: "$200" },
              },
            ],
          },
        },
        {
          id: "testimonial",
          type: "testimonials",
          variant: "single",
          props: {
            title: { en: "Kind words", ru: "Отзывы" },
            items: [
              {
                quote: {
                  en: "We cried looking at the gallery. Every moment is there.",
                  ru: "Мы плакали, листая галерею. Там каждый момент.",
                },
                author: { en: "Malika", ru: "Малика" },
                role: { en: "bride, 2025", ru: "невеста, 2025" },
              },
            ],
          },
        },
        {
          id: "faq",
          type: "faq",
          variant: "two-column",
          props: {
            title: { en: "Questions", ru: "Вопросы" },
            items: [
              {
                question: { en: "Do you travel?", ru: "Выезжаете в другие города?" },
                answer: {
                  en: "Yes, anywhere in Uzbekistan and abroad.",
                  ru: "Да, по всему Узбекистану и за рубеж.",
                },
              },
              {
                question: { en: "How do I book?", ru: "Как забронировать?" },
                answer: {
                  en: "A 30% deposit secures your date.",
                  ru: "Предоплата 30% закрепляет дату.",
                },
              },
            ],
          },
        },
        {
          id: "cta",
          type: "cta",
          variant: "split",
          props: {
            title: { en: "Planning a wedding in 2027?", ru: "Планируете свадьбу в 2027?" },
            text: { en: "Popular dates go fast.", ru: "Популярные даты быстро заканчиваются." },
            cta: {
              label: { en: "Write to me", ru: "Написать" },
              href: "mailto:hello@aziz.example",
            },
            secondaryCta: {
              label: { en: "Telegram", ru: "Telegram" },
              href: "https://t.me/azizphoto",
            },
          },
        },
        {
          id: "contact",
          type: "contact",
          variant: "simple",
          props: {
            title: { en: "Contact", ru: "Контакты" },
            text: { en: "I reply within a day.", ru: "Отвечаю в течение дня." },
            email: "hello@aziz.example",
            socials: [{ network: "instagram", href: "https://instagram.com/azizphoto" }],
          },
        },
        {
          id: "footer",
          type: "footer",
          variant: "columns",
          props: {
            tagline: {
              en: "Wedding photographer in Samarkand.",
              ru: "Свадебный фотограф в Самарканде.",
            },
            copyright: { en: "© 2026 Aziz Karimov", ru: "© 2026 Азиз Каримов" },
            links: [
              { label: { en: "Work", ru: "Работы" }, href: "#work" },
              { label: { en: "Prices", ru: "Цены" }, href: "#prices" },
            ],
            socials: [{ network: "telegram", href: "https://t.me/azizphoto" }],
          },
        },
      ],
    },
  ],
} satisfies SiteInput;
