import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  Alert,
  type AutoHideScrollState,
  BackButton,
  Button,
  Card,
  Chip,
  evaluateAutoHideScroll,
  FileField,
  INITIAL_AUTO_HIDE_SCROLL_STATE,
  ListItem,
  ListSection,
  Modal,
  NavigationHistoryProvider,
  Page,
  Pagination,
  ProgressBar,
  ScrollChromeProvider,
  Segmented,
  SelectField,
  SplitView,
  TabBar,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TextArea,
  ToastProvider,
  useToast,
} from "./index";

const navMocks = vi.hoisted(() => ({
  pathname: "/contents/vid001",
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

function ToastHarness() {
  const show = useToast();
  return (
    <Button variant="primary" onClick={() => show("Saved!", "success")}>
      Trigger
    </Button>
  );
}

function SwapHarness({ showMain, showAux }: { showMain: boolean; showAux: boolean }) {
  return (
    <ScrollChromeProvider>
      {showAux ? (
        <Page title="Aux">
          <div>Aux</div>
        </Page>
      ) : null}
      {showMain ? (
        <Page title="Swappable" autoHideBars>
          <div>Body</div>
        </Page>
      ) : null}
      <TabBar
        autoHide
        items={[
          { key: "home", label: "Home", icon: <span>H</span>, active: true, onSelect: vi.fn() },
        ]}
      />
    </ScrollChromeProvider>
  );
}

describe("@/ui components", () => {
  beforeEach(() => {
    navMocks.pathname = "/contents/vid001";
    navMocks.push.mockReset();
    navMocks.back.mockReset();
  });

  it("renders SelectField, TextArea with label/error, and FileField", () => {
    const onChange = vi.fn();
    render(
      <>
        <SelectField
          label="Sort"
          value="a"
          onChange={onChange}
          options={[
            { value: "a", label: "Option A" },
            { value: "b", label: "Option B" },
          ]}
        />
        <TextArea label="Description" error="Required" value="" onChange={onChange} />
        <FileField label="Media" hint="MP4 only" />
      </>,
    );

    const select = screen.getByLabelText("Sort") as HTMLSelectElement;
    expect(select.value).toBe("a");
    fireEvent.change(select, { target: { value: "b" } });
    expect(onChange).toHaveBeenCalled();

    const textarea = screen.getByLabelText("Description");
    expect(textarea.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("alert").textContent).toBe("Required");

    expect(screen.getByLabelText("Media")).toBeDefined();
    expect(screen.getByText("MP4 only")).toBeDefined();
  });

  it("recalculates TextArea height on input for uncontrolled defaultValue usage", () => {
    render(<TextArea aria-label="Cue" defaultValue="line 1" rows={1} maxRows={4} />);
    const textarea = screen.getByLabelText("Cue") as HTMLTextAreaElement;

    Object.defineProperty(textarea, "scrollHeight", {
      configurable: true,
      get: () => 48,
    });
    fireEvent.input(textarea, { target: { value: "line 1\nline 2" } });
    expect(textarea.style.height).toBe("48px");
    expect(textarea.style.overflowY).toBe("hidden");
  });

  it("renders ProgressBar, Alert, Table, Pagination, Chip, and interactive Card", () => {
    const onPrev = vi.fn();
    const onNext = vi.fn();
    const onCardClick = vi.fn();

    render(
      <>
        <ProgressBar value={45} label="45%" />
        <Alert tone="warn" title="Error">
          Failed
        </Alert>
        <Chip tone="success">Ready</Chip>
        <Card onClick={onCardClick}>Interactive Card</Card>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Col</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            <TableRow>
              <TableCell>Val</TableCell>
            </TableRow>
          </TableBody>
        </Table>
        <Pagination
          page={2}
          totalPages={5}
          hasPrev={true}
          hasNext={true}
          onPrev={onPrev}
          onNext={onNext}
        />
      </>,
    );

    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("45");
    expect(screen.getByRole("alert").textContent).toContain("Failed");
    expect(screen.getByText("Ready")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Interactive Card" }));
    expect(onCardClick).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "前へ" }));
    fireEvent.click(screen.getByRole("button", { name: "次へ" }));
    expect(onPrev).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it("preserves semantic button and link roles inside ListItem while wrapping with listitem", () => {
    const onAction = vi.fn();
    render(
      <ListSection title="Actions">
        <ListItem title="Japanese" selected={true} onClick={onAction} />
        <ListItem title="Blu-ray" href="/channels/bluray" selected={true} />
      </ListSection>,
    );

    const listItems = screen.getAllByRole("listitem");
    expect(listItems).toHaveLength(2);

    const button = screen.getByRole("button", { name: "Japanese" });
    expect(button.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(button);
    expect(onAction).toHaveBeenCalledTimes(1);

    const link = screen.getByRole("link", { name: "Blu-ray" });
    expect(link.getAttribute("href")).toBe("/channels/bluray");
    expect(link.getAttribute("aria-current")).toBe("page");
  });

  it("prevents Modal closing when closeDisabled is true", () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} closeDisabled title="Submitting" size="sm">
        <p>Working...</p>
      </Modal>,
    );

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();

    const closeBtn = screen.getByRole("button", { name: "Close" }) as HTMLButtonElement;
    expect(closeBtn.disabled).toBe(true);
  });

  it("tracks in-app history depth in NavigationHistoryProvider and falls back to fallbackHref at root", () => {
    const { rerender } = render(
      <NavigationHistoryProvider>
        <BackButton fallbackHref="/" label="Back" />
      </NavigationHistoryProvider>,
    );

    // Direct entry: no in-app history, falls back to fallbackHref
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(navMocks.push).toHaveBeenCalledWith("/");
    expect(navMocks.back).not.toHaveBeenCalled();

    // Navigate forward within app (/contents/vid001 -> /channels/bluray)
    navMocks.pathname = "/channels/bluray";
    rerender(
      <NavigationHistoryProvider>
        <BackButton fallbackHref="/" label="Back" />
      </NavigationHistoryProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(navMocks.back).toHaveBeenCalledTimes(1);

    // Simulate returning back to /contents/vid001 via popstate
    navMocks.pathname = "/contents/vid001";
    window.dispatchEvent(new PopStateEvent("popstate"));
    rerender(
      <NavigationHistoryProvider>
        <BackButton fallbackHref="/" label="Back" />
      </NavigationHistoryProvider>,
    );

    // Back at initial entry: pressing BackButton must use fallbackHref instead of router.back()
    navMocks.push.mockClear();
    navMocks.back.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(navMocks.back).not.toHaveBeenCalled();
    expect(navMocks.push).toHaveBeenCalledWith("/");
  });

  it("renders nothing for BackButton when neither history nor fallbackHref exists", () => {
    render(
      <NavigationHistoryProvider>
        <BackButton label="Back" />
      </NavigationHistoryProvider>,
    );
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
  });

  it("renders SplitView with aside resizer keyboard controls and TabBar", () => {
    const onAsideWidthChange = vi.fn();
    const onSelectTab = vi.fn();
    const onSeg = vi.fn();

    render(
      <ToastProvider>
        <SplitView
          sidebar={<div>Sidebar</div>}
          main={
            <div>
              <Segmented
                label="Filter"
                value="all"
                onChange={onSeg}
                options={[
                  { value: "all", label: "All" },
                  { value: "video", label: "Video" },
                ]}
              />
              <ToastHarness />
            </div>
          }
          aside={<div>Aside</div>}
          asideWidth={420}
          onAsideWidthChange={onAsideWidthChange}
        />
        <TabBar
          items={[
            {
              key: "home",
              label: "Home",
              icon: <span>H</span>,
              badge: 3,
              active: true,
              onSelect: onSelectTab,
            },
            {
              key: "admin",
              label: "Admin",
              icon: <span>A</span>,
              active: false,
              onSelect: onSelectTab,
            },
          ]}
        />
      </ToastProvider>,
    );

    expect(screen.getByText("Sidebar")).toBeDefined();
    expect(screen.getByText("Aside")).toBeDefined();

    const separator = screen.getByRole("separator");
    fireEvent.keyDown(separator, { key: "ArrowLeft" });
    expect(onAsideWidthChange).toHaveBeenCalledWith(436);
    fireEvent.keyDown(separator, { key: "ArrowRight", shiftKey: true });
    expect(onAsideWidthChange).toHaveBeenCalledWith(372);
    fireEvent.keyDown(separator, { key: "Home" });
    expect(onAsideWidthChange).toHaveBeenCalledWith(320);

    fireEvent.click(screen.getByRole("tab", { name: "Video" }));
    expect(onSeg).toHaveBeenCalledWith("video");

    fireEvent.click(screen.getByRole("button", { name: "Trigger" }));
    expect(screen.getByText("Saved!")).toBeDefined();

    const homeTab = screen.getByRole("button", { name: /Home/ });
    expect(homeTab.getAttribute("aria-current")).toBe("page");
    expect(screen.getByText("3")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: /Admin/ }));
    expect(onSelectTab).toHaveBeenCalledTimes(1);
  });

  it("evaluates scroll auto-hide state with hysteresis and bounce guards", () => {
    let state: AutoHideScrollState = INITIAL_AUTO_HIDE_SCROLL_STATE;
    const base = { scrollHeight: 1200, clientHeight: 400, minHideScrollTop: 48 };

    // 浅い位置（48px 未満）では下スクロールしても隠れない
    state = evaluateAutoHideScroll(state, { ...base, scrollTop: 45 });
    expect(state.hidden).toBe(false);

    // 48px を越えても直近基準（45）から 16px 未満の移動では隠れない
    state = evaluateAutoHideScroll(state, { ...base, scrollTop: 55 });
    expect(state.hidden).toBe(false);

    // 閾値以上に下スクロールすると隠れる
    state = evaluateAutoHideScroll(state, { ...base, scrollTop: 80 });
    expect(state.hidden).toBe(true);

    // わずかな上方向ブレ（16px 未満）では復帰しない
    state = evaluateAutoHideScroll(state, { ...base, scrollTop: 70 });
    expect(state.hidden).toBe(true);

    // 16px 以上の上スクロールで復帰する
    state = evaluateAutoHideScroll(state, { ...base, scrollTop: 50 });
    expect(state.hidden).toBe(false);

    // 最下部までスクロールして隠れた後、iOS バウンス（maxScrollTop 超過→跳ね返り）でチラつかない
    state = evaluateAutoHideScroll(state, { ...base, scrollTop: 200 });
    expect(state.hidden).toBe(true);
    state = evaluateAutoHideScroll(state, { ...base, scrollTop: 800 });
    expect(state.hidden).toBe(true);
    state = evaluateAutoHideScroll(state, { ...base, scrollTop: 840 });
    expect(state.hidden).toBe(true);
    state = evaluateAutoHideScroll(state, { ...base, scrollTop: 792 });
    expect(state.hidden).toBe(true);

    // 最上部（scrollTop <= 0）や負のバウンスでは確実に表示に戻る
    state = evaluateAutoHideScroll(state, { ...base, scrollTop: -12 });
    expect(state.hidden).toBe(false);
    state = evaluateAutoHideScroll(state, { ...base, scrollTop: 10 });
    expect(state.hidden).toBe(false);
  });

  it("hides opted-in Page Toolbar and TabBar on scroll while keeping non-opted Page and Page footer visible", () => {
    const { container, rerender } = render(
      <ScrollChromeProvider>
        <div data-testid="sidebar">
          <Page title="Sidebar Fixed">
            <div>Sidebar Content</div>
          </Page>
        </div>
        <div data-testid="main">
          <Page title="Main Scrollable" autoHideBars footer={<div>Input Footer</div>}>
            <div>Long Main Content</div>
          </Page>
        </div>
        <TabBar
          autoHide
          items={[
            { key: "home", label: "Home", icon: <span>H</span>, active: true, onSelect: vi.fn() },
          ]}
        />
      </ScrollChromeProvider>,
    );

    const sidebarToolbar = container.querySelector('[data-testid="sidebar"] .nui-toolbar');
    const mainBody = container.querySelector('[data-testid="main"] .nui-page-body') as HTMLElement;
    const mainToolbar = container.querySelector('[data-testid="main"] .nui-toolbar');
    const mainFooter = container.querySelector('[data-testid="main"] .nui-page-footer');
    const tabbar = container.querySelector(".nui-tabbar");

    expect(sidebarToolbar?.getAttribute("data-hidden")).toBe("false");
    expect(mainToolbar?.getAttribute("data-hidden")).toBe("false");
    expect(tabbar?.getAttribute("data-hidden")).toBe("false");
    expect(mainFooter?.textContent).toBe("Input Footer");

    Object.defineProperty(mainBody, "scrollHeight", { configurable: true, value: 1200 });
    Object.defineProperty(mainBody, "clientHeight", { configurable: true, value: 400 });

    // 下スクロールでメイン Toolbar と TabBar が隠れ、サイドバー Toolbar と Page footer は維持される
    Object.defineProperty(mainBody, "scrollTop", {
      configurable: true,
      writable: true,
      value: 120,
    });
    fireEvent.scroll(mainBody);
    expect(mainToolbar?.getAttribute("data-hidden")).toBe("true");
    expect(tabbar?.getAttribute("data-hidden")).toBe("true");
    expect(sidebarToolbar?.getAttribute("data-hidden")).toBe("false");
    expect(mainFooter?.getAttribute("data-hidden")).toBeNull();

    // 上スクロールで両方元に戻る
    mainBody.scrollTop = 90;
    fireEvent.scroll(mainBody);
    expect(mainToolbar?.getAttribute("data-hidden")).toBe("false");
    expect(tabbar?.getAttribute("data-hidden")).toBe("false");

    // 再度隠したあと、ルート遷移（pathname 変化）で元に戻る
    mainBody.scrollTop = 200;
    fireEvent.scroll(mainBody);
    expect(mainToolbar?.getAttribute("data-hidden")).toBe("true");
    expect(tabbar?.getAttribute("data-hidden")).toBe("true");

    navMocks.pathname = "/admin";
    rerender(
      <ScrollChromeProvider>
        <div data-testid="sidebar">
          <Page title="Sidebar Fixed">
            <div>Sidebar Content</div>
          </Page>
        </div>
        <div data-testid="main">
          <Page title="Main Scrollable" autoHideBars footer={<div>Input Footer</div>}>
            <div>Long Main Content</div>
          </Page>
        </div>
        <TabBar
          autoHide
          items={[
            { key: "home", label: "Home", icon: <span>H</span>, active: true, onSelect: vi.fn() },
          ]}
        />
      </ScrollChromeProvider>,
    );
    expect(mainToolbar?.getAttribute("data-hidden")).toBe("false");
    expect(tabbar?.getAttribute("data-hidden")).toBe("false");
  });

  it("supports clickable TableRow via click and keyboard while ignoring nested interactive controls", () => {
    const onRowClick = vi.fn();
    const onInnerClick = vi.fn();

    render(
      <Table>
        <TableBody>
          <TableRow onClick={onRowClick}>
            <TableCell>Row Title</TableCell>
            <TableCell>
              <button type="button" onClick={onInnerClick}>
                Inner Action
              </button>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );

    const row = screen.getByRole("row");
    expect(row.getAttribute("data-clickable")).toBe("true");
    expect(row.getAttribute("tabindex")).toBe("0");

    fireEvent.click(screen.getByText("Row Title"));
    expect(onRowClick).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(row, { key: "Enter" });
    expect(onRowClick).toHaveBeenCalledTimes(2);

    fireEvent.keyDown(row, { key: " " });
    expect(onRowClick).toHaveBeenCalledTimes(3);

    // 内側の button でのクリック・Enter/Space では親行の onClick が二重発火しない
    const innerBtn = screen.getByRole("button", { name: "Inner Action" });
    fireEvent.click(innerBtn);
    expect(onInnerClick).toHaveBeenCalledTimes(1);
    expect(onRowClick).toHaveBeenCalledTimes(3);

    fireEvent.keyDown(innerBtn, { key: "Enter" });
    fireEvent.keyDown(innerBtn, { key: " " });
    expect(onRowClick).toHaveBeenCalledTimes(3);
  });

  it("hides Toolbar standalone without ScrollChromeProvider and restores bars on Toolbar or TabBar focus", () => {
    const standalone = render(
      <Page title="Standalone" autoHideBars start={<button type="button">Toolbar Action</button>}>
        <div>Standalone Body</div>
      </Page>,
    );

    const standaloneBody = standalone.container.querySelector(".nui-page-body") as HTMLElement;
    const standaloneToolbar = standalone.container.querySelector(".nui-toolbar");
    Object.defineProperty(standaloneBody, "scrollHeight", { configurable: true, value: 1000 });
    Object.defineProperty(standaloneBody, "clientHeight", { configurable: true, value: 400 });
    Object.defineProperty(standaloneBody, "scrollTop", {
      configurable: true,
      writable: true,
      value: 140,
    });
    fireEvent.scroll(standaloneBody);
    expect(standaloneToolbar?.getAttribute("data-hidden")).toBe("true");

    // Toolbar 内へのフォーカスで戻る
    fireEvent.focus(screen.getByRole("button", { name: "Toolbar Action" }));
    expect(standaloneToolbar?.getAttribute("data-hidden")).toBe("false");
    standalone.unmount();

    // ScrollChromeProvider 配下では TabBar 内へのフォーカスでも戻る
    const withProvider = render(
      <ScrollChromeProvider>
        <Page title="Main" autoHideBars>
          <div>Body</div>
        </Page>
        <TabBar
          autoHide
          items={[
            { key: "home", label: "Home", icon: <span>H</span>, active: true, onSelect: vi.fn() },
          ]}
        />
      </ScrollChromeProvider>,
    );
    const body = withProvider.container.querySelector(".nui-page-body") as HTMLElement;
    const toolbar = withProvider.container.querySelector(".nui-toolbar");
    const tabbar = withProvider.container.querySelector(".nui-tabbar");

    Object.defineProperty(body, "scrollHeight", { configurable: true, value: 1000 });
    Object.defineProperty(body, "clientHeight", { configurable: true, value: 400 });
    Object.defineProperty(body, "scrollTop", { configurable: true, writable: true, value: 140 });
    fireEvent.scroll(body);
    expect(toolbar?.getAttribute("data-hidden")).toBe("true");
    expect(tabbar?.getAttribute("data-hidden")).toBe("true");

    fireEvent.focus(screen.getByRole("button", { name: /Home/ }));
    expect(toolbar?.getAttribute("data-hidden")).toBe("false");
    expect(tabbar?.getAttribute("data-hidden")).toBe("false");
  });

  it("resets ScrollChrome barsHidden when the Page that hid them unmounts", () => {
    const { container, rerender } = render(<SwapHarness showMain={true} showAux={true} />);
    const mainBody = container.querySelectorAll(".nui-page-body")[1] as HTMLElement;
    const tabbar = container.querySelector(".nui-tabbar");

    Object.defineProperty(mainBody, "scrollHeight", { configurable: true, value: 1000 });
    Object.defineProperty(mainBody, "clientHeight", { configurable: true, value: 400 });
    Object.defineProperty(mainBody, "scrollTop", {
      configurable: true,
      writable: true,
      value: 140,
    });
    fireEvent.scroll(mainBody);
    expect(tabbar?.getAttribute("data-hidden")).toBe("true");

    // 自分が隠していない別 Page（Aux）がアンマウントされても状態は維持される
    rerender(<SwapHarness showMain={true} showAux={false} />);
    expect(tabbar?.getAttribute("data-hidden")).toBe("true");

    // バーを隠した Page 自身がアンマウントされると TabBar が復帰する
    rerender(<SwapHarness showMain={false} showAux={false} />);
    expect(tabbar?.getAttribute("data-hidden")).toBe("false");
  });
});
