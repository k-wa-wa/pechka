import { act, render, screen } from "@testing-library/react";
import { createIntl, createIntlCache } from "react-intl";
import { beforeEach, describe, expect, it } from "vitest";
import { getMessages } from "./catalogs";
import { LanguageProvider, useLanguage } from "./LanguageContext";
import { createT } from "./t";
import { useT } from "./useT";

function TestComponent() {
  const { language, setLanguage, uiLabels } = useLanguage();
  const t = useT();
  return (
    <div>
      <span data-testid="lang">{language}</span>
      <span data-testid="title">{t("admin.title")}</span>
      <span data-testid="sort-label">{t("admin.sort.label")}</span>
      <span data-testid="sort-updated-desc">{t("admin.sort.updatedDescLabel")}</span>
      <span data-testid="sort-title-asc">{t("admin.sort.titleAscLabel")}</span>
      <span data-testid="search-empty">{t("search.results.empty", { query: "test" })}</span>
      <span data-testid="duration">
        {t("contentDetail.durationText", { minutes: 2, seconds: 5 })}
      </span>
      <span data-testid="track-meta">
        {t("subtitleEditor.trackMetaText", { language: "ja", model: "whisper", count: 1 })}
      </span>
      <span data-testid="ui-back">{uiLabels.back}</span>
      <span data-testid="ui-close">{uiLabels.close}</span>
      <span data-testid="ui-badge">{uiLabels.badgeCount(3)}</span>
      <span data-testid="ui-badge-one">{uiLabels.badgeCount(1)}</span>
      <button type="button" onClick={() => setLanguage("en")}>
        Switch EN
      </button>
      <button type="button" onClick={() => setLanguage("ja")}>
        Switch JA
      </button>
    </div>
  );
}

describe("LanguageContext & typed i18n", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("provides IntlProvider translations and switches language including NuageUILabels", () => {
    render(
      <LanguageProvider>
        <TestComponent />
      </LanguageProvider>,
    );

    expect(screen.getByTestId("lang").textContent).toBe("en");
    expect(screen.getByTestId("title").textContent).toBe("Admin Panel");
    expect(screen.getByTestId("sort-label").textContent).toBe("Sort by");
    expect(screen.getByTestId("sort-updated-desc").textContent).toBe("Updated (Newest)");
    expect(screen.getByTestId("sort-title-asc").textContent).toBe("Title (A–Z)");
    expect(screen.getByTestId("search-empty").textContent).toBe('No contents matching "test"');
    expect(screen.getByTestId("duration").textContent).toBe("2m 5s");
    expect(screen.getByTestId("track-meta").textContent).toBe("ja / whisper / 1 line");
    expect(screen.getByTestId("ui-back").textContent).toBe("Back");
    expect(screen.getByTestId("ui-close").textContent).toBe("Close");
    expect(screen.getByTestId("ui-badge").textContent).toBe("3 items");
    expect(screen.getByTestId("ui-badge-one").textContent).toBe("1 item");

    act(() => {
      screen.getByText("Switch JA").click();
    });

    expect(localStorage.getItem("pechka_lang")).toBe("ja");
    expect(screen.getByTestId("lang").textContent).toBe("ja");
    expect(screen.getByTestId("title").textContent).toBe("管理画面");
    expect(screen.getByTestId("sort-label").textContent).toBe("並び替え");
    expect(screen.getByTestId("sort-updated-desc").textContent).toBe("更新日時（新しい順）");
    expect(screen.getByTestId("sort-title-asc").textContent).toBe("タイトル（昇順）");
    expect(screen.getByTestId("search-empty").textContent).toBe(
      "「test」に一致するコンテンツが見つかりません",
    );
    expect(screen.getByTestId("duration").textContent).toBe("2分5秒");
    expect(screen.getByTestId("track-meta").textContent).toBe("ja / whisper / 1行");
    expect(screen.getByTestId("ui-back").textContent).toBe("戻る");
    expect(screen.getByTestId("ui-close").textContent).toBe("閉じる");
    expect(screen.getByTestId("ui-badge").textContent).toBe("3 件");
    expect(screen.getByTestId("ui-badge-one").textContent).toBe("1 件");

    act(() => {
      screen.getByText("Switch EN").click();
    });

    expect(localStorage.getItem("pechka_lang")).toBe("en");
    expect(screen.getByTestId("lang").textContent).toBe("en");
  });

  it("restores saved language from localStorage and ignores unsupported values", () => {
    localStorage.setItem("pechka_lang", "ja");
    const { unmount } = render(
      <LanguageProvider>
        <TestComponent />
      </LanguageProvider>,
    );
    expect(screen.getByTestId("lang").textContent).toBe("ja");
    expect(screen.getByTestId("title").textContent).toBe("管理画面");
    unmount();

    localStorage.setItem("pechka_lang", "fr");
    render(
      <LanguageProvider>
        <TestComponent />
      </LanguageProvider>,
    );
    expect(screen.getByTestId("lang").textContent).toBe("en");
    expect(screen.getByTestId("title").textContent).toBe("Admin Panel");
  });

  it("supports createT with react-intl createIntl outside React components", () => {
    const intlJa = createIntl(
      { locale: "ja", defaultLocale: "en", messages: getMessages("ja") },
      createIntlCache(),
    );
    const tJa = createT(intlJa);
    expect(tJa("home.title")).toBe("コンテンツ一覧");
    expect(tJa("subtitleEditor.title", { title: "Demo" })).toBe("字幕編集 — Demo");
    expect(tJa("uploadModal.progressText", { progress: 42 })).toBe("アップロード中... 42%");
  });
});
