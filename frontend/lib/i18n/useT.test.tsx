import { render, screen } from "@testing-library/react";
import { IntlProvider } from "react-intl";
import { describe, expect, it } from "vitest";
import { getMessages } from "./catalogs";
import { useT } from "./useT";

function Probe() {
  const t = useT();
  return (
    <div>
      <span data-testid="channel-title">{t("nav.channels.title")}</span>
      <span data-testid="search-empty">{t("search.results.empty", { query: "vr" })}</span>
    </div>
  );
}

describe("useT", () => {
  it("reads translated messages from the enclosing IntlProvider", () => {
    const { rerender } = render(
      <IntlProvider locale="en" defaultLocale="en" messages={getMessages("en")}>
        <Probe />
      </IntlProvider>,
    );

    expect(screen.getByTestId("channel-title").textContent).toBe("Channel");
    expect(screen.getByTestId("search-empty").textContent).toBe('No contents matching "vr"');

    rerender(
      <IntlProvider locale="ja" defaultLocale="en" messages={getMessages("ja")}>
        <Probe />
      </IntlProvider>,
    );

    expect(screen.getByTestId("channel-title").textContent).toBe("チャンネル");
    expect(screen.getByTestId("search-empty").textContent).toBe(
      "「vr」に一致するコンテンツが見つかりません",
    );
  });
});
