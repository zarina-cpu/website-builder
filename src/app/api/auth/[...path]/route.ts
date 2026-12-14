import { auth } from "@/lib/auth/server";

// Прокси к Neon Auth: вход, регистрация, выход, OAuth-callback, получение сессии.
// Браузер общается только с нашим доменом (/api/auth/*), cookie сессии — httpOnly.
export const { GET, POST, PUT, DELETE, PATCH } = auth.handler();
