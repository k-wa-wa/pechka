import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "@/lib/api";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import { ADMIN_CONTENTS, CHANNELS } from "@/mocks/fixtures";
import { Page, ToastProvider } from "@/ui";
import CockpitShell from "./CockpitShell";
import EditModal from "./EditModal";

const navMocks = vi.hoisted(() => ({
  pathname: "/",
  push: vi.fn(),
  replace: vi.fn(),
  prefetch: vi.fn(),
  back: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: navMocks.push,
    replace: navMocks.replace,
    prefetch: navMocks.prefetch,
    back: navMocks.back,
  }),
  usePathname: () => navMocks.pathname,
  useSearchParams: () => new URLSearchParams(),
}));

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
  beforeEach(() => {
    navMocks.pathname = "/";
    navMocks.push.mockReset();
    navMocks.back.mockReset();
  });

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

  it("shows mobile TabBar only on top-level routes (/ and /admin) and hides it on sub-routes", () => {
    const { rerender } = render(
      <LanguageProvider>
        <ToastProvider>
          <CockpitShell initialChannels={CHANNELS}>
            <div>Body</div>
          </CockpitShell>
        </ToastProvider>
      </LanguageProvider>,
    );

    expect(screen.getByRole("navigation", { name: "タブ" })).toBeDefined();

    navMocks.pathname = "/admin";
    rerender(
      <LanguageProvider>
        <ToastProvider>
          <CockpitShell initialChannels={CHANNELS}>
            <div>Admin</div>
          </CockpitShell>
        </ToastProvider>
      </LanguageProvider>,
    );
    expect(screen.getByRole("navigation", { name: "タブ" })).toBeDefined();

    navMocks.pathname = "/channels/bluray";
    rerender(
      <LanguageProvider>
        <ToastProvider>
          <CockpitShell initialChannels={CHANNELS}>
            <div>Channel</div>
          </CockpitShell>
        </ToastProvider>
      </LanguageProvider>,
    );
    expect(screen.queryByRole("navigation", { name: "タブ" })).toBeNull();

    navMocks.pathname = "/contents/vid001";
    rerender(
      <LanguageProvider>
        <ToastProvider>
          <CockpitShell initialChannels={CHANNELS}>
            <div>Content</div>
          </CockpitShell>
        </ToastProvider>
      </LanguageProvider>,
    );
    expect(screen.queryByRole("navigation", { name: "タブ" })).toBeNull();
  });

  it("opens mobile search/settings overlays from TabBar and closes them on route change", async () => {
    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          short_id: "vid001",
          title: "Search Hit Video",
          description: "",
          content_type: "video",
          channel_id: "bluray",
          channel_name: "Blu-ray",
          tags: [],
          status: "ready",
        },
      ],
    }) as typeof fetch;

    try {
      const { rerender } = render(
        <LanguageProvider>
          <ToastProvider>
            <CockpitShell initialChannels={CHANNELS}>
              <div>Body</div>
            </CockpitShell>
          </ToastProvider>
        </LanguageProvider>,
      );

      const tabNav = screen.getByRole("navigation", { name: "タブ" });
      fireEvent.click(within(tabNav).getByRole("button", { name: "Settings" }));
      expect(screen.getByText("Language")).toBeDefined();

      fireEvent.click(within(tabNav).getByRole("button", { name: "Search" }));
      const searchInput = screen.getByPlaceholderText("Search contents...");
      expect(searchInput).toBeDefined();
      expect(screen.queryByText("Language")).toBeNull();

      // Search result selection closes the mobile search overlay
      vi.useFakeTimers();
      fireEvent.change(searchInput, { target: { value: "Hit" } });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(300);
        await Promise.resolve();
      });
      vi.useRealTimers();

      const hitLink = screen.getByRole("link", { name: /Search Hit Video/ });
      fireEvent.click(hitLink);
      expect(screen.queryByPlaceholderText("Search contents...")).toBeNull();

      // Re-open settings overlay and verify route change closes it
      fireEvent.click(within(tabNav).getByRole("button", { name: "Settings" }));
      expect(screen.getByText("Language")).toBeDefined();

      navMocks.pathname = "/contents/vid001";
      rerender(
        <LanguageProvider>
          <ToastProvider>
            <CockpitShell initialChannels={CHANNELS}>
              <div>Content</div>
            </CockpitShell>
          </ToastProvider>
        </LanguageProvider>,
      );
      expect(screen.queryByText("Language")).toBeNull();
    } finally {
      vi.useRealTimers();
      global.fetch = originalFetch;
    }
  });

  it("hides main Page Toolbar and mobile TabBar on scroll while keeping sidebar Page Toolbar fixed, and restores on route change", () => {
    const { container, rerender } = render(
      <LanguageProvider>
        <ToastProvider>
          <CockpitShell initialChannels={CHANNELS}>
            <Page title="Main View" autoHideBars>
              <div>Scrollable Body</div>
            </Page>
          </CockpitShell>
        </ToastProvider>
      </LanguageProvider>,
    );

    const sidebarToolbar = container.querySelector(".nui-split-sidebar .nui-toolbar");
    const mainBody = container.querySelector(".nui-split-main .nui-page-body") as HTMLElement;
    const mainToolbar = container.querySelector(".nui-split-main .nui-toolbar");
    const tabbar = container.querySelector(".nui-tabbar");

    expect(sidebarToolbar?.getAttribute("data-hidden")).toBe("false");
    expect(mainToolbar?.getAttribute("data-hidden")).toBe("false");
    expect(tabbar?.getAttribute("data-hidden")).toBe("false");

    Object.defineProperty(mainBody, "scrollHeight", { configurable: true, value: 1200 });
    Object.defineProperty(mainBody, "clientHeight", { configurable: true, value: 400 });
    Object.defineProperty(mainBody, "scrollTop", {
      configurable: true,
      writable: true,
      value: 140,
    });
    fireEvent.scroll(mainBody);

    expect(mainToolbar?.getAttribute("data-hidden")).toBe("true");
    expect(tabbar?.getAttribute("data-hidden")).toBe("true");
    expect(sidebarToolbar?.getAttribute("data-hidden")).toBe("false");

    // ルート遷移時に元に戻る
    navMocks.pathname = "/admin";
    rerender(
      <LanguageProvider>
        <ToastProvider>
          <CockpitShell initialChannels={CHANNELS}>
            <Page title="Admin View" autoHideBars>
              <div>Admin Body</div>
            </Page>
          </CockpitShell>
        </ToastProvider>
      </LanguageProvider>,
    );
    expect(mainToolbar?.getAttribute("data-hidden")).toBe("false");
    expect(tabbar?.getAttribute("data-hidden")).toBe("false");
  });

  it("resets hidden bars when switching mobileTab overlays", () => {
    const { container } = render(
      <LanguageProvider>
        <ToastProvider>
          <CockpitShell initialChannels={CHANNELS}>
            <Page title="Main View" autoHideBars>
              <div>Scrollable Body</div>
            </Page>
          </CockpitShell>
        </ToastProvider>
      </LanguageProvider>,
    );

    const tabNav = screen.getByRole("navigation", { name: "タブ" });
    const tabbar = container.querySelector(".nui-tabbar");

    // 検索オーバーレイを開いて内部をスクロールし、バーを隠す
    fireEvent.click(within(tabNav).getByRole("button", { name: "Search" }));
    const overlayBody = container.querySelector(
      ".pechka-cockpit-mobile-overlay .nui-page-body",
    ) as HTMLElement;
    const overlayToolbar = container.querySelector(".pechka-cockpit-mobile-overlay .nui-toolbar");

    Object.defineProperty(overlayBody, "scrollHeight", { configurable: true, value: 1200 });
    Object.defineProperty(overlayBody, "clientHeight", { configurable: true, value: 400 });
    Object.defineProperty(overlayBody, "scrollTop", {
      configurable: true,
      writable: true,
      value: 140,
    });
    fireEvent.scroll(overlayBody);
    expect(overlayToolbar?.getAttribute("data-hidden")).toBe("true");
    expect(tabbar?.getAttribute("data-hidden")).toBe("true");

    // 別タブ（設定）へ切り替えると resetBars で復帰する
    fireEvent.click(within(tabNav).getByRole("button", { name: "Settings" }));
    const settingsToolbar = container.querySelector(".pechka-cockpit-mobile-overlay .nui-toolbar");
    expect(settingsToolbar?.getAttribute("data-hidden")).toBe("false");
    expect(tabbar?.getAttribute("data-hidden")).toBe("false");
  });
});
