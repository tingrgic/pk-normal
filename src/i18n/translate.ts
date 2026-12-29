import { late } from "../lib/late";
import type { Language } from "./choice";
export type { Language };
export { isLanguage } from "./choice";
export type Messages = Record<string, { en: string; de: string }>;
export const locales: Record<Language, string> = { hr: "hr-HR", en: "en-GB", de: "de-DE" };

// Croatian is the source text. The catalogue is fetched only when someone picks another language.
const messages: Messages = {};
export function registerTranslations(entries: Messages) {
  Object.assign(messages, entries);
}
let catalog: Promise<void> | undefined;
export function loadTranslations() {
  return (catalog ??= late("catalog", () => import("./catalog.json")).then(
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

const nouns = {
  dart: { hr: { one: "strelica", few: "strelice", other: "strelica" }, en: { one: "dart", other: "darts" }, de: { one: "Dart", other: "Darts" } },
  point: { hr: { one: "bod", few: "boda", other: "bodova" }, en: { one: "point", other: "points" }, de: { one: "Punkt", other: "Punkte" } },
};
/** "1 strelica, 2 strelice, 5 strelica": a number with its noun in the right form. */
export function counted(count: number, noun: keyof typeof nouns, language: Language): string {
  const forms: Partial<Record<Intl.LDMLPluralRule, string>> & { other: string } = nouns[noun][language];
  return `${count} ${forms[new Intl.PluralRules(locales[language]).select(count)] ?? forms.other}`;
}
