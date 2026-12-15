import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import VrViewer from "./VrViewer";

describe("VrViewer", () => {
  it("renders vr viewer empty state when no variants exist", () => {
    const { container } = render(
      <LanguageProvider>
        <VrViewer variants={[]} />
      </LanguageProvider>,
    );

    expect(container).toBeDefined();
    expect(screen.getByText("VR content not found")).toBeDefined();
  });
});
