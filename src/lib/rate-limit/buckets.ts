/** Лимиты частоты запросов к API (на пользователя). Генерация и чат — свои лимиты. */
export const RATE_LIMITS = {
  zipExport: { max: 20, windowSeconds: 600 },
  githubExport: { max: 10, windowSeconds: 600 },
  githubConnect: { max: 10, windowSeconds: 600 },
  checkout: { max: 10, windowSeconds: 600 },
  portal: { max: 20, windowSeconds: 600 },
  siteEdit: { max: 120, windowSeconds: 600 },
  imageUpload: { max: 40, windowSeconds: 600 },
} as const satisfies Record<string, { max: number; windowSeconds: number }>;

export type RateLimitBucket = keyof typeof RATE_LIMITS;

/** Код ошибки и HTTP-статус, общие для всех маршрутов. */
export const RATE_LIMITED = "rateLimited" as const;
