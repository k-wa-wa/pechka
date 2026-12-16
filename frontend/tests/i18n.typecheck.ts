import { createT as createCoreT } from "@nuage/ui/intl";
import { createIntl, createIntlCache, type IntlShape } from "react-intl";
import { createT, type MessageId, type TFunction } from "@/lib/i18n/t";

// createIntl（非React）と react-intl の IntlShape の両方で createT が使えることを検証する
export function verifyIntlInteroperability(reactIntl: IntlShape): TFunction[] {
  const coreIntl = createIntl({ locale: "ja", messages: {} }, createIntlCache());
  return [createT(coreIntl), createT(reactIntl)];
}

// 翻訳キー・引数契約（12 ケース）を @ts-expect-error で検証する
export function verifyAppMessageTypeContracts(t: TFunction, flag: boolean, part: string): void {
  // 1. 引数不要の ID
  const title: string = t("admin.title");
  void title;

  // 2. 引数ありの ID
  t("search.results.empty", { query: "video" });
  t("contentDetail.durationText", { minutes: 3, seconds: 42 });
  t("ui.badgeCount", { count: 3 });

  // 3. 存在しない ID
  // @ts-expect-error 存在しない ID は型エラー
  t("admin.doesNotExist");

  // 4. 引数の渡し忘れ
  // @ts-expect-error 必須引数の渡し忘れは型エラー
  t("search.results.empty");

  // 5. 引数の型違い
  // @ts-expect-error count は number であり string は不可
  t("ui.badgeCount", { count: "3" });

  // 6. 引数の名前違い
  // @ts-expect-error 引数名が誤っているため型エラー
  t("ui.badgeCount", { total: 3 });

  // 7. 余分な引数
  // @ts-expect-error 定義外の余分なプロパティは型エラー
  t("ui.badgeCount", { count: 3, extra: true });

  // 8. 引数の要らない文言に引数を渡す
  // @ts-expect-error 引数不要の ID に空オブジェクトを渡すのは型エラー
  t("admin.title", {});
  // @ts-expect-error 引数不要の ID に引数を渡すのは型エラー
  t("admin.title", { count: 1 });

  // 9. 値で選んだ ID（和集合）で、引数の要る文言が混ざっているのに渡さない
  const mixedId: "admin.title" | "ui.badgeCount" = flag ? "admin.title" : "ui.badgeCount";
  // @ts-expect-error 引数が必要な候補が含まれるため引数なしは型エラー
  t(mixedId);

  // 10. 文字列（string 型）を組み立てた ID
  const dynamicId = `admin.${part}`;
  // @ts-expect-error 動的に組み立てた string 型 ID は型エラー
  t(dynamicId);

  // 11. 値で選んだ ID に、全部の文言に足りる引数を渡す
  t(mixedId, { count: 3 });

  const multiArgUnion: "contentDetail.durationText" | "subtitleEditor.trackMetaText" = flag
    ? "contentDetail.durationText"
    : "subtitleEditor.trackMetaText";
  t(multiArgUnion, { minutes: 1, seconds: 2, count: 3, language: "ja", model: "whisper" });
  // @ts-expect-error 片方の候補の引数 model 等が足りないため型エラー
  t(multiArgUnion, { minutes: 1, seconds: 2 });

  // 12. 値で選んだ ID が、引数の要らない文言だけ
  const noArgUnion = (flag ? "home.title" : "admin.title") satisfies MessageId;
  t(noArgUnion);
  // @ts-expect-error 引数不要の和集合に引数を渡すのは型エラー
  t(noArgUnion, { count: 1 });
}

// select / date / time を含む汎用 createT の型検証
type SampleArgs = {
  "sample.selectStrict": { kind: "video" | "document" };
  "sample.selectWithOther": { kind: "video" | "document" | string };
  "sample.when": { at: Date | number };
};

export function verifyCoreGenericContracts(intl: Parameters<typeof createCoreT>[0]): void {
  const t = createCoreT<SampleArgs>(intl);
  t("sample.selectStrict", { kind: "video" });
  // @ts-expect-error select のリテラル外（other なし）は型エラー
  t("sample.selectStrict", { kind: "unknown" });

  t("sample.selectWithOther", { kind: "custom" });
  t("sample.when", { at: new Date() });
  t("sample.when", { at: Date.now() });
  // @ts-expect-error Date | number に string は不可
  t("sample.when", { at: "2026-12-15" });
}
