import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import SettingsModal from "./SettingsModal";

describe("SettingsModal", () => {
  afterEach(() => {
    localStorage.clear();
  });

  it("renders modal when open, switches language via ListItem buttons, and closes on action", () => {
    const onClose = vi.fn();
    render(
      <LanguageProvider>
        <SettingsModal isOpen={true} onClose={onClose} />
      </LanguageProvider>,
    );

    expect(screen.getByRole("dialog", { name: "Settings" })).toBeDefined();

    const jaBtn = screen.getByRole("button", { name: "Japanese (日本語)" });
    fireEvent.click(jaBtn);

    expect(localStorage.getItem("pechka_lang")).toBe("ja");
    expect(screen.getByRole("dialog", { name: "設定" })).toBeDefined();
    expect(screen.getByRole("button", { name: "English" })).toBeDefined();

    const footerCloseBtn = screen.getAllByRole("button", { name: "閉じる" })[1];
    fireEvent.click(footerCloseBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
