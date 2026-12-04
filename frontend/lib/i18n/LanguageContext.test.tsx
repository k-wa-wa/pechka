import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { LanguageProvider, useLanguage } from "./LanguageContext";

function TestComponent() {
  const { language, setLanguage, t, uiLabels } = useLanguage();
  return (
    <div>
      <span data-testid="lang">{language}</span>
      <span data-testid="title">{t("admin.title")}</span>
      <span data-testid="sort-label">{t("admin.sort.label")}</span>
      <span data-testid="sort-updated-desc">{t("admin.sort.updatedDesc")}</span>
      <span data-testid="sort-title-asc">{t("admin.sort.titleAsc")}</span>
      <span data-testid="ui-back">{uiLabels.back}</span>
      <span data-testid="ui-close">{uiLabels.close}</span>
      <span data-testid="ui-badge">{uiLabels.badgeCount(3)}</span>
      <button type="button" onClick={() => setLanguage("en")}>
        Switch EN
      </button>
      <button type="button" onClick={() => setLanguage("ja")}>
        Switch JA
      </button>
    </div>
  );
}

describe("LanguageContext", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("provides translations and allows switching language including NuageUILabels", () => {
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
    expect(screen.getByTestId("ui-back").textContent).toBe("Back");
    expect(screen.getByTestId("ui-close").textContent).toBe("Close");
    expect(screen.getByTestId("ui-badge").textContent).toBe("3 items");

    act(() => {
      screen.getByText("Switch JA").click();
    });

    expect(screen.getByTestId("lang").textContent).toBe("ja");
    expect(screen.getByTestId("title").textContent).toBe("管理画面");
    expect(screen.getByTestId("sort-label").textContent).toBe("並び替え");
    expect(screen.getByTestId("sort-updated-desc").textContent).toBe("更新日時（新しい順）");
    expect(screen.getByTestId("sort-title-asc").textContent).toBe("タイトル（昇順）");
    expect(screen.getByTestId("ui-back").textContent).toBe("戻る");
    expect(screen.getByTestId("ui-close").textContent).toBe("閉じる");
    expect(screen.getByTestId("ui-badge").textContent).toBe("3 件");
  });
});
