/** Идентификаторы шаблонов — отдельно от самих сайтов, чтобы браузер не тянул их JSON. */
export const TEMPLATE_IDS = [
  "coffee",
  "app",
  "clinic",
  "repair",
  "designer",
  "photographer",
] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];
