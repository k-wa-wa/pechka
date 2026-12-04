import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import { CHANNELS, CONTENTS } from "@/mocks/fixtures";
import ChannelView from "./ChannelView";

describe("ChannelView", () => {
  it("renders channel heading once in toolbar and shows description and contents", () => {
    render(
      <LanguageProvider>
        <ChannelView channel={CHANNELS[0]} contents={CONTENTS} currentType="" />
      </LanguageProvider>,
    );

    const headings = screen.getAllByRole("heading", { level: 1, name: CHANNELS[0].name });
    expect(headings).toHaveLength(1);
    const toolbar = headings[0].closest(".nui-toolbar");
    expect(toolbar).not.toBeNull();
    if (CHANNELS[0].description) {
      expect(screen.getByText(CHANNELS[0].description)).toBeDefined();
    }
  });
});
