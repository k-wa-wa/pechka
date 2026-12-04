import { randomBytes } from "node:crypto";
import { test as base, expect } from "@playwright/test";
import {
  createRunId,
  createSearchKeyword,
  createTestTitle,
  isAllowedConsoleError,
  normalizePreviewBaseUrl,
} from "./helpers";

export interface AdminContentItem {
  id: string;
  short_id: string;
  content_type: string;
  channel_id?: string;
  title: string;
  description: string;
  tags: string[];
  status: string;
  document_key?: string | null;
  document_mime_type?: string | null;
  published_at: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminContentsPage {
  contents: AdminContentItem[];
  total: number;
  limit: number;
  next_cursor: string | null;
  prev_cursor: string | null;
  has_next: boolean;
  has_prev: boolean;
}

export interface PublicContentItem {
  short_id: string;
  content_type: string;
  channel_id?: string;
  channel_name?: string;
  title: string;
  description: string;
  tags: string[];
  status: string;
  thumbnail_key: string | null;
  document_key?: string | null;
  document_mime_type?: string | null;
  published_at: string | null;
  updated_at: string;
}

export interface SearchHitItem {
  short_id: string;
  title: string;
  description: string;
  content_type: string;
  channel_id?: string;
  tags: string[];
  status: string;
}

interface ServerErrorRecord {
  status: number;
  method: string;
  url: string;
}

interface RuntimeMonitor {
  allowConsoleErrorPattern: (pattern: RegExp) => () => void;
  withAllowedConsoleError: <T>(pattern: RegExp, fn: () => Promise<T>) => Promise<T>;
}

interface PreviewDataHelper {
  runId: string;
  searchKeyword: string;
  makeTitle: (label: string) => string;
  trackContentId: (id: string) => void;
  waitForAdminContent: (
    id: string,
    matcher?: (content: AdminContentItem) => boolean,
  ) => Promise<AdminContentItem>;
  waitForAdminContentRemoved: (id: string) => Promise<void>;
  waitForPublicContent: (
    shortId: string,
    matcher?: (content: PublicContentItem) => boolean,
  ) => Promise<PublicContentItem>;
  waitForPublicContentHidden: (shortId: string) => Promise<void>;
  waitForSearchHit: (query: string, expectedShortId: string) => Promise<SearchHitItem[]>;
}

interface PreviewFixtures {
  previewBaseUrl: string;
  runtimeMonitor: RuntimeMonitor;
  runtimeGuard: undefined;
  previewData: PreviewDataHelper;
}

const SYNC_TIMEOUT_MS = 30_000;
const SYNC_INTERVALS_MS = [1_000, 2_000, 2_000, 3_000];

export const test = base.extend<PreviewFixtures>({
  previewBaseUrl: async ({ baseURL: _baseURL }, use) => {
    const baseUrl = normalizePreviewBaseUrl(process.env.PREVIEW_BASE_URL);
    await use(baseUrl);
  },

  runtimeMonitor: async ({ page }, use, testInfo) => {
    const pageErrors: string[] = [];
    const serverErrors: ServerErrorRecord[] = [];
    const unexpectedConsoleErrors: string[] = [];
    const allowedConsoleErrors: string[] = [];
    const allowedPatterns: RegExp[] = [];

    const onPageError = (err: Error) => {
      pageErrors.push(err.stack || err.message || String(err));
    };

    const onResponse = (res: import("@playwright/test").Response) => {
      if (res.status() >= 500) {
        serverErrors.push({
          status: res.status(),
          method: res.request().method(),
          url: res.url(),
        });
      }
    };

    const onConsole = (msg: import("@playwright/test").ConsoleMessage) => {
      if (msg.type() !== "error") return;
      const text = msg.text();
      if (isAllowedConsoleError(text, allowedPatterns)) {
        allowedConsoleErrors.push(text);
      } else {
        unexpectedConsoleErrors.push(text);
      }
    };

    page.on("pageerror", onPageError);
    page.on("response", onResponse);
    page.on("console", onConsole);

    const allowConsoleErrorPattern = (pattern: RegExp): (() => void) => {
      allowedPatterns.push(pattern);
      return () => {
        const idx = allowedPatterns.indexOf(pattern);
        if (idx >= 0) {
          allowedPatterns.splice(idx, 1);
        }
      };
    };

    const withAllowedConsoleError = async <T>(
      pattern: RegExp,
      fn: () => Promise<T>,
    ): Promise<T> => {
      const revoke = allowConsoleErrorPattern(pattern);
      try {
        return await fn();
      } finally {
        revoke();
      }
    };

    await use({ allowConsoleErrorPattern, withAllowedConsoleError });

    page.off("pageerror", onPageError);
    page.off("response", onResponse);
    page.off("console", onConsole);

    const hasFailures =
      pageErrors.length > 0 || serverErrors.length > 0 || unexpectedConsoleErrors.length > 0;

    if (hasFailures || testInfo.status !== testInfo.expectedStatus) {
      await testInfo.attach("runtime-diagnostics.json", {
        body: Buffer.from(
          JSON.stringify(
            {
              pageErrors,
              serverErrors,
              unexpectedConsoleErrors,
              allowedConsoleErrors,
            },
            null,
            2,
          ),
          "utf-8",
        ),
        contentType: "application/json",
      });
    }

    if (hasFailures) {
      const summary = [
        pageErrors.length > 0 ? `pageerror(${pageErrors.length}): ${pageErrors.join(" | ")}` : "",
        serverErrors.length > 0
          ? `5xx(${serverErrors.length}): ${serverErrors
              .map((e) => `${e.status} ${e.method} ${e.url}`)
              .join(" | ")}`
          : "",
        unexpectedConsoleErrors.length > 0
          ? `console.error(${unexpectedConsoleErrors.length}): ${unexpectedConsoleErrors.join(" | ")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n");

      throw new Error(`Runtime abnormalities detected:\n${summary}`);
    }
  },

  runtimeGuard: [
    async ({ runtimeMonitor: _monitor }, use) => {
      await use(undefined);
    },
    { auto: true },
  ],

  previewData: async ({ previewBaseUrl, request }, use) => {
    const runId = createRunId(Date.now(), randomBytes(4).toString("hex"));
    const searchKeyword = createSearchKeyword(runId);
    const trackedIds = new Set<string>();

    const trackContentId = (id: string) => {
      if (id.trim()) {
        trackedIds.add(id.trim());
      }
    };

    const waitForAdminContent = async (
      id: string,
      matcher?: (content: AdminContentItem) => boolean,
    ): Promise<AdminContentItem> => {
      let matched: AdminContentItem | undefined;
      await expect
        .poll(
          async () => {
            const res = await request.get(
              `${previewBaseUrl}/api/v1/admin/contents?limit=100&sort=updated_desc`,
            );
            if (!res.ok()) return false;
            const body = (await res.json()) as AdminContentsPage;
            const found = body.contents.find((item) => item.id === id);
            if (!found) return false;
            if (matcher && !matcher(found)) return false;
            matched = found;
            return true;
          },
          {
            message: `Waiting for admin content ${id} to sync via Benthos`,
            timeout: SYNC_TIMEOUT_MS,
            intervals: SYNC_INTERVALS_MS,
          },
        )
        .toBe(true);
      return matched!;
    };

    const waitForAdminContentRemoved = async (id: string): Promise<void> => {
      await expect
        .poll(
          async () => {
            const res = await request.get(
              `${previewBaseUrl}/api/v1/admin/contents?limit=100&sort=updated_desc`,
            );
            if (!res.ok()) return false;
            const body = (await res.json()) as AdminContentsPage;
            return !body.contents.some((item) => item.id === id);
          },
          {
            message: `Waiting for admin content ${id} to be removed from MongoDB`,
            timeout: SYNC_TIMEOUT_MS,
            intervals: SYNC_INTERVALS_MS,
          },
        )
        .toBe(true);
    };

    const waitForPublicContent = async (
      shortId: string,
      matcher?: (content: PublicContentItem) => boolean,
    ): Promise<PublicContentItem> => {
      let matched: PublicContentItem | undefined;
      await expect
        .poll(
          async () => {
            const res = await request.get(`${previewBaseUrl}/api/v1/contents/${shortId}`);
            if (res.status() !== 200) return false;
            const body = (await res.json()) as PublicContentItem;
            if (matcher && !matcher(body)) return false;
            matched = body;
            return true;
          },
          {
            message: `Waiting for public content ${shortId} to sync to MongoDB`,
            timeout: SYNC_TIMEOUT_MS,
            intervals: SYNC_INTERVALS_MS,
          },
        )
        .toBe(true);
      return matched!;
    };

    const waitForPublicContentHidden = async (shortId: string): Promise<void> => {
      await expect
        .poll(
          async () => {
            const res = await request.get(`${previewBaseUrl}/api/v1/contents/${shortId}`);
            return res.status();
          },
          {
            message: `Waiting for public content ${shortId} to return 404`,
            timeout: SYNC_TIMEOUT_MS,
            intervals: SYNC_INTERVALS_MS,
          },
        )
        .toBe(404);
    };

    const waitForSearchHit = async (
      query: string,
      expectedShortId: string,
    ): Promise<SearchHitItem[]> => {
      let matched: SearchHitItem[] = [];
      await expect
        .poll(
          async () => {
            const res = await request.get(
              `${previewBaseUrl}/api/v1/search?q=${encodeURIComponent(query)}&limit=20`,
            );
            if (res.status() !== 200) return false;
            const hits = (await res.json()) as SearchHitItem[];
            if (!hits.some((item) => item.short_id === expectedShortId)) return false;
            matched = hits;
            return true;
          },
          {
            message: `Waiting for search query "${query}" to index ${expectedShortId}`,
            timeout: SYNC_TIMEOUT_MS,
            intervals: SYNC_INTERVALS_MS,
          },
        )
        .toBe(true);
      return matched;
    };

    let testError: unknown;
    try {
      await use({
        runId,
        searchKeyword,
        makeTitle: (label: string) => createTestTitle(label, runId),
        trackContentId,
        waitForAdminContent,
        waitForAdminContentRemoved,
        waitForPublicContent,
        waitForPublicContentHidden,
        waitForSearchHit,
      });
    } catch (err) {
      testError = err;
    }

    const cleanupFailures: string[] = [];
    for (const id of trackedIds) {
      try {
        const res = await request.delete(`${previewBaseUrl}/api/v1/admin/contents/${id}`);
        if (res.status() !== 204) {
          const msg = `Failed to cleanup test content ${id}: DELETE returned HTTP ${res.status()}`;
          console.error(msg);
          cleanupFailures.push(msg);
        }
      } catch (err) {
        const msg = `Failed to cleanup test content ${id}: ${String(err)}`;
        console.error(msg);
        cleanupFailures.push(msg);
      }
    }

    if (testError !== undefined) {
      throw testError;
    }
    if (cleanupFailures.length > 0) {
      throw new Error(`Preview test data cleanup failed:\n${cleanupFailures.join("\n")}`);
    }
  },
});

export { expect };
