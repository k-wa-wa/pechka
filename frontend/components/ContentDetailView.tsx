"use client";

import { BackButton, Container, Page, Stack } from "@nuage/ui";
import { Tv } from "lucide-react";
import Link from "next/link";
import ContentPlayer from "@/components/ContentPlayer";
import DocumentViewer from "@/components/DocumentViewer";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useT } from "@/lib/i18n/useT";
import type { MongoContent, MongoVariant } from "@/lib/types";

interface Props {
  content: MongoContent;
  variants: MongoVariant[];
}

export default function ContentDetailView({ content, variants }: Props) {
  const { language } = useLanguage();
  const t = useT();
  const isVr = content.content_type === "vr360";
  const isDocument = content.content_type === "document";
  const fallbackHref = content.channel_id ? `/channels/${content.channel_id}` : "/";

  return (
    <Page
      title={content.channel_name || content.channel_id || "pechka"}
      autoHideBars
      start={<BackButton fallbackHref={fallbackHref} label={t("ui.back")} />}
    >
      <Container maxWidth={isVr ? "lg" : "md"}>
        <Stack gap="lg">
          {!isDocument ? (
            <ContentPlayer
              variants={variants}
              isVr={isVr}
              shortId={content.short_id}
              hasSubtitles={content.has_subtitles}
            />
          ) : null}

          <header>
            <Stack gap="sm">
              <h1 className="pechka-detail-title">{content.title}</h1>

              <Stack direction="row" align="center" gap="lg" wrap>
                {content.channel_id && (
                  <ChannelLink channelId={content.channel_id} channelName={content.channel_name} />
                )}
                {!isDocument && content.duration_seconds != null && (
                  <span className="pechka-mono-meta">
                    {t("contentDetail.durationText", {
                      minutes: Math.floor(content.duration_seconds / 60),
                      seconds: content.duration_seconds % 60,
                    })}
                  </span>
                )}
                {content.published_at && (
                  <span className="pechka-mono-meta">
                    {t("contentDetail.publishedText", {
                      date: new Date(content.published_at).toLocaleDateString(
                        language === "ja" ? "ja-JP" : "en-US",
                        { timeZone: "Asia/Tokyo" },
                      ),
                    })}
                  </span>
                )}
              </Stack>

              {content.description && (
                <p className="pechka-description pechka-detail-description">
                  {content.description}
                </p>
              )}

              <TagList tags={content.tags} />
            </Stack>
          </header>

          {isDocument ? (
            <DocumentViewer
              title={content.title}
              documentKey={content.document_key}
              documentMimeType={content.document_mime_type}
            />
          ) : null}
        </Stack>
      </Container>
    </Page>
  );
}

function ChannelLink({ channelId, channelName }: { channelId: string; channelName?: string }) {
  return (
    <Link href={`/channels/${channelId}`} className="pechka-channel-badge nui-pressable">
      <Tv size={14} aria-hidden="true" data-testid="channel-icon" />
      <span>{channelName || channelId}</span>
      <span aria-hidden="true">›</span>
    </Link>
  );
}

function TagList({ tags }: { tags: string[] }) {
  if (tags.length === 0) return null;
  return (
    <div className="pechka-mono-meta pechka-detail-tags">
      <Stack direction="row" wrap gap="sm">
        {tags.map((tag) => (
          <span key={tag}>#{tag}</span>
        ))}
      </Stack>
    </div>
  );
}
