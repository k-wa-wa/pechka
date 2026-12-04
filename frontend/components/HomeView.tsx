"use client";

import { Container, EmptyState, Grid, Page, Segmented, type SegmentOption } from "@nuage/ui";
import { useRouter } from "next/navigation";
import ContentCard from "@/components/ContentCard";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import type { ContentType, MongoContent } from "@/lib/types";

export interface ContentFilterOption {
  value: ContentType | "";
  labelKey?: string;
  label?: string;
}

export const CONTENT_TYPES: ContentFilterOption[] = [
  { value: "", labelKey: "filter.all" },
  { value: "video", label: "Video" },
  { value: "image_gallery", label: "Gallery" },
  { value: "vr360", label: "VR360" },
  { value: "document", label: "Document" },
];

interface Props {
  gridItems: MongoContent[];
  currentType: string;
}

export default function HomeView({ gridItems, currentType }: Props) {
  const router = useRouter();
  const { t } = useLanguage();

  const options: SegmentOption<string>[] = CONTENT_TYPES.map((opt) => ({
    value: opt.value,
    label: opt.labelKey ? t(opt.labelKey) : (opt.label ?? ""),
  }));

  function handleTypeChange(value: string) {
    router.push(value ? `/?type=${encodeURIComponent(value)}` : "/");
  }

  return (
    <Page
      title={t("home.title")}
      titleAs="h1"
      subtitle={`${gridItems.length} ${t("common.itemsCount")}`}
      autoHideBars
      headerExtra={
        <Segmented
          options={options}
          value={currentType}
          onChange={handleTypeChange}
          label={t("filter.contentType")}
        />
      }
    >
      <Container maxWidth="lg">
        {gridItems.length === 0 ? (
          <EmptyState>{t("home.noContents")}</EmptyState>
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
