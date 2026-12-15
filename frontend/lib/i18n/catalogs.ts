import { createIntl, createIntlCache } from "react-intl/server";
import enMessages from "./locales/en.json";
import jaMessages from "./locales/ja.json";
import type { TFunction } from "./t";

export type Language = "ja" | "en";

export const DEFAULT_LANGUAGE: Language = "en";

const LOCALE_CATALOGS: Record<Language, Record<string, string>> = {
  ja: jaMessages,
  en: enMessages,
};

const serverIntlCache = createIntlCache();

/**
 * 指定ロケールに対応する翻訳メッセージカタログを返す。
 */
export function getMessages(locale: Language): Record<string, string> {
  return LOCALE_CATALOGS[locale];
}

/**
 * Server Component / Metadata 向けの型付き翻訳関数 `t()` を返す（`@nuage/ui/intl` の `"use client"` 境界を避けるため）。
 */
export function getServerT(locale: Language = DEFAULT_LANGUAGE): TFunction {
  const intl = createIntl(
    {
      locale,
      defaultLocale: DEFAULT_LANGUAGE,
      messages: getMessages(locale),
    },
    serverIntlCache,
  );
  return ((id: string, ...args: [Record<string, unknown>?]) => {
    const values = args[0] as Parameters<typeof intl.formatMessage>[1];
    return String(intl.formatMessage({ id }, values));
  }) as TFunction;
}
