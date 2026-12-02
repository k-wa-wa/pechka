"use client";

import Link from "next/link";
import ContentCard from "@/components/ContentCard";
import FilterBar from "@/components/FilterBar";
import { CONTENT_TYPES } from "@/components/HomeView";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { Card, Chip, Container, EmptyState, Grid, Stack } from "@/lib/nuage-ui";
import type { Channel, MongoContent } from "@/lib/types";

interface Props {
  channel: Channel;
  contents: MongoContent[];
  currentType: string;
}

export default function ChannelView({ channel, contents, currentType }: Props) {
  const { t } = useLanguage();

  return (
    <Container size="lg">
      <Stack gap={6}>
        <Card>
          <Stack gap={2}>
            <Stack direction="row" gap={3} align="center" justify="space-between" wrap>
              <Stack direction="row" gap={3} align="center" wrap>
                <h1
                  style={{
                    margin: 0,
                    fontSize: "var(--text-xl)",
                    fontWeight: 700,
                    color: "var(--fg)",
                  }}
                >
                  {channel.name}
                </h1>
                <Chip tone="accent-subtle">
                  <span style={{ fontFamily: "var(--font-mono)" }}>{channel.id}</span>
                </Chip>
              </Stack>
              <Link
                href="/"
                style={{
                  fontSize: "var(--text-sm)",
                  color: "var(--muted)",
                }}
              >
                ← {t("nav.home")}
              </Link>
            </Stack>

            {channel.description && (
              <p
                style={{
                  margin: 0,
                  fontSize: "var(--text-md)",
                  color: "var(--muted)",
                  lineHeight: 1.6,
                }}
              >
                {channel.description}
              </p>
            )}
          </Stack>
        </Card>

        <Stack direction="row" gap={3} align="center" justify="space-between" wrap>
          <h2
            style={{
              margin: 0,
              fontSize: "var(--text-lg)",
              fontWeight: 700,
              color: "var(--fg)",
            }}
          >
            {t("home.title")} ({contents.length})
          </h2>
          <FilterBar
            types={CONTENT_TYPES}
            currentType={currentType}
            basePath={`/channels/${channel.id}`}
          />
        </Stack>

        {contents.length === 0 ? (
          <EmptyState>{t("home.noContents")}</EmptyState>
        ) : (
          <Grid minItemWidth={260} gap="md">
            {contents.map((content) => (
              <ContentCard key={content.short_id} content={content} />
            ))}
          </Grid>
        )}
      </Stack>
    </Container>
  );
}
