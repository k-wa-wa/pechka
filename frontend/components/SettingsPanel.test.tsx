import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import SettingsPanel from "./SettingsPanel";

describe("SettingsPanel", () => {
  it("switches language when language list item is clicked", () => {
    render(
      <LanguageProvider>
        <SettingsPanel />
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByText("Japanese (日本語)"));
    expect(screen.getByText("言語")).toBeDefined();
  });
});
