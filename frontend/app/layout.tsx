import type { Metadata, Viewport } from "next";
import "./globals.css";
import Header from "@/components/Header";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import { ToastProvider } from "@/lib/nuage-ui";

export const metadata: Metadata = {
  title: "pechka",
  description: "Media streaming platform",
  appleWebApp: {
    title: "pechka",
    capable: true,
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: "#191816",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <LanguageProvider>
          <ToastProvider>
            <Header />
            <main style={{ minHeight: "calc(100vh - var(--top-header-height))" }}>{children}</main>
          </ToastProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
