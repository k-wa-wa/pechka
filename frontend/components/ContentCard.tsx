"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Card, Chip, Stack } from "@/lib/nuage-ui";
import { getPlaceholderUrl, getThumbnailUrl } from "@/lib/thumbnail";
import type { ContentType, MongoContent } from "@/lib/types";

const CONTENT_TYPE_LABEL: Record<ContentType, string> = {
  video: "Video",
  image_gallery: "Gallery",
  vr360: "VR360",
  document: "Document",
};

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

interface Props {
  content: MongoContent;
}

export default function ContentCard({ content }: Props) {
  const router = useRouter();
  const thumbnailUrl = getThumbnailUrl(content.thumbnail_key);
  const placeholderUrl = getPlaceholderUrl(content.content_type);
  const [isLoaded, setIsLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!thumbnailUrl) {
      setIsLoaded(false);
      return;
    }
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setIsLoaded(true);
    } else {
      setIsLoaded(false);
    }
  }, [thumbnailUrl]);

  return (
    <Card href={`/contents/${content.short_id}`} padding="none" interactive>
      {/* Thumbnail */}
      <div
        style={{
          width: "100%",
          aspectRatio: "16/9",
          backgroundColor: "var(--bg)",
          position: "relative",
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={placeholderUrl}
          alt={thumbnailUrl ? "" : content.title}
          aria-hidden={thumbnailUrl ? true : undefined}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />

        {thumbnailUrl && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            ref={imgRef}
            src={thumbnailUrl}
            alt={content.title}
            onLoad={() => setIsLoaded(true)}
            onError={() => setIsLoaded(false)}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              opacity: isLoaded ? 1 : 0,
              transition: "opacity 0.2s ease-in-out",
            }}
          />
        )}

        {content.duration_seconds != null && (
          <span
            style={{
              position: "absolute",
              bottom: 8,
              right: 8,
              backgroundColor: "var(--media-badge-bg)",
              color: "var(--fg)",
              fontSize: "var(--text-sm)",
              padding: "2px 6px",
              borderRadius: "var(--radius-sm)",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {formatDuration(content.duration_seconds)}
          </span>
        )}

        <div style={{ position: "absolute", top: 8, left: 8 }}>
          <Chip tone="accent">{CONTENT_TYPE_LABEL[content.content_type]}</Chip>
        </div>
      </div>

      {/* Info */}
      <div style={{ padding: "var(--space-3)" }}>
        <Stack gap={2}>
          {(content.channel_name || content.channel_id) && (
            <div>
              <span
                role={content.channel_id ? "link" : undefined}
                tabIndex={content.channel_id ? 0 : undefined}
                onClick={(e) => {
                  if (!content.channel_id) return;
                  e.preventDefault();
                  e.stopPropagation();
                  router.push(`/channels/${content.channel_id}`);
                }}
                onKeyDown={(e) => {
                  if (!content.channel_id) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    e.stopPropagation();
                    router.push(`/channels/${content.channel_id}`);
                  }
                }}
                className="channel-card-link"
                style={{
                  fontSize: "var(--text-xs)",
                  fontWeight: 500,
                  color: "var(--muted)",
                  display: "inline-block",
                  maxWidth: "100%",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {content.channel_name || content.channel_id}
              </span>
            </div>
          )}

          <h3
            style={{
              margin: 0,
              fontSize: "var(--text-md)",
              fontWeight: 600,
              color: "var(--fg)",
              lineHeight: 1.4,
              overflow: "hidden",
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
            }}
          >
            {content.title}
          </h3>

          {content.tags.length > 0 && (
            <Stack direction="row" gap={1} wrap>
              {content.tags.slice(0, 3).map((tag) => (
                <Chip key={tag} tone="accent-subtle">
                  {tag}
                </Chip>
              ))}
              {content.tags.length > 3 && (
                <span
                  style={{ fontSize: "var(--text-xs)", color: "var(--muted)", padding: "2px 0" }}
                >
                  +{content.tags.length - 3}
                </span>
              )}
            </Stack>
          )}
        </Stack>
      </div>
    </Card>
  );
}
