import { ToastProvider } from "@nuage/ui";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as api from "@/lib/api";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import { ADMIN_CONTENTS, CHANNELS } from "@/mocks/fixtures";
import AdminTable from "./AdminTable";

function renderWithProviders(ui: ReactNode) {
  return render(
    <LanguageProvider>
      <ToastProvider>{ui}</ToastProvider>
    </LanguageProvider>,
  );
}

describe("AdminTable", () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("renders admin table headers and contents", () => {
    renderWithProviders(<AdminTable initialContents={ADMIN_CONTENTS} channels={CHANNELS} />);

    expect(screen.getByText(ADMIN_CONTENTS[0].title)).toBeDefined();
    expect(screen.queryByLabelText("Sort by")).toBeNull();
  });

  it("renders sort select when onSortChange is provided and invokes callback", () => {
    const onSortChange = vi.fn();
    renderWithProviders(
      <AdminTable
        initialContents={ADMIN_CONTENTS}
        channels={CHANNELS}
        sort="updated_desc"
        onSortChange={onSortChange}
      />,
    );

    const select = screen.getByLabelText("Sort by") as HTMLSelectElement;
    expect(select.value).toBe("updated_desc");
    expect(select.options).toHaveLength(6);

    fireEvent.change(select, { target: { value: "title_asc" } });
    expect(onSortChange).toHaveBeenCalledWith("title_asc");
  });

  it("disables sort select when sortDisabled is true", () => {
    renderWithProviders(
      <AdminTable
        initialContents={ADMIN_CONTENTS}
        channels={CHANNELS}
        sort="updated_desc"
        onSortChange={vi.fn()}
        sortDisabled={true}
      />,
    );

    const select = screen.getByLabelText("Sort by") as HTMLSelectElement;
    expect(select.disabled).toBe(true);
  });

  it("polls in-progress rows without offset and preserves row order", async () => {
    vi.useFakeTimers();
    const pendingItem = {
      ...ADMIN_CONTENTS[0],
      id: "p1",
      status: "processing" as const,
      title: "Pending",
    };
    const readyItem = { ...ADMIN_CONTENTS[1], id: "r1", status: "ready" as const, title: "Ready" };

    const getSpy = vi.spyOn(api, "getAdminContents").mockResolvedValue({
      contents: [
        { ...readyItem, title: "Ready" },
        { ...pendingItem, status: "ready", title: "Pending Done" },
      ],
      total: 2,
      limit: 100,
      next_cursor: null,
      prev_cursor: null,
      has_next: false,
      has_prev: false,
    });

    renderWithProviders(
      <AdminTable initialContents={[pendingItem, readyItem]} channels={CHANNELS} />,
    );

    await vi.advanceTimersByTimeAsync(5000);

    expect(getSpy).toHaveBeenCalledWith({ limit: 100 });
    vi.useRealTimers();

    await waitFor(() => {
      const cells = screen.getAllByText(/Pending Done|Ready/);
      expect(cells[0].textContent).toBe("Pending Done");
    });
  });

  it("does not revert recently edited row when poll returns pre-sync response and stops polling", async () => {
    vi.useFakeTimers();
    const pendingItem = {
      ...ADMIN_CONTENTS[0],
      id: "p1",
      status: "processing" as const,
      title: "Processing Video",
      updated_at: "2025-01-01T00:00:00Z",
    };
    const readyItem = {
      ...ADMIN_CONTENTS[1],
      id: "r1",
      status: "ready" as const,
      title: "Original Title",
      updated_at: "2025-01-01T00:00:00Z",
    };

    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ...readyItem,
        title: "Saved Title",
        updated_at: "2025-01-01T00:01:00Z",
      }),
    }) as typeof fetch;

    const getSpy = vi.spyOn(api, "getAdminContents").mockResolvedValue({
      contents: [
        {
          ...pendingItem,
          status: "ready",
          title: "Processing Video Done",
          updated_at: "2025-01-01T00:01:05Z",
        },
        // Stale pre-sync MongoDB document for r1
        { ...readyItem, title: "Original Title", updated_at: "2025-01-01T00:00:00Z" },
      ],
      total: 2,
      limit: 100,
      next_cursor: null,
      prev_cursor: null,
      has_next: false,
      has_prev: false,
    });

    try {
      renderWithProviders(
        <AdminTable initialContents={[pendingItem, readyItem]} channels={CHANNELS} />,
      );

      // Edit r1 (second row)
      const editButtons = screen.getAllByRole("button", { name: "Edit" });
      fireEvent.click(editButtons[1]);
      const titleInput = screen.getByDisplayValue("Original Title");
      fireEvent.change(titleInput, { target: { value: "Saved Title" } });
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Save" }));
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(screen.getByText("Saved Title")).toBeDefined();

      // Poll fires and flips the last processing row to ready while returning stale r1
      await act(async () => {
        await vi.advanceTimersByTimeAsync(5000);
        await Promise.resolve();
      });
      expect(getSpy).toHaveBeenCalledTimes(1);

      expect(screen.getByText("Processing Video Done")).toBeDefined();
      expect(screen.getByText("Saved Title")).toBeDefined();
      expect(screen.queryByText("Original Title")).toBeNull();

      // Polling stops because no row remains pending/processing
      await act(async () => {
        await vi.advanceTimersByTimeAsync(5000);
      });
      expect(getSpy).toHaveBeenCalledTimes(1);
    } finally {
      global.fetch = originalFetch;
    }
  });

  it("does not revert archived state on stale poll, but adopts newer post-sync poll", async () => {
    vi.useFakeTimers();
    const pendingItem = {
      ...ADMIN_CONTENTS[0],
      id: "p1",
      status: "processing" as const,
      title: "Processing Video",
      updated_at: "2025-01-01T00:00:00Z",
    };
    const readyItem = {
      ...ADMIN_CONTENTS[1],
      id: "r1",
      status: "ready" as const,
      title: "Target Video",
      archived_at: null,
      updated_at: "2025-01-01T00:00:00Z",
    };

    vi.spyOn(api, "archiveContent").mockResolvedValue({
      ...readyItem,
      archived_at: "2025-01-01T00:01:00Z",
      updated_at: "2025-01-01T00:01:00Z",
    });

    const getSpy = vi
      .spyOn(api, "getAdminContents")
      // First poll: stale pre-sync MongoDB response while p1 stays processing
      .mockResolvedValueOnce({
        contents: [
          { ...pendingItem },
          { ...readyItem, archived_at: null, updated_at: "2025-01-01T00:00:00Z" },
        ],
        total: 2,
        limit: 100,
        next_cursor: null,
        prev_cursor: null,
        has_next: false,
        has_prev: false,
      })
      // Second poll: newer update after sync
      .mockResolvedValueOnce({
        contents: [
          { ...pendingItem, status: "ready", updated_at: "2025-01-01T00:02:00Z" },
          {
            ...readyItem,
            title: "Target Video Synced",
            archived_at: "2025-01-01T00:01:00Z",
            updated_at: "2025-01-01T00:02:00Z",
          },
        ],
        total: 2,
        limit: 100,
        next_cursor: null,
        prev_cursor: null,
        has_next: false,
        has_prev: false,
      });

    renderWithProviders(
      <AdminTable initialContents={[pendingItem, readyItem]} channels={CHANNELS} />,
    );

    const archiveButtons = screen.getAllByRole("button", { name: "Archive" });
    fireEvent.click(archiveButtons[1]);
    const confirmDialog = screen.getByRole("dialog", { name: "Archive" });
    await act(async () => {
      fireEvent.click(within(confirmDialog).getByRole("button", { name: "Archive" }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByText("Archived")).toBeDefined();

    // First poll: stale response must not revert Archived badge
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
      await Promise.resolve();
    });
    expect(getSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Archived")).toBeDefined();

    // Second poll: newer updated_at is adopted
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
      await Promise.resolve();
    });
    expect(getSpy).toHaveBeenCalledTimes(2);
    expect(screen.getByText("Target Video Synced")).toBeDefined();
    expect(screen.getByText("Archived")).toBeDefined();
  });

  it("handles archive response with empty tags array without crashing", async () => {
    const readyItem = {
      ...ADMIN_CONTENTS[1],
      id: "r-empty-tags",
      status: "ready" as const,
      title: "Empty Tags Content",
      tags: [],
      archived_at: null,
    };

    vi.spyOn(api, "archiveContent").mockResolvedValue({
      ...readyItem,
      tags: [],
      archived_at: "2025-01-01T00:01:00Z",
      updated_at: "2025-01-01T00:01:00Z",
    });

    renderWithProviders(<AdminTable initialContents={[readyItem]} channels={CHANNELS} />);

    fireEvent.click(screen.getByRole("button", { name: "Archive" }));
    const confirmDialog = screen.getByRole("dialog", { name: "Archive" });
    await act(async () => {
      fireEvent.click(within(confirmDialog).getByRole("button", { name: "Archive" }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByText("Empty Tags Content")).toBeDefined();
    expect(screen.getByText("Archived")).toBeDefined();
    expect(screen.getByRole("button", { name: "Unarchive" })).toBeDefined();
  });

  it("shows toast error when archive request fails without using window.alert", async () => {
    const readyItem = {
      ...ADMIN_CONTENTS[1],
      id: "r-fail",
      status: "ready" as const,
      title: "Fail Archive",
      archived_at: null,
    };

    vi.spyOn(api, "archiveContent").mockRejectedValue(new Error("Archive failed"));

    renderWithProviders(<AdminTable initialContents={[readyItem]} channels={CHANNELS} />);

    fireEvent.click(screen.getByRole("button", { name: "Archive" }));
    const confirmDialog = screen.getByRole("dialog", { name: "Archive" });
    await act(async () => {
      fireEvent.click(within(confirmDialog).getByRole("button", { name: "Archive" }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByText("Archive failed")).toBeDefined();
  });

  it("retries polling after a transient failure and updates the row on the next successful poll", async () => {
    vi.useFakeTimers();
    const pendingItem = {
      ...ADMIN_CONTENTS[0],
      id: "p-retry",
      status: "processing" as const,
      title: "Converting Video",
      updated_at: "2025-01-01T00:00:00Z",
    };

    const getSpy = vi
      .spyOn(api, "getAdminContents")
      .mockRejectedValueOnce(new Error("temporary network error"))
      .mockResolvedValueOnce({
        contents: [
          {
            ...pendingItem,
            status: "ready",
            title: "Converted Video",
            updated_at: "2025-01-01T00:01:00Z",
          },
        ],
        total: 1,
        limit: 100,
        next_cursor: null,
        prev_cursor: null,
        has_next: false,
        has_prev: false,
      });

    renderWithProviders(<AdminTable initialContents={[pendingItem]} channels={CHANNELS} />);

    // 1回目: 通信失敗してもポーリングは停止しない
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
      await Promise.resolve();
    });
    expect(getSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Processing")).toBeDefined();

    // 2回目: 再試行が成功し表示中の行が更新される
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
      await Promise.resolve();
    });
    expect(getSpy).toHaveBeenCalledTimes(2);
    expect(screen.getByText("Converted Video")).toBeDefined();
    expect(screen.getByText("Ready")).toBeDefined();
  });

  it("handles archive response with null tags without crashing and opens EditModal cleanly", async () => {
    const nullTagsItem = {
      ...ADMIN_CONTENTS[1],
      id: "r-null-tags",
      status: "ready" as const,
      title: "Null Tags Content",
      tags: null as unknown as string[],
      archived_at: null,
    };

    vi.spyOn(api, "archiveContent").mockResolvedValue({
      ...nullTagsItem,
      tags: null as unknown as string[],
      archived_at: "2025-01-01T00:01:00Z",
      updated_at: "2025-01-01T00:01:00Z",
    });

    renderWithProviders(<AdminTable initialContents={[nullTagsItem]} channels={CHANNELS} />);

    fireEvent.click(screen.getByRole("button", { name: "Archive" }));
    const confirmDialog = screen.getByRole("dialog", { name: "Archive" });
    await act(async () => {
      fireEvent.click(within(confirmDialog).getByRole("button", { name: "Archive" }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByText("Null Tags Content")).toBeDefined();
    expect(screen.getByText("Archived")).toBeDefined();

    // 再描画された行の編集画面を開いてもクラッシュせず、tags 入力が空文字になる
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByRole("dialog", { name: "Edit Content" })).toBeDefined();
    expect(screen.getByDisplayValue("Null Tags Content")).toBeDefined();
  });

  it("renders icon action buttons with accessible labels and opens EditModal when row is clicked or activated via keyboard", () => {
    const item = { ...ADMIN_CONTENTS[0], id: "row-1", title: "Row Tap Target" };
    renderWithProviders(<AdminTable initialContents={[item]} channels={CHANNELS} />);

    const editBtn = screen.getByRole("button", { name: "Edit" });
    const subtitlesBtn = screen.getByRole("button", { name: "Subtitles" });
    const archiveBtn = screen.getByRole("button", { name: "Archive" });
    expect(editBtn.getAttribute("title")).toBe("Edit");
    expect(subtitlesBtn.getAttribute("title")).toBe("Subtitles");
    expect(archiveBtn.getAttribute("title")).toBe("Archive");
    expect(editBtn.textContent).toBe("");

    // 行セルのタップ/クリックで編集モーダルが開く
    fireEvent.click(screen.getByText("Row Tap Target"));
    expect(screen.getByRole("dialog", { name: "Edit Content" })).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog", { name: "Edit Content" })).toBeNull();

    // 行へのキーボード Enter / Space でも編集モーダルが開く
    const dataRow = screen.getByText("Row Tap Target").closest("tr") as HTMLTableRowElement;
    fireEvent.keyDown(dataRow, { key: "Enter" });
    expect(screen.getByRole("dialog", { name: "Edit Content" })).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    fireEvent.keyDown(dataRow, { key: " " });
    expect(screen.getByRole("dialog", { name: "Edit Content" })).toBeDefined();
  });

  it("does not open EditModal when subtitle or archive icon button is clicked or activated with keyboard", () => {
    const item = { ...ADMIN_CONTENTS[0], id: "row-stop", title: "Stop Propagation Target" };
    renderWithProviders(<AdminTable initialContents={[item]} channels={CHANNELS} />);

    // 字幕アイコンボタン押下で SubtitleEditorModal のみが開き、EditModal は開かない
    const subtitlesBtn = screen.getByRole("button", { name: "Subtitles" });
    fireEvent.click(subtitlesBtn);
    expect(screen.getByRole("dialog", { name: /Subtitle|字幕/i })).toBeDefined();
    expect(screen.queryByRole("dialog", { name: "Edit Content" })).toBeNull();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: /Subtitle|字幕/i })).toBeNull();

    // アーカイブアイコンボタン押下で確認モーダルのみが開き、EditModal は開かない
    const archiveBtn = screen.getByRole("button", { name: "Archive" });
    fireEvent.click(archiveBtn);
    expect(screen.getByRole("dialog", { name: "Archive" })).toBeDefined();
    expect(screen.queryByRole("dialog", { name: "Edit Content" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    // アイコンボタン上の Enter / Space キーでも親行の EditModal が開かない
    fireEvent.keyDown(subtitlesBtn, { key: "Enter" });
    fireEvent.keyDown(archiveBtn, { key: " " });
    expect(screen.queryByRole("dialog", { name: "Edit Content" })).toBeNull();
  });

  it("translates content type and status labels when Japanese is selected", () => {
    localStorage.setItem("pechka_lang", "ja");
    const items = [
      {
        ...ADMIN_CONTENTS[0],
        id: "ja-1",
        content_type: "video" as const,
        status: "ready" as const,
      },
      {
        ...ADMIN_CONTENTS[0],
        id: "ja-2",
        content_type: "document" as const,
        status: "processing" as const,
      },
    ];
    renderWithProviders(<AdminTable initialContents={items} channels={CHANNELS} />);

    expect(screen.getByText("動画")).toBeDefined();
    expect(screen.getByText("準備完了")).toBeDefined();
    expect(screen.getByText("ドキュメント")).toBeDefined();
    expect(screen.getByText("処理中")).toBeDefined();
  });
});
