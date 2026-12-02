"use client";

import { useState } from "react";
import AdminTable from "@/components/AdminTable";
import { getAdminContents } from "@/lib/api";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { Alert, Container, Pagination, Stack } from "@/lib/nuage-ui";
import type { AdminContentSort, Channel, Content } from "@/lib/types";

interface Props {
  contents: Content[];
  total: number;
  limit: number;
  nextCursor: string | null;
  prevCursor: string | null;
  hasNext: boolean;
  hasPrev: boolean;
  channels?: Channel[];
}

export default function AdminView({
  contents,
  total,
  limit,
  nextCursor,
  prevCursor,
  hasNext,
  hasPrev,
  channels,
}: Props) {
  const { t } = useLanguage();
  const [items, setItems] = useState(contents);
  const [currentTotal, setCurrentTotal] = useState(total);
  const [currentSort, setCurrentSort] = useState<AdminContentSort>("updated_desc");
  const [currentNextCursor, setCurrentNextCursor] = useState<string | null>(nextCursor);
  const [currentPrevCursor, setCurrentPrevCursor] = useState<string | null>(prevCursor);
  const [currentHasNext, setCurrentHasNext] = useState(hasNext);
  const [currentHasPrev, setCurrentHasPrev] = useState(hasPrev);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const totalPages = Math.max(1, Math.ceil(currentTotal / limit));

  async function applyPage(
    res: Awaited<ReturnType<typeof getAdminContents>>,
    nextSort: AdminContentSort,
    nextPage: number,
  ) {
    setItems(res.contents);
    setCurrentTotal(res.total);
    setCurrentSort(nextSort);
    setCurrentNextCursor(res.next_cursor);
    setCurrentPrevCursor(res.prev_cursor);
    setCurrentHasNext(res.has_next);
    setCurrentHasPrev(res.has_prev);
    setCurrentPage(nextPage);
  }

  async function handleNext() {
    if (loading || !currentHasNext || !currentNextCursor) return;

    setLoading(true);
    setError(false);
    try {
      const res = await getAdminContents({ limit, sort: currentSort, after: currentNextCursor });
      if (res.contents.length === 0) {
        const first = await getAdminContents({ limit, sort: currentSort });
        await applyPage(first, currentSort, 1);
      } else {
        await applyPage(res, currentSort, currentPage + 1);
      }
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  async function handlePrev() {
    if (loading || !currentHasPrev || !currentPrevCursor) return;

    setLoading(true);
    setError(false);
    try {
      const res = await getAdminContents({ limit, sort: currentSort, before: currentPrevCursor });
      if (res.contents.length === 0) {
        const first = await getAdminContents({ limit, sort: currentSort });
        await applyPage(first, currentSort, 1);
      } else {
        await applyPage(res, currentSort, res.has_prev ? Math.max(1, currentPage - 1) : 1);
      }
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  async function handleSortChange(nextSort: AdminContentSort) {
    if (loading) return;

    setLoading(true);
    setError(false);
    try {
      const res = await getAdminContents({ limit, sort: nextSort });
      await applyPage(res, nextSort, 1);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Container size="lg">
      <Stack gap={6}>
        <Stack direction="row" align="center" justify="space-between" wrap>
          <h1
            style={{
              margin: 0,
              fontSize: "var(--text-xl)",
              fontWeight: 700,
              color: "var(--fg)",
            }}
          >
            {t("admin.title")}
          </h1>
          <span style={{ fontSize: "var(--text-md)", color: "var(--muted)" }}>
            {currentTotal} {t("admin.itemsCount")}
          </span>
        </Stack>

        <AdminTable
          initialContents={items}
          channels={channels}
          sort={currentSort}
          onSortChange={handleSortChange}
          sortDisabled={loading}
          onUploaded={() => setCurrentTotal((prev) => prev + 1)}
        />

        <Pagination
          page={currentPage}
          totalPages={totalPages}
          hasPrev={currentHasPrev}
          hasNext={currentHasNext}
          onPrev={handlePrev}
          onNext={handleNext}
          disabled={loading}
          prevLabel={t("admin.pagination.prev")}
          nextLabel={t("admin.pagination.next")}
          pageLabel={t("admin.pagination.pageLabel")}
        />

        {error && (
          <Alert tone="warn" className="text-center">
            {t("admin.pagination.loadError")}
          </Alert>
        )}
      </Stack>
    </Container>
  );
}
