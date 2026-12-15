import type { SiteInput } from "../site";

/**
 * Тестовый сайт: лендинг кофейни на ru / en / uz (+ uz-Cyrl получается транслитерацией).
 * Используется в тестах схемы и для превью рабочей области до подключения AI (шаг 3.3).
 */
const img = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1600&q=80`;

export const coffeeShopSite = {
  schemaVersion: 1,
  type: "landing",
  locales: ["ru", "en", "uz", "uz-Cyrl"],
  defaultLocale: "ru",
  brand: { name: { ru: "Тонг", en: "Tong", uz: "Tong" } },
  meta: {
    title: {
      ru: "Кофейня «Тонг» — Ташкент",
      en: "Tong Coffee — Tashkent",
      uz: "Tong qahvaxonasi — Toshkent",
    },
    description: {
      ru: "Свежая обжарка, домашняя выпечка и завтраки весь день в центре Ташкента.",
      en: "Fresh roast, homemade pastries and all-day breakfast in central Tashkent.",
      uz: "Toshkent markazida yangi qovurilgan qahva, uy pishiriqlari va kun boʻyi nonushta.",
    },
  },
  theme: {
    colors: {
      primary: "#7C4A2D",
      primaryForeground: "#FFFFFF",
      secondary: "#F3E9DF",
      accent: "#D98E04",
      background: "#FFFDF9",
      foreground: "#2A1E17",
      muted: "#F5EFE8",
      mutedForeground: "#6B5B50",
      border: "#E7DCCF",
    },
    fonts: { heading: "Lora", body: "Manrope" },
    radius: "lg",
    spacing: "airy",
    shadow: "soft",
    style: "elegant",
  },
  nav: {
    items: [
      { label: { ru: "О нас", en: "About", uz: "Biz haqimizda" }, href: "#about" },
      { label: { ru: "Меню", en: "Menu", uz: "Menyu" }, href: "#menu" },
      { label: { ru: "Отзывы", en: "Reviews", uz: "Fikrlar" }, href: "#reviews" },
      { label: { ru: "Контакты", en: "Contact", uz: "Aloqa" }, href: "#contact" },
    ],
  },
  pages: [
    {
      id: "page_home",
      slug: "home",
      title: { ru: "Главная", en: "Home", uz: "Bosh sahifa" },
      sections: [
        {
          id: "hero",
          type: "hero",
          variant: "split",
          props: {
            eyebrow: {
              ru: "Кофейня в центре Ташкента",
              en: "Coffee shop in central Tashkent",
              uz: "Toshkent markazidagi qahvaxona",
            },
            title: {
              ru: "Утро начинается с хорошего кофе",
              en: "Mornings start with great coffee",
              uz: "Tong yaxshi qahvadan boshlanadi",
            },
            subtitle: {
              ru: "Обжариваем зёрна сами, печём каждый день и доставляем по городу за 30 минут.",
              en: "We roast our own beans, bake every day and deliver across the city in 30 minutes.",
              uz: "Donlarni oʻzimiz qovuramiz, har kuni pishiramiz va shahar boʻylab 30 daqiqada yetkazamiz.",
            },
            primaryCta: {
              label: { ru: "Смотреть меню", en: "See the menu", uz: "Menyuni koʻrish" },
              href: "#menu",
            },
            secondaryCta: {
              label: { ru: "Как добраться", en: "Find us", uz: "Qanday borish" },
              href: "#contact",
            },
            image: {
              url: img("photo-1509042239860-f550ce710b93"),
              alt: {
                ru: "Чашка капучино на деревянном столе",
                en: "A cup of cappuccino on a wooden table",
                uz: "Yogʻoch stol ustidagi kapuchino",
              },
            },
          },
        },
        {
          id: "features",
          type: "features",
          variant: "grid",
          props: {
            title: {
              ru: "Почему к нам возвращаются",
              en: "Why people come back",
              uz: "Nega mijozlar qaytib keladi",
            },
            items: [
              {
                icon: "coffee",
                title: { ru: "Своя обжарка", en: "Our own roast", uz: "Oʻz qovurishimiz" },
                text: {
                  ru: "Свежие зёрна каждую неделю — от Эфиопии до Колумбии.",
                  en: "Fresh beans every week — from Ethiopia to Colombia.",
                  uz: "Har hafta yangi donlar — Efiopiyadan Kolumbiyagacha.",
                },
              },
              {
                icon: "cake",
                title: { ru: "Домашняя выпечка", en: "Homemade pastries", uz: "Uy pishiriqlari" },
                text: {
                  ru: "Круассаны и чизкейки печём каждое утро.",
                  en: "Croissants and cheesecakes baked every morning.",
                  uz: "Kruassan va chizkeyklarni har tong pishiramiz.",
                },
              },
              {
                icon: "truck",
                title: {
                  ru: "Доставка за 30 минут",
                  en: "Delivery in 30 minutes",
                  uz: "30 daqiqada yetkazish",
                },
                text: {
                  ru: "Привезём горячим в любую точку центра.",
                  en: "Delivered hot anywhere in the city centre.",
                  uz: "Markazning istalgan joyiga issiq holda yetkazamiz.",
                },
              },
            ],
          },
        },
        {
          id: "about",
          type: "about",
          variant: "text-image",
          props: {
            title: { ru: "О нас", en: "About us", uz: "Biz haqimizda" },
            text: {
              ru: "«Тонг» открылся в 2019 году как маленькая кофейня на шесть столиков. Сегодня это место, где встречаются друзья, работают фрилансеры и начинают день соседи.",
              en: "Tong opened in 2019 as a tiny coffee shop with six tables. Today it is where friends meet, freelancers work and neighbours start their day.",
              uz: "«Tong» 2019-yilda olti stolli kichik qahvaxona sifatida ochilgan. Bugun bu doʻstlar uchrashadigan, frilanserlar ishlaydigan va qoʻshnilar kunini boshlaydigan joy.",
            },
            image: {
              url: img("photo-1554118811-1e0d58224f24"),
              alt: {
                ru: "Интерьер кофейни",
                en: "Coffee shop interior",
                uz: "Qahvaxona interyeri",
              },
            },
            stats: [
              {
                value: "2019",
                label: { ru: "год открытия", en: "year opened", uz: "ochilgan yil" },
              },
              {
                value: "12",
                label: { ru: "сортов кофе", en: "coffee varieties", uz: "qahva navi" },
              },
              {
                value: "4.9",
                label: { ru: "рейтинг на картах", en: "maps rating", uz: "xaritalardagi reyting" },
              },
            ],
          },
        },
        {
          id: "menu",
          type: "services",
          variant: "cards",
          props: {
            title: { ru: "Меню", en: "Menu", uz: "Menyu" },
            subtitle: {
              ru: "Самое любимое у гостей",
              en: "Guest favourites",
              uz: "Mehmonlarning eng sevimlilari",
            },
            items: [
              {
                icon: "coffee",
                title: { ru: "Капучино", en: "Cappuccino", uz: "Kapuchino" },
                text: {
                  ru: "Двойной эспрессо и бархатное молоко.",
                  en: "Double espresso with velvety milk.",
                  uz: "Ikki karra espresso va mayin sut.",
                },
                price: { ru: "28 000 сум", en: "28,000 UZS", uz: "28 000 soʻm" },
              },
              {
                icon: "leaf",
                title: { ru: "Матча латте", en: "Matcha latte", uz: "Matcha latte" },
                text: {
                  ru: "Японская матча на овсяном молоке.",
                  en: "Japanese matcha with oat milk.",
                  uz: "Suli sutidagi yapon matchasi.",
                },
                price: { ru: "35 000 сум", en: "35,000 UZS", uz: "35 000 soʻm" },
              },
              {
                icon: "cake",
                title: { ru: "Чизкейк", en: "Cheesecake", uz: "Chizkeyk" },
                text: {
                  ru: "Классический нью-йоркский, по рецепту шефа.",
                  en: "Classic New York style, chef's recipe.",
                  uz: "Klassik Nyu-York uslubi, oshpaz retsepti.",
                },
                price: { ru: "32 000 сум", en: "32,000 UZS", uz: "32 000 soʻm" },
              },
            ],
          },
        },
        {
          id: "reviews",
          type: "testimonials",
          variant: "grid",
          props: {
            title: { ru: "Что говорят гости", en: "What guests say", uz: "Mehmonlar nima deydi" },
            items: [
              {
                quote: {
                  ru: "Лучший капучино в городе, а круассаны — как в Париже.",
                  en: "The best cappuccino in town, and the croissants are like in Paris.",
                  uz: "Shahardagi eng yaxshi kapuchino, kruassanlar esa xuddi Parijdagidek.",
                },
                author: { ru: "Дилноза", en: "Dilnoza", uz: "Dilnoza" },
                role: {
                  ru: "гость с 2020 года",
                  en: "guest since 2020",
                  uz: "2020-yildan beri mehmon",
                },
              },
              {
                quote: {
                  ru: "Удобно работать с ноутбуком: тихо, быстрый Wi-Fi и розетки у каждого стола.",
                  en: "Great for working: quiet, fast Wi-Fi and sockets at every table.",
                  uz: "Noutbuk bilan ishlash qulay: tinch, tez Wi-Fi va har stolda rozetka.",
                },
                author: { ru: "Тимур", en: "Timur", uz: "Temur" },
                role: { ru: "дизайнер", en: "designer", uz: "dizayner" },
              },
            ],
          },
        },
        {
          id: "faq",
          type: "faq",
          variant: "accordion",
          props: {
            title: { ru: "Частые вопросы", en: "FAQ", uz: "Koʻp soʻraladigan savollar" },
            items: [
              {
                question: {
                  ru: "Можно ли забронировать столик?",
                  en: "Can I book a table?",
                  uz: "Stol band qilsa boʻladimi?",
                },
                answer: {
                  ru: "Да, позвоните нам — держим бронь 15 минут.",
                  en: "Yes, call us — we hold bookings for 15 minutes.",
                  uz: "Ha, bizga qoʻngʻiroq qiling — bronni 15 daqiqa saqlaymiz.",
                },
              },
              {
                question: {
                  ru: "Есть ли растительное молоко?",
                  en: "Do you have plant milk?",
                  uz: "Oʻsimlik suti bormi?",
                },
                answer: {
                  ru: "Овсяное, миндальное и кокосовое — без доплаты.",
                  en: "Oat, almond and coconut — at no extra charge.",
                  uz: "Suli, bodom va kokos suti — qoʻshimcha toʻlovsiz.",
                },
              },
            ],
          },
        },
        {
          id: "cta",
          type: "cta",
          variant: "banner",
          props: {
            title: { ru: "Заходите на кофе", en: "Drop by for coffee", uz: "Qahvaga kiring" },
            text: {
              ru: "Каждый день с 8:00 до 22:00.",
              en: "Every day from 8:00 to 22:00.",
              uz: "Har kuni 8:00 dan 22:00 gacha.",
            },
            cta: {
              label: { ru: "Позвонить", en: "Call us", uz: "Qoʻngʻiroq qilish" },
              href: "tel:+998901234567",
            },
          },
        },
        {
          id: "contact",
          type: "contact",
          variant: "split",
          props: {
            title: { ru: "Контакты", en: "Contact", uz: "Aloqa" },
            email: "hello@tong.example",
            phone: "+998 90 123 45 67",
            address: {
              ru: "Ташкент, ул. Амира Темура, 15",
              en: "15 Amir Temur St, Tashkent",
              uz: "Toshkent, Amir Temur koʻchasi, 15",
            },
            hours: {
              ru: "Ежедневно 8:00–22:00",
              en: "Daily 8:00–22:00",
              uz: "Har kuni 8:00–22:00",
            },
            socials: [
              { network: "instagram", href: "https://instagram.com/tong.coffee" },
              { network: "telegram", href: "https://t.me/tongcoffee" },
            ],
          },
        },
        {
          id: "footer",
          type: "footer",
          variant: "simple",
          props: {
            tagline: {
              ru: "Кофе, выпечка и хорошее настроение.",
              en: "Coffee, pastries and good mood.",
              uz: "Qahva, pishiriq va yaxshi kayfiyat.",
            },
            copyright: {
              ru: "© 2026 Кофейня «Тонг»",
              en: "© 2026 Tong Coffee",
              uz: "© 2026 «Tong» qahvaxonasi",
            },
          },
        },
      ],
    },
  ],
} satisfies SiteInput;
