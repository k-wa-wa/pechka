import { type AdminContentsPage, expect, test } from "./fixtures";
import { hasAdminContentsResponseShape } from "./helpers";

test.describe("Preview 管理画面一覧・書き込みジャーニー", () => {
  test("シナリオ 2: 管理一覧 API 契約・seed 状態・ソート・ページネーション", async ({
    page,
    request,
    previewBaseUrl,
  }) => {
    let initialAdminPage: AdminContentsPage;

    await test.step("GET /api/v1/admin/contents の契約と非空 seed データを確認する", async () => {
      const res = await request.get(`${previewBaseUrl}/api/v1/admin/contents?limit=20`);
      expect(res.status()).toBe(200);
      const data: unknown = await res.json();
      expect(hasAdminContentsResponseShape(data)).toBe(true);
      initialAdminPage = data as AdminContentsPage;
      expect(initialAdminPage.total).toBeGreaterThanOrEqual(1);
      expect(initialAdminPage.contents.length).toBeGreaterThanOrEqual(1);
    });

    await test.step("/admin を開き見出し・件数・テーブル行を確認する", async () => {
      await page.goto(`${previewBaseUrl}/admin`);
      await expect(page.locator("h1")).toContainText(/Admin Panel|管理画面/);
      await expect(page.getByText(/\d+\s*(items|件)/)).toBeVisible();
      await expect(page.locator("tbody tr").first()).toBeVisible();
    });

    await test.step("並び順を切り替え（title_asc → updated_desc）テーブル更新を確認する", async () => {
      const sortSelect = page.getByLabel(/Sort by|並び替え/);
      await expect(sortSelect).toBeVisible();
      const titleCells = page.locator("tbody tr td:first-child");

      const sortAscPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/v1/admin/contents") &&
          res.url().includes("sort=title_asc") &&
          res.request().method() === "GET",
      );
      await sortSelect.selectOption("title_asc");
      const sortAscRes = await sortAscPromise;
      expect(sortAscRes.status()).toBe(200);
      const sortAscBody = (await sortAscRes.json()) as AdminContentsPage;
      expect(hasAdminContentsResponseShape(sortAscBody)).toBe(true);
      expect(sortAscBody.contents.length).toBeGreaterThanOrEqual(1);
      await expect
        .poll(() => titleCells.allTextContents())
        .toEqual(sortAscBody.contents.map((c) => c.title));

      const sortDescPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/v1/admin/contents") &&
          res.url().includes("sort=updated_desc") &&
          res.request().method() === "GET",
      );
      await sortSelect.selectOption("updated_desc");
      const sortDescRes = await sortDescPromise;
      expect(sortDescRes.status()).toBe(200);
      const sortDescBody = (await sortDescRes.json()) as AdminContentsPage;
      expect(hasAdminContentsResponseShape(sortDescBody)).toBe(true);
      await expect
        .poll(() => titleCells.allTextContents())
        .toEqual(sortDescBody.contents.map((c) => c.title));
    });

    await test.step("has_next が true の場合に次へ・前へページネーションを確認する", async () => {
      const nextBtn = page.getByRole("button", { name: /^(Next|次へ)$/ });
      const prevBtn = page.getByRole("button", { name: /^(Previous|前へ)$/ });

      if (!initialAdminPage.has_next) {
        await expect(nextBtn).toBeDisabled();
        test.info().annotations.push({
          type: "note",
          description:
            "管理一覧が 1 ページに収まっているため（has_next=false）、複数ページ遷移をスキップする。",
        });
        return;
      }

      const nextPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/v1/admin/contents") &&
          res.url().includes("after=") &&
          res.request().method() === "GET",
      );
      await nextBtn.click();
      expect((await nextPromise).status()).toBe(200);
      await expect(page.getByText(/(Page|ページ)\s*2\s*\//)).toBeVisible();

      const prevPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/v1/admin/contents") &&
          res.url().includes("before=") &&
          res.request().method() === "GET",
      );
      await prevBtn.click();
      expect((await prevPromise).status()).toBe(200);
      await expect(page.getByText(/(Page|ページ)\s*1\s*\//)).toBeVisible();
    });
  });

  test("シナリオ 3: 管理画面書き込み一連ジャーニー（アップロード→公開→閲覧→検索→編集→アーカイブ/解除→削除）", async ({
    page,
    request,
    previewBaseUrl,
    previewData,
  }) => {
    test.setTimeout(120_000);

    const initialTitle = previewData.makeTitle("Doc Journey");
    const updatedTitle = previewData.makeTitle("Doc Edited");
    const description = `Preview E2E journey description ${previewData.searchKeyword}`;
    const tag = previewData.searchKeyword;
    const markdownMarker = `Preview E2E Markdown Marker ${previewData.runId}`;
    const markdownBody = [
      `# ${initialTitle}`,
      "",
      markdownMarker,
      "",
      `- search_token: \`${previewData.searchKeyword}\``,
      "",
    ].join("\n");

    let contentId = "";
    let shortId = "";

    await test.step("Step 1: /admin のアップロードモーダルからテスト用 Markdown をアップロードする", async () => {
      await page.goto(`${previewBaseUrl}/admin`);
      await expect(page.locator("h1")).toContainText(/Admin Panel|管理画面/);

      await page
        .locator('button:has-text("動画をアップロード"), button:has-text("Upload Video")')
        .click();

      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();

      await dialog.getByLabel(/チャンネル|Channel/).selectOption("tech-feed");
      await dialog.locator('input[type="file"]').setInputFiles({
        name: `e2e-${previewData.runId}.md`,
        mimeType: "text/markdown",
        buffer: Buffer.from(markdownBody, "utf-8"),
      });
      await dialog.getByLabel(/タイトル|Title/).fill(initialTitle);
      await dialog.getByLabel(/説明|Description/).fill(description);
      await dialog.getByLabel(/タグ|Tags/).fill(`${tag}, e2e-preview`);

      const uploadPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/v1/admin/contents/upload") && res.request().method() === "POST",
      );
      await dialog.getByRole("button", { name: /^(アップロード|Upload)$/ }).click();
      const uploadRes = await uploadPromise;
      expect(uploadRes.status()).toBe(201);

      const uploadJson = (await uploadRes.json()) as {
        content: { id: string; short_id: string };
      };
      contentId = uploadJson.content.id;
      shortId = uploadJson.content.short_id;
      previewData.trackContentId(contentId);

      const createdRow = page.locator("tbody tr", { hasText: initialTitle });
      await expect(createdRow).toBeVisible();
      await expect(createdRow).toContainText("Ready");
      await expect(createdRow).toContainText("Document");

      await previewData.waitForAdminContent(contentId, (c) => c.title === initialTitle);
    });

    await test.step("Step 2: 公開一覧・チャンネルページ・ドキュメント詳細ビューアを確認する", async () => {
      await previewData.waitForPublicContent(
        shortId,
        (c) => c.title === initialTitle && c.status === "ready",
      );

      await page.goto(`${previewBaseUrl}/`);
      await expect(
        page.locator(`a.content-card[href="/contents/${shortId}"]`).first(),
      ).toBeVisible();

      await page.goto(`${previewBaseUrl}/channels/tech-feed`);
      const channelCard = page.locator(`a.content-card[href="/contents/${shortId}"]`).first();
      await expect(channelCard).toBeVisible();
      await channelCard.click();

      await expect(page).toHaveURL(new RegExp(`/contents/${shortId}$`));
      await expect(page.locator("h1")).toHaveText(initialTitle);
      await expect(page.getByText(description)).toBeVisible();
      await expect(page.getByText(`#${tag}`)).toBeVisible();
      await expect(
        page.locator('main a.pechka-channel-badge[href="/channels/tech-feed"]'),
      ).toBeVisible();
      await expect(page.getByText(markdownMarker)).toBeVisible();

      const docRes = await request.get(
        `${previewBaseUrl}/resources/documents/${shortId}/document.md`,
      );
      expect(docRes.status()).toBe(200);
      expect(await docRes.text()).toContain(markdownMarker);
    });

    await test.step("Step 3: SearchModal で検索し詳細ページへ遷移する", async () => {
      await previewData.waitForSearchHit(previewData.searchKeyword, shortId);

      await page
        .locator(".nui-split-sidebar")
        .getByRole("button", { name: /Search|検索/ })
        .click();
      const searchDialog = page.getByRole("dialog");
      await expect(searchDialog).toBeVisible();

      await searchDialog.getByPlaceholder(/検索|Search/).fill(previewData.searchKeyword);
      const hitLink = searchDialog.locator(`a[href="/contents/${shortId}"]`);
      await expect(hitLink).toBeVisible();
      await expect(hitLink).toContainText(initialTitle);

      await hitLink.click();
      await expect(page).toHaveURL(new RegExp(`/contents/${shortId}$`));
      await expect(page.locator("h1")).toHaveText(initialTitle);
    });

    await test.step("Step 4: /admin でタイトル・チャンネルを編集し同期を確認する", async () => {
      await page.goto(`${previewBaseUrl}/admin`);
      const row = page.locator("tbody tr", { hasText: initialTitle });
      await expect(row).toBeVisible();
      await row.getByRole("button", { name: /^(編集|Edit)$/ }).click();

      const editDialog = page.getByRole("dialog");
      await expect(editDialog).toBeVisible();
      await editDialog.getByLabel(/チャンネル|Channel/).selectOption("bluray");
      await editDialog.getByLabel(/タイトル|Title/).fill(updatedTitle);

      const putPromise = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/v1/admin/contents/${contentId}`) &&
          res.request().method() === "PUT",
      );
      await editDialog.getByRole("button", { name: /^(保存|Save)$/ }).click();
      expect((await putPromise).status()).toBe(200);
      await expect(editDialog).toHaveCount(0);

      await previewData.waitForAdminContent(
        contentId,
        (c) => c.title === updatedTitle && c.channel_id === "bluray",
      );
      await page.reload();

      const updatedRow = page.locator("tbody tr", { hasText: updatedTitle });
      await expect(updatedRow).toBeVisible();
      await expect(updatedRow).toContainText("bluray");

      await previewData.waitForPublicContent(
        shortId,
        (c) => c.title === updatedTitle && c.channel_id === "bluray",
      );

      await page.goto(`${previewBaseUrl}/channels/bluray`);
      await expect(
        page.locator(`a.content-card[href="/contents/${shortId}"]`).first(),
      ).toContainText(updatedTitle);

      await page.goto(`${previewBaseUrl}/contents/${shortId}`);
      await expect(page.locator("h1")).toHaveText(updatedTitle);
      await expect(
        page.locator('main a.pechka-channel-badge[href="/channels/bluray"]'),
      ).toBeVisible();
    });

    await test.step("Step 5: コンテンツをアーカイブおよびアーカイブ解除し公開状態の変化を確認する", async () => {
      await page.goto(`${previewBaseUrl}/admin`);
      const row = page.locator("tbody tr", { hasText: updatedTitle });
      await expect(row).toBeVisible();

      await row.getByRole("button", { name: /^(Archive|アーカイブ)$/ }).click();
      const archiveDialog = page.getByRole("dialog", { name: /^(Archive|アーカイブ)$/ });
      await expect(archiveDialog).toBeVisible();
      const archivePromise = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/v1/admin/contents/${contentId}/archive`) &&
          res.request().method() === "POST",
      );
      await archiveDialog.getByRole("button", { name: /^(Archive|アーカイブ)$/ }).click();
      expect((await archivePromise).status()).toBe(200);
      await expect(archiveDialog).toHaveCount(0);

      await expect(row).toContainText(/Archived|アーカイブ済み/);
      await expect(row.getByRole("button", { name: /^(Unarchive|アーカイブ解除)$/ })).toBeVisible();

      await previewData.waitForPublicContentHidden(shortId);
      await previewData.waitForAdminContent(contentId, (c) => Boolean(c.archived_at));

      await page.reload();
      const archivedRow = page.locator("tbody tr", { hasText: updatedTitle });
      await expect(archivedRow).toContainText(/Archived|アーカイブ済み/);

      await archivedRow.getByRole("button", { name: /^(Unarchive|アーカイブ解除)$/ }).click();
      const unarchiveDialog = page.getByRole("dialog", { name: /^(Unarchive|アーカイブ解除)$/ });
      await expect(unarchiveDialog).toBeVisible();
      const unarchivePromise = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/v1/admin/contents/${contentId}/unarchive`) &&
          res.request().method() === "POST",
      );
      await unarchiveDialog.getByRole("button", { name: /^(Unarchive|アーカイブ解除)$/ }).click();
      expect((await unarchivePromise).status()).toBe(200);
      await expect(unarchiveDialog).toHaveCount(0);

      await expect(archivedRow).not.toContainText(/Archived|アーカイブ済み/);
      await expect(
        archivedRow.getByRole("button", { name: /^(Archive|アーカイブ)$/ }),
      ).toBeVisible();
      await previewData.waitForPublicContent(shortId, (c) => c.status === "ready");
    });

    await test.step("Step 6: テスト用コンテンツを論理削除し管理・公開 API からの消去を確認する", async () => {
      const delRes = await request.delete(`${previewBaseUrl}/api/v1/admin/contents/${contentId}`);
      expect(delRes.status()).toBe(204);

      await previewData.waitForAdminContentRemoved(contentId);
      await previewData.waitForPublicContentHidden(shortId);

      await page.reload();
      await expect(page.locator("tbody tr", { hasText: updatedTitle })).toHaveCount(0);

      const publicCheck = await request.get(`${previewBaseUrl}/api/v1/contents/${shortId}`);
      expect(publicCheck.status()).toBe(404);
    });
  });
});
