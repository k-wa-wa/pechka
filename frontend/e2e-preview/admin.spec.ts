import { type AdminContentsPage, expect, test } from "./fixtures";
import { hasAdminContentsResponseShape } from "./helpers";

test.describe("Preview Admin List & Write Journey", () => {
  test("Scenario 2: admin list API contract, seed state, sort, and pagination", async ({
    page,
    request,
    previewBaseUrl,
  }) => {
    let initialAdminPage: AdminContentsPage;

    await test.step("Verify GET /api/v1/admin/contents contract and non-empty seed data", async () => {
      const res = await request.get(`${previewBaseUrl}/api/v1/admin/contents?limit=20`);
      expect(res.status()).toBe(200);
      const data: unknown = await res.json();
      expect(hasAdminContentsResponseShape(data)).toBe(true);
      initialAdminPage = data as AdminContentsPage;
      expect(initialAdminPage.total).toBeGreaterThanOrEqual(1);
      expect(initialAdminPage.contents.length).toBeGreaterThanOrEqual(1);
    });

    await test.step("Open /admin and verify heading, item count, and table rows", async () => {
      await page.goto(`${previewBaseUrl}/admin`);
      await expect(page.locator("h1")).toContainText(/Admin Panel|管理画面/);
      await expect(page.getByText(/\d+\s*(items|件)/)).toBeVisible();
      await expect(page.locator("tbody tr.admin-table-row").first()).toBeVisible();
    });

    await test.step("Change sort order (title_asc -> updated_desc) and verify table updates", async () => {
      const sortSelect = page.getByLabel(/Sort by|並び替え/);
      await expect(sortSelect).toBeVisible();
      const titleCells = page.locator("tbody tr.admin-table-row td:first-child");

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

    await test.step("Verify Next/Previous pagination when has_next is true", async () => {
      const nextBtn = page.getByRole("button", { name: /^(Next|次へ)$/ });
      const prevBtn = page.getByRole("button", { name: /^(Previous|前へ)$/ });

      if (!initialAdminPage.has_next) {
        await expect(nextBtn).toBeDisabled();
        test.info().annotations.push({
          type: "note",
          description:
            "Admin contents fit on a single page (has_next=false); skipped multi-page transition.",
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

  test("Scenario 3: admin write journey (upload -> publish -> view -> search -> edit -> archive/unarchive -> delete)", async ({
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

    await test.step("Step 1: Upload test markdown document via /admin UploadModal", async () => {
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
      await dialog.locator("button.upload-submit-btn").click();
      const uploadRes = await uploadPromise;
      expect(uploadRes.status()).toBe(201);

      const uploadJson = (await uploadRes.json()) as {
        content: { id: string; short_id: string };
      };
      contentId = uploadJson.content.id;
      shortId = uploadJson.content.short_id;
      previewData.trackContentId(contentId);

      const createdRow = page.locator("tr.admin-table-row", { hasText: initialTitle });
      await expect(createdRow).toBeVisible();
      await expect(createdRow).toContainText("Ready");
      await expect(createdRow).toContainText("Document");

      await previewData.waitForAdminContent(contentId, (c) => c.title === initialTitle);
    });

    await test.step("Step 2: Verify public listing, channel page, and document detail viewer", async () => {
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
      await expect(page.locator('a[href="/channels/tech-feed"]')).toBeVisible();
      await expect(page.getByText(markdownMarker)).toBeVisible();

      const docRes = await request.get(
        `${previewBaseUrl}/resources/documents/${shortId}/document.md`,
      );
      expect(docRes.status()).toBe(200);
      expect(await docRes.text()).toContain(markdownMarker);
    });

    await test.step("Step 3: Search via SearchModal and navigate to detail page", async () => {
      await previewData.waitForSearchHit(previewData.searchKeyword, shortId);

      await page.locator("header button.header-btn").click();
      const searchDialog = page.getByRole("dialog");
      await expect(searchDialog).toBeVisible();

      await searchDialog.getByPlaceholder(/検索|Search/).fill(previewData.searchKeyword);
      const hitLink = searchDialog.locator(`a.search-result-item[href="/contents/${shortId}"]`);
      await expect(hitLink).toBeVisible();
      await expect(hitLink).toContainText(initialTitle);

      await hitLink.click();
      await expect(page).toHaveURL(new RegExp(`/contents/${shortId}$`));
      await expect(page.locator("h1")).toHaveText(initialTitle);
    });

    await test.step("Step 4: Edit title and channel in /admin and verify sync", async () => {
      await page.goto(`${previewBaseUrl}/admin`);
      const row = page.locator("tr.admin-table-row", { hasText: initialTitle });
      await expect(row).toBeVisible();
      await row.locator('button:has-text("編集"), button:has-text("Edit")').click();

      const editDialog = page.getByRole("dialog");
      await expect(editDialog).toBeVisible();
      await editDialog.getByLabel(/チャンネル|Channel/).selectOption("bluray");
      await editDialog.getByLabel(/タイトル|Title/).fill(updatedTitle);

      const putPromise = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/v1/admin/contents/${contentId}`) &&
          res.request().method() === "PUT",
      );
      await editDialog.locator("button.edit-save-btn").click();
      expect((await putPromise).status()).toBe(200);
      await expect(editDialog).toHaveCount(0);

      await previewData.waitForAdminContent(
        contentId,
        (c) => c.title === updatedTitle && c.channel_id === "bluray",
      );
      await page.reload();

      const updatedRow = page.locator("tr.admin-table-row", { hasText: updatedTitle });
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
      await expect(page.locator('a[href="/channels/bluray"]')).toBeVisible();
    });

    await test.step("Step 5: Archive and unarchive content and verify public visibility", async () => {
      await page.goto(`${previewBaseUrl}/admin`);
      const row = page.locator("tr.admin-table-row", { hasText: updatedTitle });
      await expect(row).toBeVisible();

      page.once("dialog", (dialog) => dialog.accept());
      const archivePromise = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/v1/admin/contents/${contentId}/archive`) &&
          res.request().method() === "POST",
      );
      await row.locator("button.admin-archive-btn").click();
      expect((await archivePromise).status()).toBe(200);

      await expect(row).toContainText(/Archived|アーカイブ済み/);
      await expect(row.locator("button.admin-archive-btn")).toHaveText(/Unarchive|アーカイブ解除/);

      await previewData.waitForPublicContentHidden(shortId);
      await previewData.waitForAdminContent(contentId, (c) => Boolean(c.archived_at));

      await page.reload();
      const archivedRow = page.locator("tr.admin-table-row", { hasText: updatedTitle });
      await expect(archivedRow).toContainText(/Archived|アーカイブ済み/);

      page.once("dialog", (dialog) => dialog.accept());
      const unarchivePromise = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/v1/admin/contents/${contentId}/unarchive`) &&
          res.request().method() === "POST",
      );
      await archivedRow.locator("button.admin-archive-btn").click();
      expect((await unarchivePromise).status()).toBe(200);

      await expect(archivedRow).not.toContainText(/Archived|アーカイブ済み/);
      await expect(archivedRow.locator("button.admin-archive-btn")).toHaveText(
        /^(Archive|アーカイブ)$/,
      );
      await previewData.waitForPublicContent(shortId, (c) => c.status === "ready");
    });

    await test.step("Step 6: Soft-delete test content and verify removal from admin and public APIs", async () => {
      const delRes = await request.delete(`${previewBaseUrl}/api/v1/admin/contents/${contentId}`);
      expect(delRes.status()).toBe(204);

      await previewData.waitForAdminContentRemoved(contentId);
      await previewData.waitForPublicContentHidden(shortId);

      await page.reload();
      await expect(page.locator("tr.admin-table-row", { hasText: updatedTitle })).toHaveCount(0);

      const publicCheck = await request.get(`${previewBaseUrl}/api/v1/contents/${shortId}`);
      expect(publicCheck.status()).toBe(404);
    });
  });
});
