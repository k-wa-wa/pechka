import type { NuageUILabels } from "@nuage/ui";
import type { TFunction } from "./t";

/**
 * `@nuage/ui` 共通コンポーネント向けの読み上げラベル等を翻訳関数 `t()` から組み立てる。
 */
export function createNuageUILabels(t: TFunction): NuageUILabels {
  return {
    back: t("ui.back"),
    close: t("ui.close"),
    loading: t("ui.loading"),
    search: t("ui.search"),
    clear: t("ui.clear"),
    tabs: t("ui.tabs"),
    resizeAside: t("ui.resizeAside"),
    badgeCount: (count: number) => t("ui.badgeCount", { count }),
    prevPage: t("ui.prevPage"),
    nextPage: t("ui.nextPage"),
    page: t("ui.page"),
  };
}
