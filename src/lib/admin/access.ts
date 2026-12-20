/**
 * Доступ к админке — по id пользователя Neon Auth из ADMIN_USER_IDS (через запятую).
 * Именно id, а не email: id нельзя «занять», зарегистрировавшись с чужой почтой.
 * Переменная только серверная (без NEXT_PUBLIC_), в браузере её нет.
 */
export function parseAdminIds(raw: string | undefined): Set<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((id) => id.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function isAdminId(userId: string | null | undefined, raw: string | undefined) {
  if (!userId) return false;
  return parseAdminIds(raw).has(userId.toLowerCase());
}

/** Пользователь — администратор сервиса? */
export function isAdmin(userId: string | null | undefined) {
  return isAdminId(userId, process.env.ADMIN_USER_IDS);
}
