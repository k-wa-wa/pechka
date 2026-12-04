import { expect, type PublicContentItem, test } from "./fixtures";

test.describe("Preview 公開ページ・設定・API 境界異常系", () => {
  test("シナリオ 1: 公開トップ・チャンネル遷移・フィルタ・詳細・404 ルート", async ({
    page,
    request,
    previewBaseUrl,
    runtimeMonitor,
  }) => {
    await test.step("/ を開きヘッダー・見出し・フィルタバーを確認する", async () => {
      await page.goto(`${previewBaseUrl}/`);
      await expect(page.locator("a.pechka-brand-link", { hasText: "pechka" })).toBeVisible();
      await expect(page.locator("h1")).toContainText(/Contents|コンテンツ一覧/);
      await expect(page.getByRole("tab", { name: /^(All|すべて)$/ })).toBeVisible();
      await expect(page.getByRole("tab", { name: "Video" })).toBeVisible();
      await expect(page.getByRole("tab", { name: "Document" })).toBeVisible();
    });

    await test.step("公開済みコンテンツが存在する場合にカード遷移・チャンネルページ・種別フィルタを確認する", async () => {
      const listRes = await request.get(`${previewBaseUrl}/api/v1/contents?limit=20`);
      expect(listRes.status()).toBe(200);
      const items = (await listRes.json()) as PublicContentItem[];
      const readyItems = items.filter((item) => item.status === "ready");

      if (readyItems.length === 0) {
        test.info().annotations.push({
          type: "note",
          description:
            "公開一覧に ready コンテンツが 0 件のため（MongoDB が空または同期中）、既存カード検証をスキップしシナリオ 3 で補完する。",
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

      await page.getByRole("tab", { name: "Video" }).click();
      await expect(page).toHaveURL(/\?type=video$/);
      await expect(page.locator("h1")).toContainText(/Contents|コンテンツ一覧/);

      await page.getByRole("tab", { name: /^(All|すべて)$/ }).click();
      await expect(page).toHaveURL(`${previewBaseUrl}/`);

      const targetShortId = readyItems[0].short_id;
      await page.locator(`a.content-card[href="/contents/${targetShortId}"]`).first().click();
      await expect(page).toHaveURL(new RegExp(`/contents/${targetShortId}$`));
      await expect(page.locator("h1")).toBeVisible();
    });

    await test.step("存在しないコンテンツおよびチャンネルのルートが 404 を返すことを確認する", async () => {
      await runtimeMonitor.withAllowedConsoleError(/404|status of 404/i, async () => {
        const missingContentRes = await page.goto(`${previewBaseUrl}/contents/does-not-exist-e2e`);
        expect(missingContentRes?.status()).toBe(404);

        const missingChannelRes = await page.goto(`${previewBaseUrl}/channels/unknown-channel-e2e`);
        expect(missingChannelRes?.status()).toBe(404);
      });
    });
  });

  test("シナリオ 5: 設定モーダルの言語切替永続化と API 境界異常系", async ({
    page,
    request,
    previewBaseUrl,
    previewData,
  }) => {
    await test.step("SettingsModal で言語を切り替えリロード後の永続化を確認する", async () => {
      await page.goto(`${previewBaseUrl}/`);
      await expect(page.locator("h1")).toBeVisible();

      await page
        .locator(
          '.nui-split-sidebar button[title="設定"], .nui-split-sidebar button[title="Settings"]',
        )
        .click();
      const settingsDialog = page.getByRole("dialog", { name: /^(Settings|設定)$/ });
      await expect(settingsDialog).toBeVisible();

      await settingsDialog.getByRole("button", { name: /日本語/ }).click();
      await expect(page.locator("h1")).toHaveText("コンテンツ一覧");
      await expect(page.locator('.nui-split-sidebar a[href="/admin"]')).toHaveText("管理画面");

      await settingsDialog
        .locator(".nui-modal-footer")
        .getByRole("button", { name: /^(Close|閉じる)$/ })
        .click();
      await page.reload();

      const storedJa = await page.evaluate(() => localStorage.getItem("pechka_lang"));
      expect(storedJa).toBe("ja");
      await expect(page.locator("h1")).toHaveText("コンテンツ一覧");

      await page
        .locator(
          '.nui-split-sidebar button[title="設定"], .nui-split-sidebar button[title="Settings"]',
        )
        .click();
      const settingsDialogJa = page.getByRole("dialog", { name: /^(Settings|設定)$/ });
      await settingsDialogJa.getByRole("button", { name: /English/ }).click();
      await expect(page.locator("h1")).toHaveText("Contents");
      await expect(page.locator('.nui-split-sidebar a[href="/admin"]')).toHaveText("Admin");
      await settingsDialogJa
        .locator(".nui-modal-footer")
        .getByRole("button", { name: /^(Close|閉じる)$/ })
        .click();

      const storedEn = await page.evaluate(() => localStorage.getItem("pechka_lang"));
      expect(storedEn).toBe("en");
    });

    await test.step("API の 400/404 境界レスポンスを確認する", async () => {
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
