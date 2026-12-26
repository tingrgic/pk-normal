export type Language = "hr" | "en" | "de";
export type Messages = Record<string, { en: string; de: string }>;
export const locales: Record<Language, string> = { hr: "hr-HR", en: "en-GB", de: "de-DE" };
export const isLanguage = (value: unknown): value is Language => value === "hr" || value === "en" || value === "de";

// Croatian is the source text. The catalogue is fetched only when someone picks another language.
const messages: Messages = {};
export function registerTranslations(entries: Messages) {
  Object.assign(messages, entries);
}
let catalog: Promise<void> | undefined;
export function loadTranslations() {
  return (catalog ??= import("./catalog.json").then(
    (module) => registerTranslations(module.default as Messages),
    (error) => {
      catalog = undefined;
      throw error;
    },
  ));
}
export function translate(text: string, language: Language, values: Record<string, string | number> = {}): string {
  const key = text.replace(/\s+/g, " ").trim();
  let result = language === "hr" ? text : messages[key]?.[language];
  if (result === undefined) result = text;
  else if (language !== "hr") result = (text.match(/^\s+/)?.[0] || "") + result + (text.match(/\s+$/)?.[0] || "");
  return result.replace(/\{(\w+)\}/g, (match, name: string) => (Object.hasOwn(values, name) ? String(values[name]) : match));
}
