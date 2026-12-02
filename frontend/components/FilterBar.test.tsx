import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import FilterBar from "./FilterBar";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    replace: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
  }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

const mockTypes = [
  { value: "" as const, label: "All" },
  { value: "video" as const, label: "Video" },
];

describe("FilterBar", () => {
  beforeEach(() => {
    pushMock.mockClear();
  });

  it("renders filter tabs and navigates to filtered URL on selection", () => {
    render(
      <LanguageProvider>
        <FilterBar types={mockTypes} currentType="" />
      </LanguageProvider>,
    );

    const allTab = screen.getByRole("tab", { name: "All" });
    const videoTab = screen.getByRole("tab", { name: "Video" });
    expect(allTab.getAttribute("aria-selected")).toBe("true");
    expect(videoTab.getAttribute("aria-selected")).toBe("false");

    fireEvent.click(videoTab);
    expect(pushMock).toHaveBeenCalledWith("/?type=video");
  });

  it("preserves basePath and currentChannel when switching filters", () => {
    render(
      <LanguageProvider>
        <FilterBar
          types={mockTypes}
          currentType="video"
          currentChannel="bluray"
          basePath="/channels/bluray"
        />
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByRole("tab", { name: "All" }));
    expect(pushMock).toHaveBeenCalledWith("/channels/bluray?channel=bluray");

    fireEvent.click(screen.getByRole("tab", { name: "Video" }));
    expect(pushMock).toHaveBeenCalledWith("/channels/bluray?channel=bluray&type=video");
  });
});
