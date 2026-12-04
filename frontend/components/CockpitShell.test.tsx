import { BackButton, Button, Page } from "@nuage/ui";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "@/lib/api";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import { ADMIN_CONTENTS, CHANNELS } from "@/mocks/fixtures";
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
      <CockpitShell initialChannels={CHANNELS}>
        <div>Main Area</div>
        {editing && (
          <EditModal
            content={ADMIN_CONTENTS[0]}
            onClose={() => setEditing(false)}
            onSave={vi.fn()}
          />
        )}
      </CockpitShell>
    </LanguageProvider>
  );
}

function SearchFirstHarness({ onEditClose }: { onEditClose: () => void }) {
  const [showEdit, setShowEdit] = useState(false);
  return (
    <LanguageProvider>
      <CockpitShell initialChannels={CHANNELS}>
        <Button onClick={() => setShowEdit(true)}>Underlying Edit</Button>
        {showEdit && (
          <EditModal content={ADMIN_CONTENTS[0]} onClose={onEditClose} onSave={vi.fn()} />
        )}
      </CockpitShell>
    </LanguageProvider>
  );
}

describe("CockpitShell", () => {
  beforeEach(() => {
    localStorage.clear();
    navMocks.pathname = "/";
    navMocks.push.mockReset();
    navMocks.back.mockReset();
  });

  it("renders sidebar brand, channels, and main content", () => {
    render(
      <LanguageProvider>
        <CockpitShell initialChannels={CHANNELS}>
          <div>Cockpit Main</div>
        </CockpitShell>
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
        <CockpitShell>
          <div>Body</div>
        </CockpitShell>
      </LanguageProvider>,
    );

    expect(spy).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Blu-ray")).toBeDefined();
    expect(screen.getByText("Tech Feed")).toBeDefined();
    spy.mockRestore();
  });

  it("shows empty channel item without fallback when getChannels succeeds with empty array", async () => {
    const spy = vi.spyOn(api, "getChannels").mockResolvedValueOnce([]);
    render(
      <LanguageProvider>
        <CockpitShell>
          <div>Body</div>
        </CockpitShell>
      </LanguageProvider>,
    );

    expect(await screen.findByText("No channels")).toBeDefined();
    expect(screen.queryByText("Blu-ray")).toBeNull();
    spy.mockRestore();
  });

  it("wires NavigationHistory into NuageProvider for BackButton navigation", () => {
    const { rerender } = render(
      <LanguageProvider>
        <CockpitShell initialChannels={CHANNELS}>
          <Page title="Channel" start={<BackButton fallbackHref="/" />}>
            <div>Body</div>
          </Page>
        </CockpitShell>
      </LanguageProvider>,
    );

    // 初期状態（履歴なし）では fallbackHref へ push 遷移する
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(navMocks.push).toHaveBeenCalledWith("/");
    expect(navMocks.back).not.toHaveBeenCalled();

    // 遷移後は canGoBack=true となり router.back() を呼ぶ
    navMocks.pathname = "/channels/bluray";
    rerender(
      <LanguageProvider>
        <CockpitShell initialChannels={CHANNELS}>
          <Page title="Channel" start={<BackButton fallbackHref="/" />}>
            <div>Body</div>
          </Page>
        </CockpitShell>
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(navMocks.back).toHaveBeenCalledTimes(1);
  });

  it("updates NuageUIProvider labels when language switches between en and ja", () => {
    render(
      <LanguageProvider>
        <CockpitShell initialChannels={CHANNELS}>
          <Page title="Detail" start={<BackButton fallbackHref="/" />}>
            <div>Body</div>
          </Page>
        </CockpitShell>
      </LanguageProvider>,
    );

    expect(screen.getByRole("navigation", { name: "Tabs" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Back" })).toBeDefined();

    fireEvent.click(
      within(screen.getByRole("navigation", { name: "Tabs" })).getByRole("button", {
        name: "Settings",
      }),
    );
    fireEvent.click(screen.getByText("Japanese (日本語)"));

    expect(screen.getByRole("navigation", { name: "タブ" })).toBeDefined();
    expect(screen.getByRole("button", { name: "戻る" })).toBeDefined();
  });

  it("opens and closes SearchModal with Ctrl/Cmd+K when no modal dialog is open", () => {
    render(
      <LanguageProvider>
        <CockpitShell initialChannels={CHANNELS}>
          <div>Body</div>
        </CockpitShell>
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

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const searchDialog = screen.getByRole("dialog", { name: "Search" });
    expect(searchDialog).toBeDefined();

    fireEvent.click(screen.getByText("Underlying Edit"));
    const editDialog = screen.getByRole("dialog", { name: "Edit Content" });
    expect(editDialog).toBeDefined();

    fireEvent.keyDown(document, { key: "Tab" });
    expect(searchDialog.contains(document.activeElement)).toBe(true);
    expect(editDialog.contains(document.activeElement)).toBe(false);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Search" })).toBeNull();
    expect(screen.getByRole("dialog", { name: "Edit Content" })).toBeDefined();
    expect(onEditClose).not.toHaveBeenCalled();
  });

  it("hides TabBar on sub-routes and switches mobile search/settings overlays", async () => {
    vi.useFakeTimers();
    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [],
    }) as typeof fetch;

    try {
      const { rerender } = render(
        <LanguageProvider>
          <CockpitShell initialChannels={CHANNELS}>
            <div>Content</div>
          </CockpitShell>
        </LanguageProvider>,
      );

      const tabNav = screen.getByRole("navigation", { name: "Tabs" });
      expect(tabNav).toBeDefined();

      fireEvent.click(within(tabNav).getByRole("button", { name: "Search" }));
      const searchInput = screen.getByPlaceholderText("Search contents...");
      expect(searchInput).toBeDefined();
      fireEvent.change(searchInput, { target: { value: "Summer" } });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(300);
        await Promise.resolve();
      });

      fireEvent.click(within(tabNav).getByRole("button", { name: "Settings" }));
      expect(screen.getByText("Language")).toBeDefined();
      expect(screen.queryByPlaceholderText("Search contents...")).toBeNull();

      navMocks.pathname = "/contents/vid001";
      rerender(
        <LanguageProvider>
          <CockpitShell initialChannels={CHANNELS}>
            <div>Content</div>
          </CockpitShell>
        </LanguageProvider>,
      );
      expect(screen.queryByRole("navigation", { name: "Tabs" })).toBeNull();
      expect(screen.queryByText("Language")).toBeNull();

      navMocks.pathname = "/";
      rerender(
        <LanguageProvider>
          <CockpitShell initialChannels={CHANNELS}>
            <div>Content</div>
          </CockpitShell>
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
        <CockpitShell initialChannels={CHANNELS}>
          <Page title="Main View" autoHideBars>
            <div>Scrollable Body</div>
          </Page>
        </CockpitShell>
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
        <CockpitShell initialChannels={CHANNELS}>
          <Page title="Admin View" autoHideBars>
            <div>Admin Body</div>
          </Page>
        </CockpitShell>
      </LanguageProvider>,
    );
    expect(mainToolbar?.getAttribute("data-hidden")).toBe("false");
    expect(tabbar?.getAttribute("data-hidden")).toBe("false");
  });

  it("resets hidden bars when switching mobileTab overlays", () => {
    const { container } = render(
      <LanguageProvider>
        <CockpitShell initialChannels={CHANNELS}>
          <Page title="Main View" autoHideBars>
            <div>Scrollable Body</div>
          </Page>
        </CockpitShell>
      </LanguageProvider>,
    );

    const tabNav = screen.getByRole("navigation", { name: "Tabs" });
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

  it("keeps mobile overlay open on cross-route TabBar navigation until pathname updates", () => {
    const { container, rerender } = render(
      <LanguageProvider>
        <CockpitShell initialChannels={CHANNELS}>
          <div>Home Page</div>
        </CockpitShell>
      </LanguageProvider>,
    );

    const tabNav = screen.getByRole("navigation", { name: "Tabs" });

    // / 上で設定オーバーレイを開き、Admin タブを押す
    fireEvent.click(within(tabNav).getByRole("button", { name: "Settings" }));
    expect(container.querySelector(".pechka-cockpit-mobile-overlay")).not.toBeNull();

    fireEvent.click(within(tabNav).getByRole("button", { name: "Admin" }));
    expect(navMocks.push).toHaveBeenCalledWith("/admin");
    // pathname 更新前はオーバーレイが残っている
    expect(container.querySelector(".pechka-cockpit-mobile-overlay")).not.toBeNull();

    // pathname が /admin に更新された時点でオーバーレイが閉じる
    navMocks.pathname = "/admin";
    rerender(
      <LanguageProvider>
        <CockpitShell initialChannels={CHANNELS}>
          <div>Admin Page</div>
        </CockpitShell>
      </LanguageProvider>,
    );
    expect(container.querySelector(".pechka-cockpit-mobile-overlay")).toBeNull();

    // /admin 上で検索オーバーレイを開き、Home タブを押す
    fireEvent.click(within(tabNav).getByRole("button", { name: "Search" }));
    expect(container.querySelector(".pechka-cockpit-mobile-overlay")).not.toBeNull();

    fireEvent.click(within(tabNav).getByRole("button", { name: "Home" }));
    expect(navMocks.push).toHaveBeenCalledWith("/");
    expect(container.querySelector(".pechka-cockpit-mobile-overlay")).not.toBeNull();

    navMocks.pathname = "/";
    rerender(
      <LanguageProvider>
        <CockpitShell initialChannels={CHANNELS}>
          <div>Home Page</div>
        </CockpitShell>
      </LanguageProvider>,
    );
    expect(container.querySelector(".pechka-cockpit-mobile-overlay")).toBeNull();
  });

  it("closes mobile overlay immediately when tapping the current route TabBar tab", () => {
    const { container } = render(
      <LanguageProvider>
        <CockpitShell initialChannels={CHANNELS}>
          <div>Home Page</div>
        </CockpitShell>
      </LanguageProvider>,
    );

    const tabNav = screen.getByRole("navigation", { name: "Tabs" });

    // / 上で検索オーバーレイを開き、同一ルート（Home）タブを押す
    fireEvent.click(within(tabNav).getByRole("button", { name: "Search" }));
    expect(container.querySelector(".pechka-cockpit-mobile-overlay")).not.toBeNull();

    fireEvent.click(within(tabNav).getByRole("button", { name: "Home" }));
    expect(navMocks.push).not.toHaveBeenCalled();
    expect(container.querySelector(".pechka-cockpit-mobile-overlay")).toBeNull();
  });

  it("keeps mobile search overlay open on search result click until pathname updates", async () => {
    vi.useFakeTimers();
    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          short_id: "vid001",
          title: "Summer Beach",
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
      const { container, rerender } = render(
        <LanguageProvider>
          <CockpitShell initialChannels={CHANNELS}>
            <div>Home Page</div>
          </CockpitShell>
        </LanguageProvider>,
      );

      const tabNav = screen.getByRole("navigation", { name: "Tabs" });
      fireEvent.click(within(tabNav).getByRole("button", { name: "Search" }));

      const searchInput = screen.getByPlaceholderText("Search contents...");
      fireEvent.change(searchInput, { target: { value: "Summer" } });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(300);
        await Promise.resolve();
      });

      const resultLink = screen.getByRole("link", { name: /Summer Beach/ });
      fireEvent.click(resultLink);
      // pathname 更新前はモバイル検索オーバーレイが閉じていない
      expect(container.querySelector(".pechka-cockpit-mobile-overlay")).not.toBeNull();

      navMocks.pathname = "/contents/vid001";
      rerender(
        <LanguageProvider>
          <CockpitShell initialChannels={CHANNELS}>
            <div>Content Detail</div>
          </CockpitShell>
        </LanguageProvider>,
      );
      expect(container.querySelector(".pechka-cockpit-mobile-overlay")).toBeNull();
    } finally {
      vi.useRealTimers();
      global.fetch = originalFetch;
    }
  });
});
