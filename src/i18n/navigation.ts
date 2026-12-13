import { createNavigation } from "next-intl/navigation";

import { routing } from "./routing";

/** Обёртки навигации Next.js, которые учитывают текущий язык. Используй их вместо next/link и next/navigation. */
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
