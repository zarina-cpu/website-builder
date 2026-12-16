/** Результат подключения GitHub в адресе «Интеграций» (?github=…) — общий для сервера и браузера. */
export const GITHUB_CONNECT_RESULTS = [
  "connected",
  "denied",
  "notConfigured",
  "state",
  "exchange",
  "scope",
  "user",
  "error",
] as const;
export type GitHubConnectResult = (typeof GITHUB_CONNECT_RESULTS)[number];
