"use client";

import { BackButton, Button, Container, EmptyState, Page, Stack } from "@nuage/ui";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/useT";

export default function NotFound() {
  const router = useRouter();
  const t = useT();
  return (
    <Page title="404" titleAs="h1" start={<BackButton fallbackHref="/" />}>
      <Container maxWidth="sm">
        <EmptyState>
          <Stack align="center" gap="md">
            <p>{t("notFound.text")}</p>
            <Button variant="primary" onClick={() => router.push("/")}>
              {t("notFound.backHomeLabel")}
            </Button>
          </Stack>
        </EmptyState>
      </Container>
    </Page>
  );
}
