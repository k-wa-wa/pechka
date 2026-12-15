"use client";

import type { NuageUILabels } from "@nuage/ui";
import type React from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createIntl, createIntlCache, IntlProvider } from "react-intl";
import { DEFAULT_LANGUAGE, getMessages, type Language } from "./catalogs";
import { createT } from "./t";
import { createNuageUILabels } from "./uiLabels";
import { useT } from "./useT";

export type { Language } from "./catalogs";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  uiLabels: NuageUILabels;
}

const defaultUiLabels = createNuageUILabels(
  createT(
    createIntl(
      {
        locale: DEFAULT_LANGUAGE,
        defaultLocale: DEFAULT_LANGUAGE,
        messages: getMessages(DEFAULT_LANGUAGE),
      },
      createIntlCache(),
    ),
  ),
);

const LanguageContext = createContext<LanguageContextType>({
  language: DEFAULT_LANGUAGE,
  setLanguage: () => {},
  uiLabels: defaultUiLabels,
});

function LanguageContextInner({
  language,
  setLanguage,
  children,
}: {
  language: Language;
  setLanguage: (lang: Language) => void;
  children: React.ReactNode;
}) {
  const t = useT();
  const uiLabels = useMemo(() => createNuageUILabels(t), [t]);
  const value = useMemo(
    () => ({ language, setLanguage, uiLabels }),
    [language, setLanguage, uiLabels],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/**
 * 表示言語の状態管理（`localStorage` 永続化）と `react-intl` の `IntlProvider` を統合する。
 */
export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(DEFAULT_LANGUAGE);

  useEffect(() => {
    const saved = localStorage.getItem("pechka_lang") as Language | null;
    if (saved === "ja" || saved === "en") {
      setLanguageState(saved);
    } else {
      setLanguageState(DEFAULT_LANGUAGE);
    }
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem("pechka_lang", lang);
  }, []);

  return (
    <IntlProvider
      locale={language}
      defaultLocale={DEFAULT_LANGUAGE}
      messages={getMessages(language)}
    >
      <LanguageContextInner language={language} setLanguage={setLanguage}>
        {children}
      </LanguageContextInner>
    </IntlProvider>
  );
}

/**
 * 現在の表示言語・切り替え関数・`@nuage/ui` 共通ラベルを取得する。
 */
export function useLanguage() {
  return useContext(LanguageContext);
}
