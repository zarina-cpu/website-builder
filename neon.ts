import { defineConfig } from "@neon/config/v1";

/**
 * Инфраструктура Neon для веток базы (как Terraform):
 *   neon config plan  — что изменится;  neon deploy — применить и обновить .env.local.
 * Postgres есть в каждом проекте всегда; здесь объявляем дополнительные сервисы.
 */
export default defineConfig({
  // Neon Auth (Managed Better Auth): пользователи и сессии в схеме neon_auth.
  auth: true,
  // Картинки сайтов (шаг 9.5): загружает пользователь; читаются без ключа — их показывают сайты.
  buckets: {
    "site-images": { access: "public_read" },
  },
  // Ветки для разработки (dev-*) — дешёвые и удаляются сами через 7 дней.
  branch: (branch) => {
    if (branch.exists || !branch.name.startsWith("dev")) return {};
    return {
      ttl: "7d",
      postgres: {
        computeSettings: {
          autoscalingLimitMinCu: 0.25,
          autoscalingLimitMaxCu: 1,
          suspendTimeout: "5m",
        },
      },
    };
  },
});
