"use client";

import { Container, EmptyState, Grid, Page, Segmented, type SegmentOption } from "@nuage/ui";
import { useRouter } from "next/navigation";
import ContentCard from "@/components/ContentCard";
import type { MessageId } from "@/lib/i18n/t";
import { useT } from "@/lib/i18n/useT";
import type { ContentType, MongoContent } from "@/lib/types";

export const CONTENT_TYPE_LABEL_KEYS = {
  video: "contentType.videoLabel",
  image_gallery: "contentType.galleryLabel",
  vr360: "contentType.vr360Label",
  document: "contentType.documentLabel",
} as const satisfies Record<ContentType, MessageId>;

export type ContentFilterLabelKey =
  | "home.filter.allLabel"
  | (typeof CONTENT_TYPE_LABEL_KEYS)[ContentType];

export interface ContentFilterOption {
  value: ContentType | "";
  labelKey: ContentFilterLabelKey;
}

export const CONTENT_TYPES: ContentFilterOption[] = [
  { value: "", labelKey: "home.filter.allLabel" },
  { value: "video", labelKey: CONTENT_TYPE_LABEL_KEYS.video },
  { value: "image_gallery", labelKey: CONTENT_TYPE_LABEL_KEYS.image_gallery },
  { value: "vr360", labelKey: CONTENT_TYPE_LABEL_KEYS.vr360 },
  { value: "document", labelKey: CONTENT_TYPE_LABEL_KEYS.document },
];

interface Props {
  gridItems: MongoContent[];
  currentType: string;
}

export default function HomeView({ gridItems, currentType }: Props) {
  const router = useRouter();
  const t = useT();

  const options: SegmentOption<string>[] = CONTENT_TYPES.map((opt) => ({
    value: opt.value,
    label: t(opt.labelKey),
  }));

  function handleTypeChange(value: string) {
    router.push(value ? `/?type=${encodeURIComponent(value)}` : "/");
  }

  return (
    <Page
      title={t("home.title")}
      titleAs="h1"
      subtitle={t("common.itemsCount", { count: gridItems.length })}
      autoHideBars
      headerExtra={
        <Segmented
          options={options}
          value={currentType}
          onChange={handleTypeChange}
          label={t("home.filter.ariaLabel")}
        />
      }
    >
      <Container maxWidth="lg">
        {gridItems.length === 0 ? (
          <EmptyState>{t("common.noContents")}</EmptyState>
        ) : (
          <Grid minColWidth={260} gap="md">
            {gridItems.map((content) => (
              <ContentCard key={content.short_id} content={content} />
            ))}
          </Grid>
        )}
      </Container>
    </Page>
  );
}
