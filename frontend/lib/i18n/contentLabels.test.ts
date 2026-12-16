import { describe, expect, it } from "vitest";
import { getServerT } from "./catalogs";
import { getContentStatusLabel, getContentTypeLabel } from "./contentLabels";

describe("contentLabels", () => {
  it("translates known content types and falls back for unknown values", () => {
    const tEn = getServerT("en");
    const tJa = getServerT("ja");

    expect(getContentTypeLabel(tEn, "video")).toBe("Video");
    expect(getContentTypeLabel(tJa, "video")).toBe("動画");
    expect(getContentTypeLabel(tJa, "image_gallery")).toBe("ギャラリー");
    expect(getContentTypeLabel(tJa, "vr360")).toBe("VR360");
    expect(getContentTypeLabel(tJa, "document")).toBe("ドキュメント");
    expect(getContentTypeLabel(tJa, "constructor")).toBe("constructor");
  });

  it("translates known content statuses and falls back for unknown values", () => {
    const tEn = getServerT("en");
    const tJa = getServerT("ja");

    expect(getContentStatusLabel(tEn, "pending")).toBe("Pending");
    expect(getContentStatusLabel(tEn, "processing")).toBe("Processing");
    expect(getContentStatusLabel(tEn, "ready")).toBe("Ready");
    expect(getContentStatusLabel(tEn, "error")).toBe("Error");

    expect(getContentStatusLabel(tJa, "pending")).toBe("待機中");
    expect(getContentStatusLabel(tJa, "processing")).toBe("処理中");
    expect(getContentStatusLabel(tJa, "ready")).toBe("準備完了");
    expect(getContentStatusLabel(tJa, "error")).toBe("エラー");
    expect(getContentStatusLabel(tJa, "toString")).toBe("toString");
  });
});
