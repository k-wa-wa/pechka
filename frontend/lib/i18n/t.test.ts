import { createIntl, createIntlCache } from "react-intl";
import { describe, expect, it } from "vitest";
import { getMessages } from "./catalogs";
import { createT } from "./t";

describe("createT", () => {
  it("formats static and interpolated messages without grouping >= 1000 numbers", () => {
    const tEn = createT(
      createIntl(
        { locale: "en", defaultLocale: "en", messages: getMessages("en") },
        createIntlCache(),
      ),
    );
    const tJa = createT(
      createIntl(
        { locale: "ja", defaultLocale: "en", messages: getMessages("ja") },
        createIntlCache(),
      ),
    );

    expect(tEn("nav.channels.title")).toBe("Channel");
    expect(tEn("common.itemsCount", { count: 1000 })).toBe("1000 items");
    expect(tEn("subtitleEditor.flaggedCountText", { count: 1200 })).toBe("Flagged: 1200");
    expect(tEn("contentDetail.durationText", { minutes: 1000, seconds: 5 })).toBe("1000m 5s");
    expect(tEn("uploadModal.progressText", { progress: 100 })).toBe("Uploading... 100%");

    expect(tJa("common.itemsCount", { count: 1000 })).toBe("1000 件");
    expect(tJa("subtitleEditor.flaggedCountText", { count: 1200 })).toBe("要確認 1200件");
    expect(tJa("contentDetail.durationText", { minutes: 1000, seconds: 5 })).toBe("1000分5秒");
  });
});
