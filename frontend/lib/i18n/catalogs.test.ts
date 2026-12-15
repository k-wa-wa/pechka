import { describe, expect, it } from "vitest";
import { DEFAULT_LANGUAGE, getMessages } from "./catalogs";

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
});
