import { expect, type PublicContentItem, test } from "./fixtures";

test.describe("Preview Public Pages, Settings & API Boundary", () => {
  test("Scenario 1: public home, channel navigation, filter, detail, and 404 routes", async ({
    page,
    request,
    previewBaseUrl,
    runtimeMonitor,
  }) => {
    await test.step("Open / and verify header, heading, and filter bar", async () => {
      await page.goto(`${previewBaseUrl}/`);
      await expect(page.locator("header a", { hasText: "pechka" })).toBeVisible();
      await expect(page.locator("h1")).toContainText(/Contents|コンテンツ一覧/);
      await expect(page.locator("button.filter-chip", { hasText: /All|すべて/ })).toBeVisible();
      await expect(page.locator("button.filter-chip", { hasText: "Video" })).toBeVisible();
      await expect(page.locator("button.filter-chip", { hasText: "Document" })).toBeVisible();
    });

    await test.step("Verify card navigation, channel page, and type filter when ready contents exist", async () => {
      const listRes = await request.get(`${previewBaseUrl}/api/v1/contents?limit=20`);
      expect(listRes.status()).toBe(200);
      const items = (await listRes.json()) as PublicContentItem[];
      const readyItems = items.filter((item) => item.status === "ready");

      if (readyItems.length === 0) {
        test.info().annotations.push({
          type: "note",
          description:
            "Public contents list returned 0 ready items (MongoDB may be empty or still syncing); existing card checks skipped and covered by Scenario 3.",
        });
        return;
      }

      const firstCard = page.locator("a.content-card").first();
      await expect(firstCard).toBeVisible();

      const itemWithChannel = readyItems.find((item) => Boolean(item.channel_id));
      if (itemWithChannel?.channel_id) {
        const channelLink = page
          .locator(
            `a.content-card[href="/contents/${itemWithChannel.short_id}"] .channel-card-link`,
          )
          .first();
        await expect(channelLink).toBeVisible();
        await channelLink.click();
        await expect(page).toHaveURL(new RegExp(`/channels/${itemWithChannel.channel_id}$`));
        await expect(page.locator("h1")).toBeVisible();
        await page.goto(`${previewBaseUrl}/`);
      }

      await page.locator("button.filter-chip", { hasText: "Video" }).click();
      await expect(page).toHaveURL(/\?type=video$/);
      await expect(page.locator("h1")).toContainText(/Contents|コンテンツ一覧/);

      await page.locator("button.filter-chip", { hasText: /All|すべて/ }).click();
      await expect(page).toHaveURL(`${previewBaseUrl}/`);

      const targetShortId = readyItems[0].short_id;
      await page.locator(`a.content-card[href="/contents/${targetShortId}"]`).first().click();
      await expect(page).toHaveURL(new RegExp(`/contents/${targetShortId}$`));
      await expect(page.locator("h1")).toBeVisible();
    });

    await test.step("Verify non-existent content and channel routes return 404", async () => {
      await runtimeMonitor.withAllowedConsoleError(/404|status of 404/i, async () => {
        const missingContentRes = await page.goto(`${previewBaseUrl}/contents/does-not-exist-e2e`);
        expect(missingContentRes?.status()).toBe(404);

        const missingChannelRes = await page.goto(`${previewBaseUrl}/channels/unknown-channel-e2e`);
        expect(missingChannelRes?.status()).toBe(404);
      });
    });
  });

  test("Scenario 5: settings modal language switch persistence and API boundary errors", async ({
    page,
    request,
    previewBaseUrl,
    previewData,
  }) => {
    await test.step("Switch language in SettingsModal and verify persistence across reload", async () => {
      await page.goto(`${previewBaseUrl}/`);
      await expect(page.locator("h1")).toBeVisible();

      await page.locator('button[title="設定"], button[title="Settings"]').click();
      await expect(page.locator("h2", { hasText: /設定|Settings/ })).toBeVisible();

      await page.locator("button.settings-lang-btn", { hasText: "日本語" }).click();
      await expect(page.locator("h1")).toHaveText("コンテンツ一覧");
      await expect(page.locator('header nav a[href="/admin"]')).toHaveText("管理画面");

      await page.locator("button.settings-close-action-btn").click();
      await page.reload();

      const storedJa = await page.evaluate(() => localStorage.getItem("pechka_lang"));
      expect(storedJa).toBe("ja");
      await expect(page.locator("h1")).toHaveText("コンテンツ一覧");

      await page.locator('button[title="設定"], button[title="Settings"]').click();
      await page.locator("button.settings-lang-btn", { hasText: "English" }).click();
      await expect(page.locator("h1")).toHaveText("Contents");
      await expect(page.locator('header nav a[href="/admin"]')).toHaveText("Admin");
      await page.locator("button.settings-close-action-btn").click();

      const storedEn = await page.evaluate(() => localStorage.getItem("pechka_lang"));
      expect(storedEn).toBe("en");
    });

    await test.step("Verify API 400/404 boundary responses", async () => {
      const verifyRejectedUpload = async (
        res: import("@playwright/test").APIResponse,
        expectedSubstring: string,
      ) => {
        const bodyText = await res.text();
        if (res.ok()) {
          try {
            const parsed = JSON.parse(bodyText) as { content?: { id?: string } };
            if (parsed.content?.id) {
              previewData.trackContentId(parsed.content.id);
            }
          } catch {
            // ignore JSON parse failure when asserting expected 400 below
          }
        }
        expect(res.status()).toBe(400);
        expect(bodyText).toContain(expectedSubstring);
      };

      const searchMissingQ = await request.get(`${previewBaseUrl}/api/v1/search`);
      expect(searchMissingQ.status()).toBe(400);
      expect(await searchMissingQ.text()).toContain("q parameter is required");

      const contentNotFound = await request.get(
        `${previewBaseUrl}/api/v1/contents/does-not-exist-e2e`,
      );
      expect(contentNotFound.status()).toBe(404);

      const uploadMissingChannel = await request.post(
        `${previewBaseUrl}/api/v1/admin/contents/upload`,
        {
          multipart: {
            title: previewData.makeTitle("missing channel"),
            file: {
              name: "missing-channel.md",
              mimeType: "text/markdown",
              buffer: Buffer.from("# missing channel test\n", "utf-8"),
            },
          },
        },
      );
      await verifyRejectedUpload(uploadMissingChannel, "channel_id is required");

      const uploadInvalidDoc = await request.post(
        `${previewBaseUrl}/api/v1/admin/contents/upload`,
        {
          headers: {
            "X-Channel-Id": "tech-feed",
          },
          multipart: {
            title: previewData.makeTitle("invalid document format"),
            content_type: "document",
            file: {
              name: "invalid.exe",
              mimeType: "application/octet-stream",
              buffer: Buffer.from("not-a-document", "utf-8"),
            },
          },
        },
      );
      await verifyRejectedUpload(uploadInvalidDoc, "unsupported document format");
    });
  });
});
