import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import * as api from "@/lib/api";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import { ADMIN_CONTENTS, CHANNELS } from "@/mocks/fixtures";
import { ToastProvider } from "@/ui";
import CockpitShell from "./CockpitShell";
import EditModal from "./EditModal";

function EditWithShellHarness() {
  const [editing, setEditing] = useState(true);
  return (
    <LanguageProvider>
      <ToastProvider>
        <CockpitShell initialChannels={CHANNELS}>
          <div>Main Area</div>
        </CockpitShell>
        {editing && (
          <EditModal
            content={ADMIN_CONTENTS[0]}
            onClose={() => setEditing(false)}
            onSave={vi.fn()}
          />
        )}
      </ToastProvider>
    </LanguageProvider>
  );
}

function SearchFirstHarness({ onEditClose }: { onEditClose: () => void }) {
  const [showEdit, setShowEdit] = useState(false);
  return (
    <LanguageProvider>
      <ToastProvider>
        <CockpitShell initialChannels={CHANNELS}>
          <button type="button" onClick={() => setShowEdit(true)}>
            Underlying Edit
          </button>
        </CockpitShell>
        {showEdit && (
          <EditModal content={ADMIN_CONTENTS[0]} onClose={onEditClose} onSave={vi.fn()} />
        )}
      </ToastProvider>
    </LanguageProvider>
  );
}

describe("CockpitShell", () => {
  it("renders sidebar brand, channels, and main content", () => {
    render(
      <LanguageProvider>
        <ToastProvider>
          <CockpitShell initialChannels={CHANNELS}>
            <div>Cockpit Main</div>
          </CockpitShell>
        </ToastProvider>
      </LanguageProvider>,
    );

    expect(screen.getByText("pechka")).toBeDefined();
    expect(screen.getByText("Cockpit Main")).toBeDefined();
    expect(screen.getByText(CHANNELS[0].name)).toBeDefined();
  });

  it("loads channels via getChannels and falls back when request fails", async () => {
    const spy = vi.spyOn(api, "getChannels").mockRejectedValueOnce(new Error("network"));
    render(
      <LanguageProvider>
        <ToastProvider>
          <CockpitShell>
            <div>Body</div>
          </CockpitShell>
        </ToastProvider>
      </LanguageProvider>,
    );

    expect(spy).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Blu-ray")).toBeDefined();
    expect(screen.getByText("Tech Feed")).toBeDefined();
    spy.mockRestore();
  });

  it("opens and closes SearchModal with Ctrl/Cmd+K when no modal dialog is open", () => {
    render(
      <LanguageProvider>
        <ToastProvider>
          <CockpitShell initialChannels={CHANNELS}>
            <div>Body</div>
          </CockpitShell>
        </ToastProvider>
      </LanguageProvider>,
    );

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.getByRole("dialog", { name: "Search" })).toBeDefined();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Search" })).toBeNull();
  });

  it("suppresses Ctrl/Cmd+K search shortcut while EditModal is open and preserves unsaved input", () => {
    render(<EditWithShellHarness />);
    const titleInput = screen.getByDisplayValue(ADMIN_CONTENTS[0].title) as HTMLInputElement;
    fireEvent.change(titleInput, { target: { value: "Unsaved Draft Title" } });

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    fireEvent.keyDown(window, { key: "k", metaKey: true });
    expect(screen.queryByRole("dialog", { name: "Search" })).toBeNull();

    fireEvent.keyDown(document, { key: "Tab" });
    const editDialog = screen.getByRole("dialog", { name: "Edit Content" });
    expect(editDialog.contains(document.activeElement)).toBe(true);
    expect((screen.getByDisplayValue("Unsaved Draft Title") as HTMLInputElement).value).toBe(
      "Unsaved Draft Title",
    );
  });

  it("keeps Tab trapped and Escape scoped to SearchModal when SearchModal opens before underlying EditModal", () => {
    const onEditClose = vi.fn();
    render(<SearchFirstHarness onEditClose={onEditClose} />);

    fireEvent.click(screen.getByTitle(/Search/));
    const searchDialog = screen.getByRole("dialog", { name: "Search" });
    const underlyingEditBtn = screen.getByText("Underlying Edit");
    expect(searchDialog.contains(document.activeElement)).toBe(true);

    fireEvent.keyDown(document, { key: "Tab" });
    expect(searchDialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(underlyingEditBtn);

    fireEvent.click(underlyingEditBtn);
    expect(screen.getByRole("dialog", { name: "Edit Content" })).toBeDefined();

    fireEvent.keyDown(document, { key: "Tab" });
    expect(searchDialog.contains(document.activeElement)).toBe(true);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Search" })).toBeNull();
    expect(onEditClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Edit Content" })).toBeDefined();
  });
});
