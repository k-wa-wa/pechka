import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import { CONTENTS } from "@/mocks/fixtures";
import HomeView from "./HomeView";

describe("HomeView", () => {
  it("renders contents and segmented filter in home view", () => {
    render(
      <LanguageProvider>
        <HomeView gridItems={CONTENTS} currentType="" />
      </LanguageProvider>,
    );

    expect(screen.getByText("All")).toBeDefined();
    expect(screen.getByText(CONTENTS[0].title)).toBeDefined();
    expect(screen.getByRole("tablist", { name: "Filter by content type" })).toBeDefined();
  });
});
