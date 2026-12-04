import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as api from "@/lib/api";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import type { SubtitleCue, SubtitleTrack } from "@/lib/types";
import { ADMIN_CONTENTS } from "@/mocks/fixtures";
import SubtitleEditorModal from "./SubtitleEditorModal";

const TRACK: SubtitleTrack = {
  id: "trk-1",
  content_id: ADMIN_CONTENTS[0].id,
  language: "ja",
  status: "draft",
  model: "whisper",
  created_at: "2025-01-01T00:00:00Z",
  updated_at: "2025-01-01T00:00:00Z",
};

const CUES: SubtitleCue[] = [
  {
    id: "cue-1",
    track_id: "trk-1",
    seq: 1,
    start_ms: 0,
    end_ms: 2000,
    text: "Hello world",
    original_text: "Original hello",
    flagged: true,
    updated_at: "2025-01-01T00:00:00Z",
  },
];

describe("SubtitleEditorModal", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("renders empty state in English by default when no subtitle tracks exist", async () => {
    vi.spyOn(api, "getSubtitleTracks").mockResolvedValueOnce([]);
    render(
      <LanguageProvider>
        <SubtitleEditorModal content={ADMIN_CONTENTS[0]} onClose={vi.fn()} />
      </LanguageProvider>,
    );

    expect(screen.getByText("Loading...")).toBeDefined();
    expect(await screen.findByText("No subtitles available for this content")).toBeDefined();
    expect(screen.getByRole("button", { name: "Close" })).toBeDefined();
  });

  it("renders localized Japanese labels when pechka_lang is ja and supports publish/delete", async () => {
    localStorage.setItem("pechka_lang", "ja");
    vi.spyOn(api, "getSubtitleTracks").mockResolvedValueOnce([TRACK]);
    vi.spyOn(api, "getSubtitleCues").mockResolvedValueOnce(CUES);
    const toggleSpy = vi
      .spyOn(api, "updateSubtitleTrackStatus")
      .mockResolvedValueOnce({ ...TRACK, status: "published" });
    const deleteSpy = vi.spyOn(api, "deleteSubtitleCue").mockResolvedValueOnce();

    render(
      <LanguageProvider>
        <SubtitleEditorModal content={ADMIN_CONTENTS[0]} onClose={vi.fn()} />
      </LanguageProvider>,
    );

    expect(await screen.findByText("下書き")).toBeDefined();
    expect(await screen.findByText("要確認 1件")).toBeDefined();
    expect(screen.getByRole("button", { name: "閉じる" })).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "公開する" }));
    await waitFor(() => expect(toggleSpy).toHaveBeenCalledWith("trk-1", "published"));
    expect(await screen.findByText("公開中")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "削除" }));
    await waitFor(() => expect(deleteSpy).toHaveBeenCalledWith("cue-1"));
    expect(screen.queryByDisplayValue("Hello world")).toBeNull();
  });

  it("renders English labels for track controls and cue actions", async () => {
    vi.spyOn(api, "getSubtitleTracks").mockResolvedValueOnce([TRACK]);
    vi.spyOn(api, "getSubtitleCues").mockResolvedValueOnce(CUES);

    render(
      <LanguageProvider>
        <SubtitleEditorModal content={ADMIN_CONTENTS[0]} onClose={vi.fn()} />
      </LanguageProvider>,
    );

    expect(await screen.findByText("Draft")).toBeDefined();
    expect(await screen.findByText("Flagged: 1")).toBeDefined();
    expect(screen.getByRole("button", { name: "Publish" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Insert cue after" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Delete" })).toBeDefined();
  });
});
