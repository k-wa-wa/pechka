"use client";

import Carousel from "@/components/Carousel";
import ContentCard from "@/components/ContentCard";
import FilterBar, { type FilterOption } from "@/components/FilterBar";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { Container, EmptyState, Grid, Stack } from "@/lib/nuage-ui";
import type { MongoContent } from "@/lib/types";

export const CONTENT_TYPES: FilterOption[] = [
  { value: "", labelKey: "filter.all" },
  { value: "video", label: "Video" },
  { value: "image_gallery", label: "Gallery" },
  { value: "vr360", label: "VR360" },
  { value: "document", label: "Document" },
];

interface Props {
  carouselReady: MongoContent[];
  gridItems: MongoContent[];
  currentType: string;
}

export default function HomeView({ carouselReady, gridItems, currentType }: Props) {
  const { t } = useLanguage();

  return (
    <div>
      {carouselReady.length > 0 && <Carousel items={carouselReady} />}

      <Container size="lg">
        <Stack gap={6}>
          <Stack direction="row" gap={3} align="center" justify="space-between" wrap>
            <h1
              style={{
                margin: 0,
                fontSize: "var(--text-xl)",
                fontWeight: 700,
                color: "var(--fg)",
              }}
            >
              {t("home.title")}
            </h1>
            <FilterBar types={CONTENT_TYPES} currentType={currentType} />
          </Stack>

          {gridItems.length === 0 ? (
            <EmptyState>{t("home.noContents")}</EmptyState>
          ) : (
            <Grid minItemWidth={260} gap="md">
              {gridItems.map((content) => (
                <ContentCard key={content.short_id} content={content} />
              ))}
            </Grid>
          )}
        </Stack>
      </Container>
    </div>
  );
}
