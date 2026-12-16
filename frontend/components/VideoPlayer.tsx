"use client";

import { Alert, EmptyState, Segmented, type SegmentOption, Stack } from "@nuage/ui";
import { useEffect, useRef, useState } from "react";
import type { MessageId } from "@/lib/i18n/t";
import { useT } from "@/lib/i18n/useT";
import type { MongoVariant } from "@/lib/types";

interface Props {
  variants: MongoVariant[];
  shortId: string;
  hasSubtitles: boolean;
}

const QUALITY_LABEL_KEYS = {
  master: "player.video.qualityAutoLabel",
  audio: "player.video.qualityAudioLabel",
  original: "player.video.qualityOriginalLabel",
} as const satisfies Record<string, MessageId>;

export default function VideoPlayer({ variants, shortId, hasSubtitles }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<HTMLTrackElement>(null);
  const hlsRef = useRef<import("hls.js").default | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<string>("master");
  const [error, setError] = useState<string | null>(null);
  const [trackReloadKey, setTrackReloadKey] = useState(0);
  const t = useT();

  const lastPlaybackState = useRef({ currentTime: 0, paused: false });

  const handleVariantChange = (variantType: string) => {
    if (videoRef.current) {
      lastPlaybackState.current = {
        currentTime: videoRef.current.currentTime,
        paused: videoRef.current.paused,
      };
    }
    setSelectedVariant(variantType);
  };

  // Find available quality variants (exclude master for manual selection) and sort by quality (best to worst)
  const QUALITY_ORDER = ["1080p", "720p", "480p", "audio", "original"];
  const qualityVariants = variants
    .filter((v) => QUALITY_ORDER.includes(v.variant_type))
    .sort((a, b) => QUALITY_ORDER.indexOf(a.variant_type) - QUALITY_ORDER.indexOf(b.variant_type));
  const masterVariant = variants.find((v) => v.variant_type === "master");

  // Get currently selected variant object
  const currentVariant =
    selectedVariant === "master"
      ? masterVariant
      : variants.find((v) => v.variant_type === selectedVariant);

  useEffect(() => {
    if (!videoRef.current || !currentVariant) return;

    const video = videoRef.current;
    const src = `/${currentVariant.hls_key}`;

    // Retrieve and reset the captured playback state
    const { currentTime: prevTime, paused: prevPaused } = lastPlaybackState.current;
    lastPlaybackState.current = { currentTime: 0, paused: true };

    let destroyed = false;
    let onLoadedMetadata: (() => void) | null = null;

    // hls.js の attachMedia() が video 要素にMediaSourceをアタッチする際、
    // 既に存在する <track> のcue読み込み状態を壊す(readyState はLOADEDになるがcuesが0件になる)
    // ことがある。MANIFEST_PARSED時点ではまだ早すぎて直らなかったため、実際に再生が始まった
    // (playing イベント)タイミングで key を変更し、Reactに<track>要素を作り直させる。
    function reloadTrack() {
      setTrackReloadKey((k) => k + 1);
    }
    video.addEventListener("playing", reloadTrack, { once: true });

    async function init() {
      const Hls = (await import("hls.js")).default;

      if (destroyed) return;

      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }

      if (Hls.isSupported()) {
        const hls = new Hls({
          enableWorker: true,
          startPosition: prevTime,
        });
        hlsRef.current = hls;
        hls.loadSource(src);
        hls.attachMedia(video);
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) {
            setError(`HLS error: ${data.type}`);
          }
        });
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          if (!prevPaused) {
            video.play().catch(() => {
              // autoplay blocked — ignore
            });
          }
        });
      } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
        // Safari native HLS
        video.src = src;
        onLoadedMetadata = () => {
          if (prevTime > 0) {
            video.currentTime = prevTime;
          }
          if (!prevPaused) {
            video.play().catch(() => {});
          }
        };
        video.addEventListener("loadedmetadata", onLoadedMetadata);
      } else {
        setError("HLS is not supported in this browser.");
      }
    }

    init().catch((e: unknown) => {
      if (!destroyed) setError(String(e));
    });

    return () => {
      destroyed = true;
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      if (onLoadedMetadata) {
        video.removeEventListener("loadedmetadata", onLoadedMetadata);
      }
      video.removeEventListener("playing", reloadTrack);
    };
  }, [currentVariant]);

  if (!masterVariant && variants.length === 0) {
    return <EmptyState>{t("player.video.empty")}</EmptyState>;
  }

  const qualityOptions: SegmentOption<string>[] = [
    ...(masterVariant ? [{ value: "master", label: t("player.video.qualityAutoLabel") }] : []),
    ...qualityVariants.map((v) => ({
      value: v.variant_type,
      label: Object.hasOwn(QUALITY_LABEL_KEYS, v.variant_type)
        ? t(QUALITY_LABEL_KEYS[v.variant_type as keyof typeof QUALITY_LABEL_KEYS])
        : v.variant_type,
    })),
  ];

  return (
    <Stack gap="sm">
      <div className="pechka-player-frame">
        <video ref={videoRef} controls playsInline className="pechka-video-element">
          {hasSubtitles && (
            <track
              key={trackReloadKey}
              ref={trackRef}
              kind="subtitles"
              srcLang="ja"
              label={t("player.video.subtitleJaLabel")}
              src={`/api/v1/contents/${shortId}/subtitles/ja`}
              default
            />
          )}
        </video>
        {error && (
          <div className="pechka-player-error">
            <Alert tone="warn">{error}</Alert>
          </div>
        )}
      </div>

      {qualityOptions.length > 0 && (
        <Stack direction="row" align="center" gap="sm" wrap>
          <span className="pechka-mono-meta">{t("player.video.qualityLabel")}</span>
          <Segmented
            options={qualityOptions}
            value={selectedVariant}
            onChange={handleVariantChange}
            label={t("player.video.qualityLabel")}
          />
        </Stack>
      )}
    </Stack>
  );
}
