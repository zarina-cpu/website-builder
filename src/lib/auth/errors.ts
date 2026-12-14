/**
 * Ошибки Neon Auth → ключи переводов Auth.errors.*
 *
 * Клиент Neon Auth (@neon/auth) не возвращает { error }, а БРОСАЕТ исключение AuthApiError:
 *  - err.error.code — исходный код Better Auth (INVALID_EMAIL_OR_PASSWORD, …);
 *  - err.code — нормализованный код в стиле Supabase (invalid_credentials, …).
 * Поэтому вызовы authClient оборачиваем в try/catch и передаём сюда пойманное значение.
 */
const ERROR_KEYS: Record<string, AuthErrorKey> = {
  // Better Auth
  INVALID_EMAIL_OR_PASSWORD: "invalidCredentials",
  USER_ALREADY_EXISTS: "userExists",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "userExists",
  PASSWORD_TOO_SHORT: "passwordTooShort",
  INVALID_EMAIL: "invalidEmail",
  EMAIL_NOT_VERIFIED: "emailNotVerified",
  // Нормализованные (Supabase-style)
  invalid_credentials: "invalidCredentials",
  user_already_exists: "userExists",
  email_exists: "userExists",
  weak_password: "passwordTooShort",
  email_address_invalid: "invalidEmail",
  email_not_confirmed: "emailNotVerified",
};

export type AuthErrorKey =
  | "invalidCredentials"
  | "userExists"
  | "passwordTooShort"
  | "invalidEmail"
  | "emailNotVerified"
  | "generic";

function codeOf(value: unknown): string | undefined {
  if (value && typeof value === "object" && "code" in value && typeof value.code === "string") {
    return value.code;
  }
  return undefined;
}

export function authErrorKey(error: unknown): AuthErrorKey {
  const raw =
    error && typeof error === "object" && "error" in error ? codeOf(error.error) : undefined;
  const code = raw ?? codeOf(error);
  return (code && ERROR_KEYS[code]) || "generic";
}
