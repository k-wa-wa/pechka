"use client";

import { useRouter } from "next/navigation";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { BackButton, Button, Container, EmptyState, Page, Stack } from "@/ui";

export default function NotFound() {
  const router = useRouter();
  const { t } = useLanguage();
  return (
    <Page title="404" titleAs="h1" start={<BackButton fallbackHref="/" label={t("nav.home")} />}>
      <Container maxWidth="sm">
        <EmptyState>
          <Stack align="center" gap="md">
            <p>{t("home.noContents")}</p>
            <Button variant="primary" onClick={() => router.push("/")}>
              {t("nav.home")}
            </Button>
          </Stack>
        </EmptyState>
      </Container>
    </Page>
  );
}
