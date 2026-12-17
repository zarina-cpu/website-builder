import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Geist, Geist_Mono } from "next/font/google";
import { locale } from "next/root-params";

import { AppProviders } from "@/components/providers/app-providers";
import { routing } from "@/i18n/routing";
import { appUrl } from "@/lib/seo";

import "../globals.css";

// Кириллица нужна для ru и uz-Cyrl, latin-ext — для узбекской латиницы (oʻ, gʻ).
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin", "latin-ext", "cyrillic"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin", "latin-ext", "cyrillic"],
});

// С Cache Components у корневого параметра должен быть хотя бы один статический вариант.
export function generateStaticParams() {
  return routing.locales.map((l) => ({ locale: l }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Metadata");
  return {
    metadataBase: new URL(appUrl()),
    title: { default: t("title"), template: `%s — ${t("title")}` },
    description: t("description"),
  };
}

export default async function RootLayout({ children }: LayoutProps<"/[locale]">) {
  // Неизвестный язык уже отсекается в src/i18n/request.ts (notFound).
  const lang = await locale();

  return (
    // suppressHydrationWarning: next-themes ставит класс темы на <html> до гидрации.
    <html
      lang={lang}
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <NextIntlClientProvider>
          <AppProviders>{children}</AppProviders>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
