"use client";

import { Container, EmptyState, Grid, Page, Segmented, type SegmentOption } from "@nuage/ui";
import { useRouter } from "next/navigation";
import ContentCard from "@/components/ContentCard";
import { CONTENT_TYPES } from "@/lib/i18n/contentLabels";
import { useT } from "@/lib/i18n/useT";
import type { MongoContent } from "@/lib/types";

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
