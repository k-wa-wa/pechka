"use client";

import { useEffect, useRef, useState } from "react";
import { archiveContent, getAdminContents, unarchiveContent } from "@/lib/api";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import {
  Alert,
  Button,
  Chip,
  Modal,
  SelectField,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeaderCell,
  TableRow,
  type Tone,
  useOptionalToast,
} from "@/lib/nuage-ui";
import type { AdminContentSort, Channel, Content, ContentStatus } from "@/lib/types";
import EditModal from "./EditModal";
import SubtitleEditorModal from "./SubtitleEditorModal";
import UploadModal from "./UploadModal";

interface Props {
  initialContents: Content[];
  channels?: Channel[];
  sort?: AdminContentSort;
  onSortChange?: (sort: AdminContentSort) => void;
  sortDisabled?: boolean;
  onUploaded?: () => void;
}

const POLL_INTERVAL_MS = 5000;
const IN_PROGRESS_STATUSES: ContentStatus[] = ["pending", "processing"];

const STATUS_TONE: Record<ContentStatus, Tone> = {
  pending: "blocked",
  processing: "accent",
  ready: "success",
  error: "warn",
};

const STATUS_LABEL: Record<ContentStatus, string> = {
  pending: "Pending",
  processing: "Processing",
  ready: "Ready",
  error: "Error",
};

const CONTENT_TYPE_LABEL: Record<string, string> = {
  video: "Video",
  image_gallery: "Gallery",
  vr360: "VR360",
  document: "Document",
};

export default function AdminTable({
  initialContents,
  channels,
  sort,
  onSortChange,
  sortDisabled,
  onUploaded,
}: Props) {
  const [contents, setContents] = useState<Content[]>(initialContents);
  const [editingContent, setEditingContent] = useState<Content | null>(null);
  const [subtitleContent, setSubtitleContent] = useState<Content | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<Content | null>(null);
  const [archivingId, setArchivingId] = useState<string | null>(null);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const { t, language } = useLanguage();
  const showToast = useOptionalToast();

  // 編集・アーカイブ成功直後の行が、CQRS 同期前の並び替え/ページ応答やポーリング応答で古い値に巻き戻るのを防ぐため
  // 保存済み行を保持し、応答側の updated_at が保存値より新しい（ポーリングでは同等以上）ときにのみ反映する。
  const protectedSavedRef = useRef<Map<string, Content>>(new Map());
  const prevInitialContentsRef = useRef(initialContents);

  useEffect(() => {
    if (prevInitialContentsRef.current !== initialContents) {
      prevInitialContentsRef.current = initialContents;
      setContents(
        initialContents.map((incoming) => {
          const saved = protectedSavedRef.current.get(incoming.id);
          if (!saved) return incoming;

          const incomingMs = Date.parse(incoming.updated_at);
          const savedMs = Date.parse(saved.updated_at);
          if (!Number.isFinite(incomingMs) || !Number.isFinite(savedMs) || incomingMs <= savedMs) {
            return saved;
          }
          protectedSavedRef.current.delete(incoming.id);
          return incoming;
        }),
      );
    }
  }, [initialContents]);

  const hasInProgress = contents.some((c) => IN_PROGRESS_STATUSES.includes(c.status));

  useEffect(() => {
    if (!hasInProgress) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      try {
        const res = await getAdminContents({ limit: 100 });
        if (cancelled) return;
        const byId = new Map(res.contents.map((c) => [c.id, c]));
        setContents((prev) =>
          prev.map((c) => {
            const polled = byId.get(c.id);
            if (!polled) return c;

            const polledMs = Date.parse(polled.updated_at);
            const saved = protectedSavedRef.current.get(c.id);
            if (saved) {
              const savedMs = Date.parse(saved.updated_at);
              if (!Number.isFinite(polledMs) || !Number.isFinite(savedMs) || polledMs < savedMs) {
                return saved;
              }
              protectedSavedRef.current.delete(c.id);
            }

            const currentMs = Date.parse(c.updated_at);
            if (Number.isFinite(polledMs) && Number.isFinite(currentMs) && polledMs < currentMs) {
              return c;
            }
            return polled;
          }),
        );
      } catch {
        // Ignore transient poll failures; finally schedules the next retry.
      } finally {
        if (!cancelled) {
          timer = setTimeout(poll, POLL_INTERVAL_MS);
        }
      }
    };

    timer = setTimeout(poll, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [hasInProgress]);

  function handleSave(updated: Content) {
    protectedSavedRef.current.set(updated.id, updated);
    setContents((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    setEditingContent(null);
  }

  function handleUploaded(content: Content) {
    setContents((prev) => [content, ...prev]);
    setUploadOpen(false);
    onUploaded?.();
  }

  async function handleConfirmArchive() {
    if (!confirmTarget) return;
    const target = confirmTarget;
    const archiving = !target.archived_at;

    setArchivingId(target.id);
    setArchiveError(null);
    try {
      const updated = archiving
        ? await archiveContent(target.id)
        : await unarchiveContent(target.id);
      protectedSavedRef.current.set(updated.id, updated);
      setContents((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setConfirmTarget(null);
      showToast?.(
        archiving ? t("admin.table.archiveSuccess") : t("admin.table.unarchiveSuccess"),
        "success",
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : t("admin.table.archiveError");
      if (showToast) {
        showToast(msg, "warn");
      } else {
        setArchiveError(msg);
      }
      setConfirmTarget(null);
    } finally {
      setArchivingId(null);
    }
  }

  const sortOptions = [
    { value: "updated_desc", label: t("admin.sort.updatedDesc") },
    { value: "updated_asc", label: t("admin.sort.updatedAsc") },
    { value: "created_desc", label: t("admin.sort.createdDesc") },
    { value: "created_asc", label: t("admin.sort.createdAsc") },
    { value: "title_asc", label: t("admin.sort.titleAsc") },
    { value: "title_desc", label: t("admin.sort.titleDesc") },
  ];

  const tableHeaders = [
    t("admin.table.colTitle"),
    t("admin.table.colChannel"),
    t("admin.table.colType"),
    t("admin.table.colStatus"),
    t("admin.table.colTags"),
    t("admin.table.colUpdatedAt"),
    "",
  ];

  return (
    <Stack gap={3}>
      <Stack
        direction="row"
        gap={3}
        align="center"
        justify={onSortChange ? "space-between" : "flex-end"}
        wrap
      >
        {onSortChange && (
          <SelectField
            inline
            fullWidth={false}
            label={t("admin.sort.label")}
            value={sort ?? "updated_desc"}
            disabled={sortDisabled}
            onChange={(e) => onSortChange(e.target.value as AdminContentSort)}
            options={sortOptions}
          />
        )}
        <Button variant="primary" size="sm" onClick={() => setUploadOpen(true)}>
          {t("admin.table.btnUpload")}
        </Button>
      </Stack>

      {archiveError && <Alert tone="warn">{archiveError}</Alert>}

      <Table>
        <TableHead>
          {tableHeaders.map((h, idx) => (
            <TableHeaderCell key={idx}>{h}</TableHeaderCell>
          ))}
        </TableHead>
        <TableBody>
          {contents.length === 0 && (
            <TableEmpty colSpan={7}>{t("admin.table.noContents")}</TableEmpty>
          )}
          {contents.map((content) => (
            <TableRow key={content.id}>
              <TableCell
                style={{
                  maxWidth: 280,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
                title={content.title}
              >
                {content.title}
              </TableCell>

              <TableCell style={{ whiteSpace: "nowrap" }}>
                <Chip tone="neutral">{content.channel_id ?? "bluray"}</Chip>
              </TableCell>

              <TableCell style={{ color: "var(--muted)", whiteSpace: "nowrap" }}>
                {CONTENT_TYPE_LABEL[content.content_type] ?? content.content_type}
              </TableCell>

              <TableCell style={{ whiteSpace: "nowrap" }}>
                <Stack direction="row" gap={1} align="center">
                  <Chip tone={STATUS_TONE[content.status] ?? "neutral"}>
                    {STATUS_LABEL[content.status] ?? content.status}
                  </Chip>
                  {content.archived_at && (
                    <Chip tone="neutral">{t("admin.table.badgeArchived")}</Chip>
                  )}
                </Stack>
              </TableCell>

              <TableCell>
                <Stack direction="row" gap={1} wrap>
                  {(content.tags ?? []).slice(0, 3).map((tag) => (
                    <Chip key={tag} tone="accent-subtle">
                      {tag}
                    </Chip>
                  ))}
                  {(content.tags ?? []).length > 3 && (
                    <span style={{ fontSize: "var(--text-xs)", color: "var(--muted)" }}>
                      +{(content.tags ?? []).length - 3}
                    </span>
                  )}
                </Stack>
              </TableCell>

              <TableCell
                style={{
                  color: "var(--muted)",
                  whiteSpace: "nowrap",
                  fontSize: "var(--text-sm)",
                }}
              >
                {new Date(content.updated_at).toLocaleDateString(
                  language === "ja" ? "ja-JP" : "en-US",
                  {
                    year: "numeric",
                    month: "2-digit",
                    day: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZone: "Asia/Tokyo",
                  },
                )}
              </TableCell>

              <TableCell style={{ whiteSpace: "nowrap" }}>
                <Stack direction="row" gap={1}>
                  <Button variant="outline" size="sm" onClick={() => setEditingContent(content)}>
                    {t("admin.table.btnEdit")}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setSubtitleContent(content)}>
                    {t("admin.table.btnSubtitles")}
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={archivingId === content.id}
                    loading={archivingId === content.id}
                    onClick={() => {
                      setArchiveError(null);
                      setConfirmTarget(content);
                    }}
                  >
                    {content.archived_at
                      ? t("admin.table.btnUnarchive")
                      : t("admin.table.btnArchive")}
                  </Button>
                </Stack>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {editingContent && (
        <EditModal
          content={editingContent}
          channels={channels}
          onClose={() => setEditingContent(null)}
          onSave={handleSave}
        />
      )}

      {subtitleContent && (
        <SubtitleEditorModal content={subtitleContent} onClose={() => setSubtitleContent(null)} />
      )}

      {uploadOpen && (
        <UploadModal
          channels={channels}
          onClose={() => setUploadOpen(false)}
          onUploaded={handleUploaded}
        />
      )}

      <Modal
        open={confirmTarget !== null}
        onClose={() => setConfirmTarget(null)}
        size="sm"
        dismissible={archivingId === null}
        closeLabel={t("settings.close")}
        title={
          confirmTarget?.archived_at ? t("admin.table.btnUnarchive") : t("admin.table.btnArchive")
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setConfirmTarget(null)}
              disabled={archivingId !== null}
            >
              {t("editModal.btnCancel")}
            </Button>
            <Button
              variant={confirmTarget?.archived_at ? "primary" : "danger"}
              loading={archivingId !== null}
              onClick={handleConfirmArchive}
            >
              {confirmTarget?.archived_at
                ? t("admin.table.confirmUnarchiveAction")
                : t("admin.table.confirmArchiveAction")}
            </Button>
          </>
        }
      >
        <p style={{ margin: 0, color: "var(--fg)", fontSize: "var(--text-md)", lineHeight: 1.6 }}>
          {confirmTarget?.archived_at
            ? t("admin.table.confirmUnarchive")
            : t("admin.table.confirmArchive")}
        </p>
      </Modal>
    </Stack>
  );
}
