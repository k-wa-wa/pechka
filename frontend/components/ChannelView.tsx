"use client";

import {
  BackButton,
  Card,
  Chip,
  Container,
  EmptyState,
  Grid,
  Page,
  Segmented,
  type SegmentOption,
  Stack,
} from "@nuage/ui";
import { useRouter } from "next/navigation";
import ContentCard from "@/components/ContentCard";
import { CONTENT_TYPES } from "@/components/HomeView";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import type { Channel, MongoContent } from "@/lib/types";

interface Props {
  channel: Channel;
  contents: MongoContent[];
  currentType: string;
}

export default function ChannelView({ channel, contents, currentType }: Props) {
  const router = useRouter();
  const { t } = useLanguage();

  const options: SegmentOption<string>[] = CONTENT_TYPES.map((opt) => ({
    value: opt.value,
    label: opt.labelKey ? t(opt.labelKey) : (opt.label ?? ""),
  }));

  function handleTypeChange(value: string) {
    const basePath = `/channels/${channel.id}`;
    router.push(value ? `${basePath}?type=${encodeURIComponent(value)}` : basePath);
  }

  return (
    <Page
      title={channel.name}
      titleAs="h1"
      subtitle={channel.id}
      autoHideBars
      start={<BackButton fallbackHref="/" label={t("ui.back")} />}
      end={
        <Chip tone="accent">
          {contents.length} {t("common.itemsCount")}
        </Chip>
      }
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
        <Stack gap="lg">
          {channel.description ? (
            <Card>
              <p className="pechka-description">{channel.description}</p>
            </Card>
          ) : null}

          {contents.length === 0 ? (
            <EmptyState>{t("home.noContents")}</EmptyState>
          ) : (
            <Grid minColWidth={260} gap="md">
              {contents.map((content) => (
                <ContentCard key={content.short_id} content={content} />
              ))}
            </Grid>
          )}
        </Stack>
      </Container>
    </Page>
  );
}
