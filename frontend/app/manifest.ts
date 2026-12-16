import type { MetadataRoute } from "next";
import { getServerT } from "@/lib/i18n/catalogs";

export default function manifest(): MetadataRoute.Manifest {
  const t = getServerT();
  return {
    name: "pechka",
    short_name: "pechka",
    description: t("metadata.description"),
    start_url: "/",
    display: "standalone",
    background_color: "#191816",
    theme_color: "#191816",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
