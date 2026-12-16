import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import SearchPanel from "./SearchPanel";

describe("SearchPanel", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    localStorage.clear();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("renders search input and shows searching indicator on input", () => {
    render(
      <LanguageProvider>
        <SearchPanel onSelectResult={vi.fn()} />
      </LanguageProvider>,
    );

    const input = screen.getByPlaceholderText("Search contents...");
    fireEvent.change(input, { target: { value: "summer" } });
    expect(screen.getByText("Searching...")).toBeDefined();
    expect(screen.getByRole("button", { name: "Clear" })).toBeDefined();
  });

  it("renders debounced search results and invokes onSelectResult on item click", async () => {
    vi.useFakeTimers();
    const onSelectResult = vi.fn();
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
          tags: ["summer"],
          status: "ready",
        },
      ],
    }) as typeof fetch;

    render(
      <LanguageProvider>
        <SearchPanel onSelectResult={onSelectResult} />
      </LanguageProvider>,
    );

    const input = screen.getByPlaceholderText("Search contents...");
    fireEvent.change(input, { target: { value: "Summer" } });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
      await Promise.resolve();
    });

    expect(global.fetch).toHaveBeenCalledWith("/api/v1/search?q=Summer&limit=10");
    const link = screen.getByRole("link", { name: /Summer Beach/ });
    expect(link.getAttribute("href")).toBe("/contents/vid001");

    fireEvent.click(link);
    expect(onSelectResult).toHaveBeenCalledTimes(1);
  });

  it("renders empty state when search returns zero results", async () => {
    vi.useFakeTimers();
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [],
    }) as typeof fetch;

    render(
      <LanguageProvider>
        <SearchPanel onSelectResult={vi.fn()} />
      </LanguageProvider>,
    );

    const input = screen.getByPlaceholderText("Search contents...");
    fireEvent.change(input, { target: { value: "nonexistent" } });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
      await Promise.resolve();
    });

    expect(screen.getByText('No contents matching "nonexistent"')).toBeDefined();
  });

  it("translates content type badge in search results when Japanese is selected", async () => {
    localStorage.setItem("pechka_lang", "ja");
    vi.useFakeTimers();
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          short_id: "doc001",
          title: "Architecture Guide",
          description: "",
          content_type: "document",
          channel_id: "tech-feed",
          channel_name: "Tech Feed",
          tags: [],
          status: "ready",
        },
      ],
    }) as typeof fetch;

    render(
      <LanguageProvider>
        <SearchPanel onSelectResult={vi.fn()} />
      </LanguageProvider>,
    );

    const input = screen.getByPlaceholderText("コンテンツを検索...");
    fireEvent.change(input, { target: { value: "Guide" } });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
      await Promise.resolve();
    });

    expect(screen.getByText("ドキュメント")).toBeDefined();
  });
});
