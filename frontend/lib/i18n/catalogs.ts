import enMessages from "./locales/en.json";
import jaMessages from "./locales/ja.json";

export type Language = "ja" | "en";

export const DEFAULT_LANGUAGE: Language = "en";

const LOCALE_CATALOGS: Record<Language, Record<string, string>> = {
  ja: jaMessages,
  en: enMessages,
};

/**
 * 指定ロケールに対応する翻訳メッセージカタログを返す。
 */
export function getMessages(locale: Language): Record<string, string> {
  return LOCALE_CATALOGS[locale];
}
