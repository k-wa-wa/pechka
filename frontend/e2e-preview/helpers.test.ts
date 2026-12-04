import { describe, expect, it } from "vitest";
import {
  createRunId,
  createSearchKeyword,
  createTestTitle,
  hasAdminContentsResponseShape,
  isAllowedConsoleError,
  normalizePreviewBaseUrl,
  normalizeThumbnailPath,
  resolveFirstPlaylistEntry,
  resolveHlsEntryUrlPath,
  TEST_PREFIX,
} from "./helpers";

describe("e2e-preview helpers", () => {
  describe("normalizePreviewBaseUrl", () => {
    it("strips trailing slashes from valid https/http URLs", () => {
      expect(normalizePreviewBaseUrl("https://pechka-pr-42.wpcapp.net/")).toBe(
        "https://pechka-pr-42.wpcapp.net",
      );
      expect(normalizePreviewBaseUrl("  http://localhost:8080///  ")).toBe("http://localhost:8080");
      expect(normalizePreviewBaseUrl("https://example.com/sub/")).toBe("https://example.com/sub");
    });

    it("throws when PREVIEW_BASE_URL is empty or invalid", () => {
      expect(() => normalizePreviewBaseUrl(undefined)).toThrow(/PREVIEW_BASE_URL is required/);
      expect(() => normalizePreviewBaseUrl("   ")).toThrow(/PREVIEW_BASE_URL is required/);
      expect(() => normalizePreviewBaseUrl("not-a-url")).toThrow(/not a valid URL/);
      expect(() => normalizePreviewBaseUrl("ftp://pechka.example.com")).toThrow(
        /must use http:\/\/ or https:\/\//,
      );
    });
  });

  describe("createRunId / createSearchKeyword / createTestTitle", () => {
    it("creates alphanumeric runId, search keyword, and prefixed title", () => {
      const runId = createRunId(1700000000000, "ab-12_CD!");
      expect(runId).toMatch(/^[a-z0-9]+$/);
      expect(runId.endsWith("ab12cd")).toBe(true);

      const keyword = createSearchKeyword(runId);
      expect(keyword).toBe(`e2epreview${runId}`);

      const title = createTestTitle("  Doc Journey ", runId);
      expect(title).toBe(`${TEST_PREFIX} Doc Journey ${keyword}`);
    });

    it("throws if runId has no alphanumeric characters", () => {
      expect(() => createSearchKeyword("---")).toThrow(/alphanumeric/);
    });
  });

  describe("isAllowedConsoleError", () => {
    it("matches allowed error patterns including stateful global regexes", () => {
      const patterns = [/status of 404/gi, /does-not-exist-e2e/];
      expect(
        isAllowedConsoleError(
          "Failed to load resource: the server responded with a status of 404 ()",
          patterns,
        ),
      ).toBe(true);
      expect(
        isAllowedConsoleError(
          "Failed to load resource: the server responded with a status of 404 ()",
          patterns,
        ),
      ).toBe(true);
      expect(isAllowedConsoleError("Uncaught TypeError: boom", patterns)).toBe(false);
    });
  });

  describe("normalizeThumbnailPath", () => {
    it("normalizes leading slashes and thumbnails/ prefix", () => {
      expect(normalizeThumbnailPath("thumbnails/abc/thumb.jpg")).toBe("/thumbnails/abc/thumb.jpg");
      expect(normalizeThumbnailPath("/thumbnails/abc/thumb.jpg")).toBe("/thumbnails/abc/thumb.jpg");
      expect(normalizeThumbnailPath("abc/thumb.jpg")).toBe("/thumbnails/abc/thumb.jpg");
    });

    it("throws on empty thumbnailKey", () => {
      expect(() => normalizeThumbnailPath("thumbnails/")).toThrow(/must not be empty/);
    });
  });

  describe("HLS playlist helpers", () => {
    it("extracts first media/variant entry and resolves relative URLs", () => {
      const m3u8 = [
        "#EXTM3U",
        "#EXT-X-STREAM-INF:BANDWIDTH=1280000,RESOLUTION=1280x720",
        "",
        "720p/index.m3u8",
        "480p/index.m3u8",
      ].join("\n");
      const entry = resolveFirstPlaylistEntry(m3u8);
      expect(entry).toBe("720p/index.m3u8");
      expect(resolveHlsEntryUrlPath("/resources/hls/vid1/master.m3u8", entry!)).toBe(
        "/resources/hls/vid1/720p/index.m3u8",
      );
      expect(resolveHlsEntryUrlPath("/resources/hls/vid1/720p/index.m3u8", "seg_000.ts")).toBe(
        "/resources/hls/vid1/720p/seg_000.ts",
      );
      expect(resolveHlsEntryUrlPath("/resources/hls/vid1/master.m3u8", "/abs/v.m3u8")).toBe(
        "/abs/v.m3u8",
      );
    });

    it("returns null when playlist has only comments or blank lines", () => {
      expect(resolveFirstPlaylistEntry("#EXTM3U\n#EXT-X-ENDLIST\n")).toBeNull();
    });
  });

  describe("hasAdminContentsResponseShape", () => {
    it("validates required AdminContentsResponse fields", () => {
      expect(
        hasAdminContentsResponseShape({
          contents: [],
          total: 1,
          limit: 20,
          next_cursor: null,
          prev_cursor: null,
          has_next: false,
          has_prev: false,
        }),
      ).toBe(true);

      expect(
        hasAdminContentsResponseShape({
          contents: [],
          total: 1,
          limit: 20,
          next_cursor: "abc",
          prev_cursor: null,
          has_next: true,
          has_prev: false,
        }),
      ).toBe(true);

      expect(hasAdminContentsResponseShape([])).toBe(false);
      expect(
        hasAdminContentsResponseShape({
          contents: [],
          total: 1,
          limit: 20,
          next_cursor: 123,
          prev_cursor: null,
          has_next: false,
          has_prev: false,
        }),
      ).toBe(false);
    });
  });
});
