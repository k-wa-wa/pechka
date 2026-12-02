"use client";

import dynamic from "next/dynamic";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { LoadingState } from "@/lib/nuage-ui";
import type { MongoVariant } from "@/lib/types";

function LoadingFallback({ textKey }: { textKey: string }) {
  const { t } = useLanguage();
  return (
    <div
      style={{
        width: "100%",
        aspectRatio: "16/9",
        backgroundColor: "var(--bg)",
        borderRadius: "var(--radius-md)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <LoadingState message={t(textKey)} />
    </div>
  );
}

const VideoPlayer = dynamic(() => import("./VideoPlayer"), {
  ssr: false,
  loading: () => <LoadingFallback textKey="player.loading" />,
});

const VrViewer = dynamic(() => import("./VrViewer"), {
  ssr: false,
  loading: () => <LoadingFallback textKey="player.loadingVr" />,
});

interface Props {
  variants: MongoVariant[];
  isVr: boolean;
  shortId: string;
  hasSubtitles: boolean;
}

export default function ContentPlayer({ variants, isVr, shortId, hasSubtitles }: Props) {
  if (isVr) {
    return <VrViewer variants={variants} />;
  }
  return <VideoPlayer variants={variants} shortId={shortId} hasSubtitles={hasSubtitles} />;
}
