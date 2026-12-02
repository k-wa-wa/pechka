"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import {
  Chip,
  EmptyState,
  ListItem,
  ListSection,
  LoadingState,
  Modal,
  SearchField,
  Stack,
} from "@/lib/nuage-ui";
import type { ContentType, SearchResult } from "@/lib/types";

const CONTENT_TYPE_LABEL: Record<ContentType, string> = {
  video: "Video",
  image_gallery: "Gallery",
  vr360: "VR360",
  document: "Document",
};

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export default function SearchModal({ isOpen, onClose }: Props) {
  return <SearchModalWrapper isOpen={isOpen} onClose={onClose} />;
}

function SearchModalWrapper({ isOpen, onClose }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { t } = useLanguage();

  useEffect(() => {
    if (!isOpen) {
      setQuery("");
      setResults([]);
      setLoading(false);
    }
  }, [isOpen]);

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
    if (!isOpen) return;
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
  }, [isOpen, query, doSearch]);

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      size="md"
      zIndex={1000}
      ariaLabel={t("header.search")}
      closeLabel={t("settings.close")}
      initialFocusRef={inputRef}
    >
      <Stack gap={4}>
        <Stack direction="row" gap={2} align="center">
          <div style={{ flex: 1 }}>
            <SearchField
              ref={inputRef}
              value={query}
              onChange={setQuery}
              placeholder={t("search.placeholder")}
            />
          </div>
          <kbd
            style={{
              color: "var(--muted)",
              fontSize: "var(--text-xs)",
              border: "1px solid var(--line)",
              borderRadius: "var(--radius-sm)",
              padding: "2px 6px",
              flexShrink: 0,
            }}
          >
            ESC
          </kbd>
        </Stack>

        {loading && <LoadingState message={t("search.searching")} />}

        {!loading && results.length > 0 && (
          <div style={{ maxHeight: 400, overflowY: "auto" }}>
            <ListSection>
              {results.map((r) => (
                <ListItem
                  key={r.short_id}
                  to={`/contents/${r.short_id}`}
                  onClick={onClose}
                  start={
                    <Chip tone="accent">
                      {CONTENT_TYPE_LABEL[r.content_type] ?? r.content_type}
                    </Chip>
                  }
                  title={r.title}
                  end={
                    r.tags.length > 0 ? (
                      <Stack direction="row" gap={1}>
                        {r.tags.slice(0, 2).map((tag) => (
                          <Chip key={tag} tone="accent-subtle">
                            {tag}
                          </Chip>
                        ))}
                      </Stack>
                    ) : null
                  }
                  chevron
                />
              ))}
            </ListSection>
          </div>
        )}

        {query && !loading && results.length === 0 && (
          <EmptyState>
            {t("search.noResultsPrefix")}
            {query}
            {t("search.noResultsSuffix")}
          </EmptyState>
        )}
      </Stack>
    </Modal>
  );
}
