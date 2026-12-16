"use client";

import { LoadingState } from "@nuage/ui";
import dynamic from "next/dynamic";
import { useT } from "@/lib/i18n/useT";
import type { MongoVariant } from "@/lib/types";

function LoadingFallback({
  textKey,
}: {
  textKey: "player.video.loadingText" | "player.vr.loadingText";
}) {
  const t = useT();
  return (
    <div className="pechka-player-frame pechka-player-loading">
      <LoadingState message={t(textKey)} />
    </div>
  );
}

const VideoPlayer = dynamic(() => import("./VideoPlayer"), {
  ssr: false,
  loading: () => <LoadingFallback textKey="player.video.loadingText" />,
});

const VrViewer = dynamic(() => import("./VrViewer"), {
  ssr: false,
  loading: () => <LoadingFallback textKey="player.vr.loadingText" />,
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
