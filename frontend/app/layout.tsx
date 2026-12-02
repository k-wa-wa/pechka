import type { Metadata, Viewport } from "next";
import "./globals.css";
import CockpitShell from "@/components/CockpitShell";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import { AppShell, ToastProvider } from "@/ui";

export const metadata: Metadata = {
  title: "pechka",
  description: "Media streaming platform",
  appleWebApp: {
    title: "pechka",
    capable: true,
    statusBarStyle: "black",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#191816",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <LanguageProvider>
          <AppShell>
            <ToastProvider>
              <CockpitShell>{children}</CockpitShell>
            </ToastProvider>
          </AppShell>
        </LanguageProvider>
      </body>
    </html>
  );
}
