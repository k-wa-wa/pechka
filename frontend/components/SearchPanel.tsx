"use client";

import {
  Chip,
  EmptyState,
  ListItem,
  ListSection,
  LoadingState,
  SearchField,
  Stack,
} from "@nuage/ui";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { CONTENT_TYPE_LABEL_KEYS } from "@/components/HomeView";
import { useT } from "@/lib/i18n/useT";
import type { SearchResult } from "@/lib/types";

interface SearchPanelProps {
  onSelectResult?: () => void;
  inputRef?: RefObject<HTMLInputElement | null>;
}

/** 検索入力と検索結果一覧（PC の SearchModal とスマホ検索タブで共用する）。 */
export default function SearchPanel({ onSelectResult, inputRef }: SearchPanelProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const t = useT();

  const doSearch = useCallback(async (q: string) => {
    if (!q.trim()) {
      setResults([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/search?q=${encodeURIComponent(q)}&limit=10`);
      if (res.ok) {
        const data = (await res.json()) as SearchResult[];
        setResults(data);
      }
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (query.trim()) {
      setLoading(true);
    } else {
      setLoading(false);
      setResults([]);
    }
    debounceRef.current = setTimeout(() => {
      doSearch(query);
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, doSearch]);

  return (
    <Stack gap="md">
      <SearchField
        ref={inputRef}
        value={query}
        onChange={setQuery}
        placeholder={t("search.placeholder")}
        clearLabel={t("ui.clear")}
      />

      {loading && <LoadingState message={t("search.searchingText")} />}

      {!loading && results.length > 0 && (
        <ListSection>
          {results.map((r) => (
            <ListItem
              key={r.short_id}
              href={`/contents/${r.short_id}`}
              onClick={onSelectResult}
              start={
                <Chip tone="accent">
                  {CONTENT_TYPE_LABEL_KEYS[r.content_type]
                    ? t(CONTENT_TYPE_LABEL_KEYS[r.content_type])
                    : r.content_type}
                </Chip>
              }
              title={r.title}
              subtitle={r.channel_name || r.channel_id}
              end={
                r.tags.length > 0 ? (
                  <Stack direction="row" gap="xs">
                    {r.tags.slice(0, 2).map((tag) => (
                      <Chip key={tag}>{tag}</Chip>
                    ))}
                  </Stack>
                ) : undefined
              }
              chevron
            />
          ))}
        </ListSection>
      )}

      {query.trim() !== "" && !loading && results.length === 0 && (
        <EmptyState>{t("search.results.empty", { query })}</EmptyState>
      )}
    </Stack>
  );
}
