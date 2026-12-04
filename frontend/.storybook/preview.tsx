import { NuageProvider, NuageUIProvider, ScrollChromeProvider, ToastProvider } from "@nuage/ui";
import type { Preview } from "@storybook/nextjs-vite";
import { mswLoader } from "msw-storybook-addon/csf3";
import type { ReactNode } from "react";
import { LanguageProvider, useLanguage } from "../lib/i18n/LanguageContext";
import { handlers } from "../mocks/handlers";
import "../app/globals.css";

function StorybookNuageDecorator({ children }: { children: ReactNode }) {
  const { uiLabels } = useLanguage();
  return (
    <NuageProvider pathname="/">
      <NuageUIProvider labels={uiLabels}>
        <ScrollChromeProvider pathname="/">
          <ToastProvider>
            <div
              style={{
                height: "100dvh",
                display: "flex",
                flexDirection: "column",
                overflow: "auto",
              }}
            >
              {children}
            </div>
          </ToastProvider>
        </ScrollChromeProvider>
      </NuageUIProvider>
    </NuageProvider>
  );
}

const preview: Preview = {
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    msw: { handlers },
    backgrounds: {
      default: "pechka-dark",
      values: [{ name: "pechka-dark", value: "#191816" }],
    },
  },
  loaders: [mswLoader()],
  decorators: [
    (Story) => (
      <LanguageProvider>
        <StorybookNuageDecorator>
          <Story />
        </StorybookNuageDecorator>
      </LanguageProvider>
    ),
  ],
};

export default preview;
