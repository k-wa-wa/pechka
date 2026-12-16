import { describe, expect, it } from "vitest";
import { DEFAULT_LANGUAGE, getMessages, getServerT } from "./catalogs";

describe("catalogs", () => {
  it("defaults to English", () => {
    expect(DEFAULT_LANGUAGE).toBe("en");
  });

  it("returns matching key sets for ja and en catalogs", () => {
    const ja = getMessages("ja");
    const en = getMessages("en");

    expect(Object.keys(ja).sort()).toEqual(Object.keys(en).sort());
    expect(en["nav.channels.title"]).toBe("Channel");
    expect(ja["nav.channels.title"]).toBe("チャンネル");
  });

  it("provides getServerT for Server Components and Metadata", () => {
    const tEn = getServerT();
    const tJa = getServerT("ja");

    expect(tEn("metadata.adminTitle")).toBe("Admin — pechka");
    expect(tJa("metadata.adminTitle")).toBe("管理画面 — pechka");
    expect(tEn("metadata.channelTitle", { name: "Blu-ray" })).toBe("Blu-ray — pechka");
  });
});
