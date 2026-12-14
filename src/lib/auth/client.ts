import { createAuthClient } from "@neon/auth/next";

/**
 * Neon Auth — клиент для браузера (Client Components).
 * Ходит в наш же домен (/api/auth/*). Методы Better Auth:
 * signIn.email, signUp.email, signIn.social, signOut, useSession.
 */
export const authClient = createAuthClient();
