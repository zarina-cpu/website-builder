import type { AppLocale } from "@/i18n/routing";

import type messages from "../messages/ru.json";

// Типизация next-intl: автодополнение и проверка ключей переводов (эталон — ru.json).
declare module "next-intl" {
  interface AppConfig {
    Locale: AppLocale;
    Messages: typeof messages;
  }
}
