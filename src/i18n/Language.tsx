import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { isLanguage, loadTranslations, locales, translate, type Language } from "./translate";

export const LANGUAGE_KEY = "pk-normal-language-v1";
/** Croatian one-letter words (u, s, i…) stay with the next word instead of ending a line. */
const onScreen = (text: string, language: Language) =>
  language === "hr" ? text.replace(/(^|\s)([aiosukvz]) (?=\S)/gi, "$1$2\u00a0") : text;
type Translate = (text: string, values?: Record<string, string | number>) => string;
const LanguageContext = createContext({
  language: "hr" as Language,
  locale: locales.hr,
  setLanguage: (_: Language) => {},
  t: ((text, values) => onScreen(translate(text, "hr", values), "hr")) as Translate,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  // The first client render matches the Croatian prerendered HTML; the saved choice follows.
  const [language, setCurrent] = useState<Language>("hr");
  const wanted = useRef<Language>("hr");
  const show = useCallback((value: Language) => {
    wanted.current = value;
    if (value === "hr") return setCurrent("hr");
    loadTranslations().then(
      () => { if (wanted.current === value) setCurrent(value); },
      () => { /* Offline: the page stays readable in the current language. */ },
    );
  }, []);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(LANGUAGE_KEY);
      if (isLanguage(saved)) show(saved);
    } catch { /* The choice still works for this visit. */ }
  }, [show]);
  const setLanguage = useCallback((value: Language) => {
    show(value);
    try { localStorage.setItem(LANGUAGE_KEY, value); } catch { /* As above. */ }
  }, [show]);
  const t = useCallback<Translate>((text, values) => onScreen(translate(text, language, values), language), [language]);
  useEffect(() => {
    document.documentElement.lang = language;
    const metadata = () => {
      document.title = t(location.hash === "#brojac" ? "Brojač pikada | PK Normal" : "Pikado klub Normal, Zagreb");
    };
    metadata();
    window.addEventListener("hashchange", metadata);
    return () => window.removeEventListener("hashchange", metadata);
  }, [language, t]);
  return (
    <LanguageContext.Provider value={{ language, locale: locales[language], setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}
export const useLanguage = () => useContext(LanguageContext);

const names = { hr: "Hrvatski", en: "English", de: "Deutsch" } as const;
export function LanguageSwitcher() {
  const { language, setLanguage, t } = useLanguage();
  return (
    <div className="languages" role="group" aria-label={t("Jezik stranice")}>
      {(["hr", "en", "de"] as const).map((code) => (
        <button key={code} type="button" lang={code} data-feel="press" aria-label={names[code]} aria-pressed={language === code} onClick={() => setLanguage(code)}>
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
