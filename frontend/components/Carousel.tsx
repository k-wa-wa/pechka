"use client";

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Chip, IconButton, Stack } from "@/lib/nuage-ui";
import { getPlaceholderUrl, getThumbnailUrl } from "@/lib/thumbnail";
import type { ContentType, MongoContent } from "@/lib/types";

const CONTENT_TYPE_LABEL: Record<ContentType, string> = {
  video: "Video",
  image_gallery: "Gallery",
  vr360: "VR360",
  document: "Document",
};

const AUTO_SLIDE_INTERVAL = 5000;

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function CarouselSlideImage({ item }: { item: MongoContent }) {
  const thumbnailUrl = getThumbnailUrl(item.thumbnail_key);
  const placeholderUrl = getPlaceholderUrl(item.content_type);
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
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={placeholderUrl}
        alt={thumbnailUrl ? "" : item.title}
        aria-hidden={thumbnailUrl ? true : undefined}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          display: "block",
        }}
      />
      {thumbnailUrl && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          ref={imgRef}
          src={thumbnailUrl}
          alt={item.title}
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
    </>
  );
}

interface Props {
  items: MongoContent[];
}

export default function Carousel({ items }: Props) {
  const [current, setCurrent] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const isSwiping = useRef(false);

  const next = useCallback(() => {
    if (items.length <= 1) return;
    setCurrent((c) => (c + 1) % items.length);
  }, [items.length]);

  const prev = useCallback(() => {
    if (items.length <= 1) return;
    setCurrent((c) => (c - 1 + items.length) % items.length);
  }, [items.length]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    isSwiping.current = false;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const diffX = e.touches[0].clientX - touchStartX.current;
    const diffY = e.touches[0].clientY - touchStartY.current;
    if (Math.abs(diffX) > 10 && Math.abs(diffX) > Math.abs(diffY)) {
      isSwiping.current = true;
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const diffX = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(diffX) > 35) {
      if (diffX > 0) {
        prev();
      } else {
        next();
      }
    }
    touchStartX.current = null;
    touchStartY.current = null;
    setTimeout(() => {
      isSwiping.current = false;
    }, 120);
  };

  const handleLinkClick = (e: React.MouseEvent) => {
    if (isSwiping.current) {
      e.preventDefault();
    }
  };

  useEffect(() => {
    if (!isPlaying || isHovered || items.length <= 1) return;

    const timer = setInterval(() => {
      next();
    }, AUTO_SLIDE_INTERVAL);

    return () => clearInterval(timer);
  }, [isPlaying, isHovered, items.length, next]);

  if (items.length === 0) return null;

  const item = items[current];

  return (
    <div
      onMouseEnter={() => {
        if (typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches) {
          setIsHovered(true);
        }
      }}
      onMouseLeave={() => setIsHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      style={{ position: "relative", width: "100%", overflow: "hidden", touchAction: "pan-y" }}
    >
      <Link
        href={`/contents/${item.short_id}`}
        onClick={handleLinkClick}
        style={{ display: "block", position: "relative" }}
      >
        <div
          className="carousel-slide-box"
          style={{
            width: "100%",
            backgroundColor: "var(--bg)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
            position: "relative",
          }}
        >
          {items.map((slideItem, index) => {
            const isActive = index === current;
            return (
              <div
                key={slideItem.short_id || index}
                style={{
                  position: index === 0 ? "relative" : "absolute",
                  inset: 0,
                  opacity: isActive ? 1 : 0,
                  transition: "opacity 0.6s ease-in-out",
                  pointerEvents: isActive ? "auto" : "none",
                  width: "100%",
                  height: "100%",
                }}
              >
                <CarouselSlideImage item={slideItem} />
              </div>
            );
          })}

          <div
            style={{
              position: "absolute",
              inset: 0,
              background: "var(--hero-scrim-gradient)",
              pointerEvents: "none",
            }}
          />

          <div
            className="carousel-content-info"
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              zIndex: 2,
            }}
          >
            <Stack gap={2}>
              <Stack direction="row" gap={2} align="center">
                <Chip tone="accent">{CONTENT_TYPE_LABEL[item.content_type]}</Chip>
                {item.duration_seconds != null && (
                  <span style={{ fontSize: "var(--text-sm)", color: "var(--muted)" }}>
                    {formatDuration(item.duration_seconds)}
                  </span>
                )}
              </Stack>
              <h2
                style={{
                  margin: 0,
                  fontSize: "clamp(16px, 3vw, 24px)",
                  fontWeight: 700,
                  color: "var(--fg)",
                  lineHeight: 1.3,
                  textShadow: "0 1px 4px var(--shadow-color-strong)",
                }}
              >
                {item.title}
              </h2>
              {item.tags.length > 0 && (
                <Stack direction="row" gap={2} wrap>
                  {item.tags.slice(0, 4).map((tag) => (
                    <Chip key={tag} tone="accent-subtle">
                      {tag}
                    </Chip>
                  ))}
                </Stack>
              )}
            </Stack>
          </div>
        </div>
      </Link>

      {items.length > 1 && (
        <>
          <IconButton
            label="Previous"
            className="carousel-arrow"
            variant="outline"
            icon={<ChevronLeft size={16} aria-hidden="true" />}
            onClick={(e) => {
              e.preventDefault();
              prev();
            }}
            style={{
              position: "absolute",
              left: 12,
              top: "50%",
              transform: "translateY(-50%)",
              backgroundColor: "var(--card-translucent)",
              borderRadius: "var(--radius-full)",
              zIndex: 3,
            }}
          />
          <IconButton
            label="Next"
            className="carousel-arrow"
            variant="outline"
            icon={<ChevronRight size={16} aria-hidden="true" />}
            onClick={(e) => {
              e.preventDefault();
              next();
            }}
            style={{
              position: "absolute",
              right: 12,
              top: "50%",
              transform: "translateY(-50%)",
              backgroundColor: "var(--card-translucent)",
              borderRadius: "var(--radius-full)",
              zIndex: 3,
            }}
          />

          <div
            style={{
              position: "absolute",
              bottom: 12,
              right: 16,
              display: "flex",
              alignItems: "center",
              gap: 8,
              zIndex: 3,
            }}
          >
            <IconButton
              label={isPlaying ? "Pause slideshow" : "Start slideshow"}
              size="sm"
              variant="outline"
              icon={
                isPlaying ? (
                  <Pause size={12} aria-hidden="true" />
                ) : (
                  <Play size={12} aria-hidden="true" />
                )
              }
              onClick={() => setIsPlaying((p) => !p)}
              style={{
                backgroundColor: "var(--card-translucent)",
                borderRadius: "var(--radius-full)",
              }}
            />

            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              {items.map((_, i) => {
                const isActive = i === current;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setCurrent(i);
                    }}
                    style={{
                      position: "relative",
                      width: isActive ? 28 : 6,
                      height: 6,
                      borderRadius: "var(--radius-full)",
                      backgroundColor: "var(--line)",
                      border: "none",
                      cursor: "pointer",
                      padding: 0,
                      overflow: "hidden",
                      transition: "width 0.25s ease",
                    }}
                    aria-label={`Slide ${i + 1}`}
                  >
                    {isActive && (
                      <div
                        key={`prog-${current}`}
                        style={{
                          position: "absolute",
                          inset: 0,
                          backgroundColor: "var(--accent)",
                          borderRadius: "var(--radius-full)",
                          transformOrigin: "left",
                          animation: `indicator-progress ${AUTO_SLIDE_INTERVAL}ms linear`,
                          animationPlayState: isPlaying && !isHovered ? "running" : "paused",
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
