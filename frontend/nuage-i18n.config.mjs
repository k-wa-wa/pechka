/** @type {import('@nuage/ui/intl').NuageI18nConfig} */
export default {
  localesDir: "lib/i18n/locales",
  supportedLocales: ["ja", "en"],
  sourceLocale: "ja",
  generatedTypesFile: "lib/i18n/generated/messageArgs.ts",
  srcDir: ["app", "components", "lib"],
  i18nDir: "lib/i18n",
  hardcodedText: {
    allow: [
      // アプリケーション名（固有名詞）
      "pechka",
      // キーボードショートカット表記（全ロケール共通）
      "⌘K",
      // ドキュメント形式の固有名（非翻訳）
      "Markdown",
      "PDF",
    ],
  },
};
