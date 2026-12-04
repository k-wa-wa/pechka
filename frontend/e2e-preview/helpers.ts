export const TEST_PREFIX = "[E2E-PREVIEW]";

export interface AdminContentsShape {
  contents: unknown[];
  total: number;
  limit: number;
  next_cursor: string | null;
  prev_cursor: string | null;
  has_next: boolean;
  has_prev: boolean;
}

/**
 * Validate PREVIEW_BASE_URL and strip trailing slashes.
 */
export function normalizePreviewBaseUrl(rawUrl: string | undefined): string {
  const trimmed = (rawUrl ?? "").trim();
  if (!trimmed) {
    throw new Error("PREVIEW_BASE_URL is required (example: https://pechka-pr-123.wpcapp.net)");
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`PREVIEW_BASE_URL is not a valid URL: "${trimmed}"`);
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(
      `PREVIEW_BASE_URL must use http:// or https:// protocol (got "${parsed.protocol}")`,
    );
  }

  const normalizedPath = parsed.pathname.replace(/\/+$/, "");
  return `${parsed.origin}${normalizedPath}`;
}

/**
 * Generate a compact alphanumeric run identifier safe for URLs and search tokens.
 */
export function createRunId(timestampMs: number = Date.now(), randomSource?: string): string {
  const tsPart = Math.max(0, Math.floor(timestampMs)).toString(36);
  const rawRand = randomSource ?? Math.random().toString(36).slice(2, 8);
  const randPart = rawRand.toLowerCase().replace(/[^a-z0-9]/g, "") || "0000";
  return `${tsPart}${randPart.slice(0, 6)}`;
}

/**
 * Build a unique single-token search keyword indexed by Elasticsearch (title/description/tags).
 */
export function createSearchKeyword(runId: string): string {
  const sanitized = runId.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!sanitized) {
    throw new Error("runId must contain at least one alphanumeric character");
  }
  return `e2epreview${sanitized}`;
}

/**
 * Build a test-only content title prefixed with [E2E-PREVIEW].
 */
export function createTestTitle(label: string, runId: string): string {
  const cleanLabel = label.trim() || "scenario";
  return `${TEST_PREFIX} ${cleanLabel} ${createSearchKeyword(runId)}`;
}

/**
 * Check whether a browser console.error message is explicitly allowed by step patterns.
 */
export function isAllowedConsoleError(
  message: string,
  allowedPatterns: readonly RegExp[],
): boolean {
  return allowedPatterns.some((pattern) => {
    pattern.lastIndex = 0;
    return pattern.test(message);
  });
}

/**
 * Normalize MinIO thumbnail_key into the public /thumbnails/... path.
 */
export function normalizeThumbnailPath(thumbnailKey: string): string {
  const stripped = thumbnailKey
    .trim()
    .replace(/^\/+/, "")
    .replace(/^thumbnails\//, "");
  if (!stripped) {
    throw new Error("thumbnailKey must not be empty");
  }
  return `/thumbnails/${stripped}`;
}

/**
 * Extract the first non-comment, non-empty URI line from an HLS playlist.
 */
export function resolveFirstPlaylistEntry(m3u8Text: string): string | null {
  for (const rawLine of m3u8Text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }
    return line;
  }
  return null;
}

/**
 * Resolve a playlist entry path relative to a base playlist path.
 */
export function resolveHlsEntryUrlPath(playlistUrlPath: string, entry: string): string {
  if (entry.startsWith("http://") || entry.startsWith("https://")) {
    return entry;
  }
  if (entry.startsWith("/")) {
    return entry;
  }
  const lastSlash = playlistUrlPath.lastIndexOf("/");
  const baseDir = lastSlash >= 0 ? playlistUrlPath.slice(0, lastSlash + 1) : "/";
  return `${baseDir}${entry}`;
}

/**
 * Verify that an AdminContentsResponse payload satisfies api/openapi.yaml required properties.
 */
export function hasAdminContentsResponseShape(data: unknown): data is AdminContentsShape {
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return false;
  }
  const obj = data as Record<string, unknown>;
  const validCursor = (v: unknown): boolean => v === null || typeof v === "string";
  return (
    Array.isArray(obj.contents) &&
    typeof obj.total === "number" &&
    typeof obj.limit === "number" &&
    validCursor(obj.next_cursor) &&
    validCursor(obj.prev_cursor) &&
    typeof obj.has_next === "boolean" &&
    typeof obj.has_prev === "boolean"
  );
}
