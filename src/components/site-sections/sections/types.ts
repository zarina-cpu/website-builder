import type { SectionOf, SectionType } from "@/lib/site-schema";

import type { Translate } from "../primitives";

export type SectionProps<T extends SectionType> = { section: SectionOf<T>; t: Translate };
