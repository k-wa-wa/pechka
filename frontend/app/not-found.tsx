"use client";

import { BackButton, Button, Container, EmptyState, Page, Stack } from "@nuage/ui";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/lib/i18n/LanguageContext";

export default function NotFound() {
  const router = useRouter();
  const { t } = useLanguage();
  return (
    <Page title="404" titleAs="h1" start={<BackButton fallbackHref="/" />}>
      <Container maxWidth="sm">
        <EmptyState>
          <Stack align="center" gap="md">
            <p>{t("notFound.message")}</p>
            <Button variant="primary" onClick={() => router.push("/")}>
              {t("notFound.backHome")}
            </Button>
          </Stack>
        </EmptyState>
      </Container>
    </Page>
  );
}
