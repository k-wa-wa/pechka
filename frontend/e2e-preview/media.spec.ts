import { type AdminContentsPage, expect, type PublicContentItem, test } from "./fixtures";
import {
  normalizeThumbnailPath,
  resolveFirstPlaylistEntry,
  resolveHlsEntryUrlPath,
} from "./helpers";

interface VariantInfo {
  variant_type: string;
  hls_key: string;
}

test.describe("Preview Media Delivery (HLS & Thumbnails)", () => {
  test("Scenario 4: HLS master/variant/segment delivery, thumbnail, and player render", async ({
    page,
    request,
    previewBaseUrl,
  }) => {
    const targetContent =
      await test.step("Discover a ready video or vr360 content with published variants", async (): Promise<PublicContentItem | null> => {
        const candidates: string[] = [];

        const publicRes = await request.get(`${previewBaseUrl}/api/v1/contents?limit=100`);
        expect(publicRes.status()).toBe(200);
        const publicItems = (await publicRes.json()) as PublicContentItem[];
        const sortedPublic = [...publicItems].sort((a, b) => {
          if (a.content_type === "video" && b.content_type !== "video") return -1;
          if (a.content_type !== "video" && b.content_type === "video") return 1;
          return 0;
        });

        for (const item of sortedPublic) {
          if (
            item.status === "ready" &&
            (item.content_type === "video" || item.content_type === "vr360")
          ) {
            candidates.push(item.short_id);
          }
        }

        if (candidates.length === 0) {
          const adminRes = await request.get(`${previewBaseUrl}/api/v1/admin/contents?limit=100`);
          expect(adminRes.status()).toBe(200);
          const adminPage = (await adminRes.json()) as AdminContentsPage;
          for (const item of adminPage.contents) {
            if (
              item.status === "ready" &&
              !item.archived_at &&
              (item.content_type === "video" || item.content_type === "vr360")
            ) {
              candidates.push(item.short_id);
            }
          }
        }

        for (const shortId of candidates) {
          const detailRes = await request.get(`${previewBaseUrl}/api/v1/contents/${shortId}`);
          if (detailRes.status() !== 200) continue;

          const variantsRes = await request.get(
            `${previewBaseUrl}/api/v1/contents/${shortId}/variants`,
          );
          if (variantsRes.status() !== 200) continue;

          const variants = (await variantsRes.json()) as VariantInfo[];
          if (variants.length > 0) {
            return (await detailRes.json()) as PublicContentItem;
          }
        }

        return null;
      });

    if (!targetContent) {
      test.info().annotations.push({
        type: "skip-reason",
        description:
          "No synced ready video/vr360 content with variants found in Preview environment.",
      });
      test.skip(true, "No ready video/vr360 content with variants available in Preview");
      return;
    }

    const selected = targetContent;

    await test.step(`Verify HLS master, variant playlist, range segment, and 404 for ${selected.short_id}`, async () => {
      const masterPath = `/resources/hls/${selected.short_id}/master.m3u8`;
      const masterRes = await request.get(`${previewBaseUrl}${masterPath}`);
      expect(masterRes.status()).toBe(200);

      const masterText = await masterRes.text();
      expect(masterText.trimStart().startsWith("#EXTM3U")).toBe(true);

      const firstVariantEntry = resolveFirstPlaylistEntry(masterText);
      expect(firstVariantEntry).not.toBeNull();

      const variantPath = resolveHlsEntryUrlPath(masterPath, firstVariantEntry!);
      const variantRes = await request.get(`${previewBaseUrl}${variantPath}`);
      expect(variantRes.status()).toBe(200);

      const variantText = await variantRes.text();
      const firstSegmentEntry = resolveFirstPlaylistEntry(variantText);
      expect(firstSegmentEntry).not.toBeNull();

      const segmentPath = resolveHlsEntryUrlPath(variantPath, firstSegmentEntry!);
      const segmentRes = await request.get(`${previewBaseUrl}${segmentPath}`, {
        headers: { Range: "bytes=0-1023" },
      });
      expect([200, 206]).toContain(segmentRes.status());

      const missingHlsRes = await request.get(
        `${previewBaseUrl}/resources/hls/nope-e2e/master.m3u8`,
      );
      expect(missingHlsRes.status()).toBe(404);
    });

    if (selected.thumbnail_key) {
      await test.step("Verify thumbnail delivery and image Content-Type", async () => {
        const thumbPath = normalizeThumbnailPath(selected.thumbnail_key!);
        const thumbRes = await request.get(`${previewBaseUrl}${thumbPath}`);
        expect(thumbRes.status()).toBe(200);
        const contentType = thumbRes.headers()["content-type"] ?? "";
        expect(contentType.toLowerCase()).toMatch(/^image\//);
      });
    }

    await test.step(`Open /contents/${selected.short_id} and verify video element renders without HLS error`, async () => {
      await page.goto(`${previewBaseUrl}/contents/${selected.short_id}`);
      await expect(page.locator("h1")).toHaveText(selected.title);

      const video = page.locator("video").first();
      if (selected.content_type === "vr360") {
        await expect(video).toBeAttached();
      } else {
        await expect(video).toBeVisible();
      }

      await expect(page.getByText(/HLS error/i)).toHaveCount(0);
    });
  });
});
