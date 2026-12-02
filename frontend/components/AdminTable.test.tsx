import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as api from "@/lib/api";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import { ToastProvider } from "@/lib/nuage-ui";
import { ADMIN_CONTENTS, CHANNELS } from "@/mocks/fixtures";
import AdminTable from "./AdminTable";

describe("AdminTable", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("renders admin table headers and contents", () => {
    render(
      <LanguageProvider>
        <AdminTable initialContents={ADMIN_CONTENTS} channels={CHANNELS} />
      </LanguageProvider>,
    );

    expect(screen.getByText(ADMIN_CONTENTS[0].title)).toBeDefined();
    expect(screen.queryByLabelText("Sort by")).toBeNull();
  });

  it("renders sort select when onSortChange is provided and invokes callback", () => {
    const onSortChange = vi.fn();
    render(
      <LanguageProvider>
        <AdminTable
          initialContents={ADMIN_CONTENTS}
          channels={CHANNELS}
          sort="updated_desc"
          onSortChange={onSortChange}
        />
      </LanguageProvider>,
    );

    const select = screen.getByLabelText("Sort by") as HTMLSelectElement;
    expect(select.value).toBe("updated_desc");
    expect(select.options).toHaveLength(6);

    fireEvent.change(select, { target: { value: "title_asc" } });
    expect(onSortChange).toHaveBeenCalledWith("title_asc");
  });

  it("disables sort select when sortDisabled is true", () => {
    render(
      <LanguageProvider>
        <AdminTable
          initialContents={ADMIN_CONTENTS}
          channels={CHANNELS}
          sort="updated_desc"
          onSortChange={vi.fn()}
          sortDisabled={true}
        />
      </LanguageProvider>,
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

    render(
      <LanguageProvider>
        <AdminTable initialContents={[pendingItem, readyItem]} channels={CHANNELS} />
      </LanguageProvider>,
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
      render(
        <LanguageProvider>
          <AdminTable initialContents={[pendingItem, readyItem]} channels={CHANNELS} />
        </LanguageProvider>,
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

    render(
      <LanguageProvider>
        <AdminTable initialContents={[pendingItem, readyItem]} channels={CHANNELS} />
      </LanguageProvider>,
    );

    const archiveButtons = screen.getAllByRole("button", { name: "Archive" });
    fireEvent.click(archiveButtons[1]);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Confirm Archive" }));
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

    render(
      <LanguageProvider>
        <ToastProvider>
          <AdminTable initialContents={[readyItem]} channels={CHANNELS} />
        </ToastProvider>
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Archive" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Confirm Archive" }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByText("Empty Tags Content")).toBeDefined();
    expect(screen.getByText("Archived")).toBeDefined();
    expect(screen.getByRole("button", { name: "Unarchive" })).toBeDefined();
    expect(screen.getByText("Content archived")).toBeDefined();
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

    render(
      <LanguageProvider>
        <AdminTable initialContents={[pendingItem]} channels={CHANNELS} />
      </LanguageProvider>,
    );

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

    render(
      <LanguageProvider>
        <AdminTable initialContents={[nullTagsItem]} channels={CHANNELS} />
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Archive" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Confirm Archive" }));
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

  it("does not call archiveContent when Cancel is clicked in confirmation modal", () => {
    const archiveSpy = vi.spyOn(api, "archiveContent");
    const readyItem = {
      ...ADMIN_CONTENTS[1],
      id: "r-cancel",
      status: "ready" as const,
      archived_at: null,
    };

    render(
      <LanguageProvider>
        <ToastProvider>
          <AdminTable initialContents={[readyItem]} channels={CHANNELS} />
        </ToastProvider>
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Archive" }));
    expect(screen.getByRole("dialog", { name: "Archive" })).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog", { name: "Archive" })).toBeNull();
    expect(archiveSpy).not.toHaveBeenCalled();
  });

  it("shows toast only (without duplicate Alert) on archive failure inside ToastProvider, and shows Alert outside ToastProvider without window.alert", async () => {
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});
    vi.spyOn(api, "archiveContent").mockRejectedValue(new Error("Archive failed on server"));
    const readyItem = {
      ...ADMIN_CONTENTS[1],
      id: "r-fail",
      status: "ready" as const,
      archived_at: null,
    };

    const { unmount } = render(
      <LanguageProvider>
        <ToastProvider>
          <AdminTable initialContents={[readyItem]} channels={CHANNELS} />
        </ToastProvider>
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Archive" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Confirm Archive" }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(alertSpy).not.toHaveBeenCalled();
    expect(screen.getByText("Archive failed on server")).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();

    unmount();

    render(
      <LanguageProvider>
        <AdminTable initialContents={[readyItem]} channels={CHANNELS} />
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Archive" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Confirm Archive" }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(alertSpy).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe("Archive failed on server");
  });

  it("prevents closing confirmation modal via Escape, backdrop click, or close button while archiving", async () => {
    let resolveArchive: ((value: (typeof ADMIN_CONTENTS)[1]) => void) | undefined;
    vi.spyOn(api, "archiveContent").mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveArchive = resolve;
        }),
    );

    const readyItem = {
      ...ADMIN_CONTENTS[1],
      id: "r-pending",
      status: "ready" as const,
      archived_at: null,
    };

    render(
      <LanguageProvider>
        <ToastProvider>
          <AdminTable initialContents={[readyItem]} channels={CHANNELS} />
        </ToastProvider>
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Archive" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm Archive" }));

    expect(screen.getByRole("dialog", { name: "Archive" })).toBeDefined();

    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(document.querySelector(".nui-modal-backdrop")!);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(screen.getByRole("dialog", { name: "Archive" })).toBeDefined();

    await act(async () => {
      resolveArchive?.({
        ...readyItem,
        archived_at: "2025-01-01T00:01:00Z",
        updated_at: "2025-01-01T00:01:00Z",
      });
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.queryByRole("dialog", { name: "Archive" })).toBeNull();
  });
});
