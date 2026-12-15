import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import VideoPlayer from "./VideoPlayer";

describe("VideoPlayer", () => {
  afterEach(() => {
    localStorage.clear();
  });

  it("renders video element", () => {
    const { container } = render(
      <LanguageProvider>
        <VideoPlayer variants={[]} shortId="s1" hasSubtitles={false} />
      </LanguageProvider>,
    );

    expect(container.querySelector("video")).toBeDefined();
  });

  it("renders translated quality and subtitle track labels", () => {
    localStorage.setItem("pechka_lang", "ja");
    const { container } = render(
      <LanguageProvider>
        <VideoPlayer
          variants={[
            {
              variant_type: "master",
              hls_key: "hls/master.m3u8",
              bandwidth: null,
              resolution: null,
              codecs: null,
            },
            {
              variant_type: "audio",
              hls_key: "hls/audio.m3u8",
              bandwidth: null,
              resolution: null,
              codecs: null,
            },
            {
              variant_type: "1080p",
              hls_key: "hls/1080p.m3u8",
              bandwidth: null,
              resolution: "1920x1080",
              codecs: null,
            },
          ]}
          shortId="s1"
          hasSubtitles={true}
        />
      </LanguageProvider>,
    );

    expect(screen.getByRole("tab", { name: "自動" })).toBeDefined();
    expect(screen.getByRole("tab", { name: "音声のみ" })).toBeDefined();
    expect(screen.getByRole("tab", { name: "1080p" })).toBeDefined();
    const track = container.querySelector("track");
    expect(track?.getAttribute("label")).toBe("日本語");
  });
});
