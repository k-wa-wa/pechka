import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import { ADMIN_CONTENTS } from "@/mocks/fixtures";
import EditModal from "./EditModal";

describe("EditModal", () => {
  afterEach(() => {
    localStorage.clear();
  });
  it("renders edit modal form with accessible dialog name", () => {
    render(
      <LanguageProvider>
        <EditModal content={ADMIN_CONTENTS[0]} onClose={vi.fn()} onSave={vi.fn()} />
      </LanguageProvider>,
    );

    const dialog = screen.getByRole("dialog", { name: "Edit Content" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(screen.getByDisplayValue(ADMIN_CONTENTS[0].title)).toBeDefined();
  });

  it("moves focus into dialog without highlighting close button, traps Tab navigation, and restores focus on close", () => {
    const onClose = vi.fn();
    render(
      <LanguageProvider>
        <button type="button">Outside Sort</button>
        <EditModal content={ADMIN_CONTENTS[0]} onClose={onClose} onSave={vi.fn()} />
      </LanguageProvider>,
    );

    const outside = screen.getByRole("button", { name: "Outside Sort" });
    const dialog = screen.getByRole("dialog", { name: "Edit Content" });
    const closeBtn = screen.getByRole("button", { name: "Close" });
    const saveBtn = screen.getByRole("button", { name: "Save" });

    expect(document.activeElement).toBe(dialog);

    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(closeBtn);

    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(saveBtn);
    expect(document.activeElement).not.toBe(outside);

    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(closeBtn);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("restores focus to previously focused trigger element when unmounted", () => {
    const trigger = document.createElement("button");
    trigger.textContent = "Edit Trigger";
    document.body.appendChild(trigger);
    trigger.focus();

    const { unmount } = render(
      <LanguageProvider>
        <EditModal content={ADMIN_CONTENTS[0]} onClose={vi.fn()} onSave={vi.fn()} />
      </LanguageProvider>,
    );

    expect(document.activeElement).not.toBe(trigger);
    unmount();
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });

  it("translates status option labels while preserving enum values", () => {
    localStorage.setItem("pechka_lang", "ja");
    render(
      <LanguageProvider>
        <EditModal content={ADMIN_CONTENTS[0]} onClose={vi.fn()} onSave={vi.fn()} />
      </LanguageProvider>,
    );

    const statusSelect = screen.getByLabelText("ステータス") as HTMLSelectElement;
    const optionEntries = Array.from(statusSelect.options).map((opt) => ({
      value: opt.value,
      label: opt.text,
    }));
    expect(optionEntries).toEqual([
      { value: "pending", label: "待機中" },
      { value: "processing", label: "処理中" },
      { value: "ready", label: "準備完了" },
      { value: "error", label: "エラー" },
    ]);
  });
});
