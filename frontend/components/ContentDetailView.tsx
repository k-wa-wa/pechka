"use client";

import { Tv } from "lucide-react";
import Link from "next/link";
import ContentPlayer from "@/components/ContentPlayer";
import DocumentViewer from "@/components/DocumentViewer";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { Chip, Container, Stack } from "@/lib/nuage-ui";
import type { MongoContent, MongoVariant } from "@/lib/types";

interface Props {
  content: MongoContent;
  variants: MongoVariant[];
}

export default function ContentDetailView({ content, variants }: Props) {
  const { t, language } = useLanguage();
  const isVr = content.content_type === "vr360";
  const isDocument = content.content_type === "document";

  const metaSection = (
    <Stack gap={3}>
      <h1
        style={{
          margin: 0,
          fontSize: "clamp(20px, 4vw, 28px)",
          fontWeight: 700,
          color: "var(--fg)",
          lineHeight: 1.3,
        }}
      >
        {content.title}
      </h1>

      <Stack
        direction="row"
        gap={4}
        align="center"
        wrap
        style={{ fontSize: "var(--text-sm)", color: "var(--muted)" }}
      >
        {content.channel_id && (
          <ChannelLink channelId={content.channel_id} channelName={content.channel_name} />
        )}
        {!isDocument && content.duration_seconds != null && (
          <span>
            {Math.floor(content.duration_seconds / 60)}
            {t("content.minutes")}
            {content.duration_seconds % 60}
            {t("content.seconds")}
          </span>
        )}
        {content.published_at && (
          <span>
            {new Date(content.published_at).toLocaleDateString(
              language === "ja" ? "ja-JP" : "en-US",
              { timeZone: "Asia/Tokyo" },
            )}{" "}
            {t("content.published")}
          </span>
        )}
      </Stack>

      {content.description && (
        <p
          style={{
            margin: 0,
            fontSize: "var(--text-lg)",
            color: "var(--muted)",
            lineHeight: 1.7,
            whiteSpace: "pre-wrap",
          }}
        >
          {content.description}
        </p>
      )}

      <TagList tags={content.tags} />
    </Stack>
  );

  if (isDocument) {
    return (
      <Container size="md">
        <Stack gap={6}>
          <header>{metaSection}</header>
          <DocumentViewer
            documentKey={content.document_key}
            documentMimeType={content.document_mime_type}
          />
        </Stack>
      </Container>
    );
  }

  return (
    <Container size={isVr ? "lg" : "md"} padding={isVr ? "none" : "md"}>
      <Stack gap={6}>
        <ContentPlayer
          variants={variants}
          isVr={isVr}
          shortId={content.short_id}
          hasSubtitles={content.has_subtitles}
        />
        <div
          style={
            isVr
              ? {
                  maxWidth: 900,
                  margin: "0 auto",
                  width: "100%",
                  padding: "0 var(--space-6) var(--space-6)",
                }
              : undefined
          }
        >
          {metaSection}
        </div>
      </Stack>
    </Container>
  );
}

function ChannelLink({ channelId, channelName }: { channelId: string; channelName?: string }) {
  return (
    <Link href={`/channels/${channelId}`}>
      <Chip tone="accent-subtle" pill>
        <Tv size={14} aria-hidden="true" data-testid="channel-icon" />
        <span>{channelName || channelId}</span>
        <span aria-hidden="true">›</span>
      </Chip>
    </Link>
  );
}

function TagList({ tags }: { tags: string[] }) {
  if (tags.length === 0) return null;
  return (
    <Stack
      direction="row"
      gap={3}
      wrap
      style={{ fontSize: "var(--text-sm)", color: "var(--muted)" }}
    >
      {tags.map((tag) => (
        <span key={tag}>#{tag}</span>
      ))}
    </Stack>
  );
}
