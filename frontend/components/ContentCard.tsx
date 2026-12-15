"use client";

import { Card, Chip, Stack } from "@nuage/ui";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CONTENT_TYPE_LABEL_KEYS } from "@/components/HomeView";
import { useT } from "@/lib/i18n/useT";
import { getPlaceholderUrl, getThumbnailUrl } from "@/lib/thumbnail";
import type { MongoContent } from "@/lib/types";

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
  const t = useT();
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
    <Card href={`/contents/${content.short_id}`} padding="none" className="content-card">
      <div className="pechka-content-thumb">
        <img
          src={placeholderUrl}
          alt={thumbnailUrl ? "" : content.title}
          aria-hidden={thumbnailUrl ? true : undefined}
          className="pechka-content-thumb-img"
        />

        {thumbnailUrl && (
          <img
            ref={imgRef}
            src={thumbnailUrl}
            alt={content.title}
            onLoad={() => setIsLoaded(true)}
            onError={() => setIsLoaded(false)}
            className="pechka-content-thumb-overlay-img"
            style={{ opacity: isLoaded ? 1 : 0 }}
          />
        )}

        {content.duration_seconds != null && (
          <span className="pechka-content-duration">
            {formatDuration(content.duration_seconds)}
          </span>
        )}

        <span className="pechka-content-type-badge">
          <Chip tone="accent">
            {CONTENT_TYPE_LABEL_KEYS[content.content_type]
              ? t(CONTENT_TYPE_LABEL_KEYS[content.content_type])
              : content.content_type}
          </Chip>
        </span>
      </div>

      <div className="pechka-content-body">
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
            >
              {content.channel_name || content.channel_id}
            </span>
          </div>
        )}

        <h3 className="pechka-content-title">{content.title}</h3>

        {content.tags.length > 0 && (
          <Stack direction="row" gap="xs" wrap align="center">
            {content.tags.slice(0, 3).map((tag) => (
              <Chip key={tag} tone="accent">
                {tag}
              </Chip>
            ))}
            {content.tags.length > 3 && (
              <span className="pechka-mono-meta">+{content.tags.length - 3}</span>
            )}
          </Stack>
        )}
      </div>
    </Card>
  );
}
