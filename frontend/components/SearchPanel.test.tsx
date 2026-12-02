import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import SearchPanel from "./SearchPanel";

describe("SearchPanel", () => {
  it("renders search input and shows searching indicator on input", () => {
    render(
      <LanguageProvider>
        <SearchPanel onSelectResult={vi.fn()} />
      </LanguageProvider>,
    );

    const input = screen.getByPlaceholderText("Search contents...");
    fireEvent.change(input, { target: { value: "summer" } });
    expect(screen.getByText("Searching...")).toBeDefined();
  });
});
