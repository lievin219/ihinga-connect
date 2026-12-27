import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { Language } from "../api/client";
import { common } from "./common";

export type Catalogue = Record<string, string>;
export interface Messages {
  en: Catalogue;
  rw: Catalogue;
}

const catalogues: Record<Language, Catalogue> = { en: {}, rw: {} };

/** Each feature registers its own texts so they live next to the feature. */
export function registerMessages(messages: Messages) {
  Object.assign(catalogues.en, messages.en);
  Object.assign(catalogues.rw, messages.rw);
}

registerMessages(common);

export type Translate = (key: string, vars?: Record<string, string | number>) => string;

export function translate(language: Language, key: string, vars?: Record<string, string | number>) {
  const template = catalogues[language][key] ?? catalogues.en[key] ?? key;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

const LANGUAGE_KEY = "ihinga.language";

function initialLanguage(): Language {
  const stored = localStorage.getItem(LANGUAGE_KEY);
  return stored === "en" || stored === "rw" ? stored : "rw";
}

interface I18nValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: Translate;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(initialLanguage);

  const setLanguage = useCallback((next: Language) => {
    localStorage.setItem(LANGUAGE_KEY, next);
    document.documentElement.lang = next;
    setLanguageState(next);
  }, []);

  const t = useCallback<Translate>((key, vars) => translate(language, key, vars), [language]);
  const value = useMemo(() => ({ language, setLanguage, t }), [language, setLanguage, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used inside I18nProvider");
  return value;
}
