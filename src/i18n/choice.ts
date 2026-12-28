export type Language = "hr" | "en" | "de";
export const LANGUAGE_KEY = "pk-normal-language-v1";
export const isLanguage = (value: unknown): value is Language => value === "hr" || value === "en" || value === "de";
