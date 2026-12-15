import { createIntl, createIntlCache } from "react-intl";
import { describe, expect, it } from "vitest";
import { getMessages } from "./catalogs";
import { createT } from "./t";
import { createNuageUILabels } from "./uiLabels";

describe("createNuageUILabels", () => {
  it("maps all NuageUILabels fields from ui.* messages for en and ja", () => {
    const enLabels = createNuageUILabels(
      createT(
        createIntl(
          { locale: "en", defaultLocale: "en", messages: getMessages("en") },
          createIntlCache(),
        ),
      ),
    );
    expect(enLabels.back).toBe("Back");
    expect(enLabels.close).toBe("Close");
    expect(enLabels.loading).toBe("Loading");
    expect(enLabels.search).toBe("Search");
    expect(enLabels.clear).toBe("Clear");
    expect(enLabels.tabs).toBe("Tabs");
    expect(enLabels.resizeAside).toBe("Resize sidebar");
    expect(enLabels.prevPage).toBe("Previous");
    expect(enLabels.nextPage).toBe("Next");
    expect(enLabels.page).toBe("Page");
    expect(enLabels.badgeCount(1)).toBe("1 item");
    expect(enLabels.badgeCount(3)).toBe("3 items");
    expect(enLabels.badgeCount(1000)).toBe("1000 items");

    const jaLabels = createNuageUILabels(
      createT(
        createIntl(
          { locale: "ja", defaultLocale: "en", messages: getMessages("ja") },
          createIntlCache(),
        ),
      ),
    );
    expect(jaLabels.back).toBe("戻る");
    expect(jaLabels.close).toBe("閉じる");
    expect(jaLabels.loading).toBe("読み込み中");
    expect(jaLabels.search).toBe("検索");
    expect(jaLabels.clear).toBe("消す");
    expect(jaLabels.tabs).toBe("タブ");
    expect(jaLabels.resizeAside).toBe("ペインの幅を調整");
    expect(jaLabels.prevPage).toBe("前へ");
    expect(jaLabels.nextPage).toBe("次へ");
    expect(jaLabels.page).toBe("ページ");
    expect(jaLabels.badgeCount(1)).toBe("1 件");
    expect(jaLabels.badgeCount(1000)).toBe("1000 件");
  });
});
