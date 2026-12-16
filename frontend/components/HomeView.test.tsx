import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import { CONTENTS } from "@/mocks/fixtures";
import HomeView from "./HomeView";

describe("HomeView", () => {
  afterEach(() => {
    localStorage.clear();
  });

  it("renders contents and segmented filter in home view", () => {
    render(
      <LanguageProvider>
        <HomeView gridItems={CONTENTS} currentType="" />
      </LanguageProvider>,
    );

    expect(screen.getByText("All")).toBeDefined();
    expect(screen.getByRole("tab", { name: "Video" })).toBeDefined();
    expect(screen.getByRole("tab", { name: "Gallery" })).toBeDefined();
    expect(screen.getByRole("tab", { name: "VR360" })).toBeDefined();
    expect(screen.getByRole("tab", { name: "Document" })).toBeDefined();
    expect(screen.getByText(CONTENTS[0].title)).toBeDefined();
    expect(screen.getByRole("tablist", { name: "Filter by content type" })).toBeDefined();
  });

  it("translates content type filter labels when Japanese is selected", () => {
    localStorage.setItem("pechka_lang", "ja");
    render(
      <LanguageProvider>
        <HomeView gridItems={CONTENTS} currentType="" />
      </LanguageProvider>,
    );

    expect(screen.getByRole("tab", { name: "すべて" })).toBeDefined();
    expect(screen.getByRole("tab", { name: "動画" })).toBeDefined();
    expect(screen.getByRole("tab", { name: "ギャラリー" })).toBeDefined();
    expect(screen.getByRole("tab", { name: "VR360" })).toBeDefined();
    expect(screen.getByRole("tab", { name: "ドキュメント" })).toBeDefined();
  });
});
