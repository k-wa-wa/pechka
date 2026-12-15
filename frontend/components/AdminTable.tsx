"use client";

import {
  Button,
  Chip,
  IconButton,
  Modal,
  SelectField,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  type Tone,
  useToast,
} from "@nuage/ui";
import { Archive, ArchiveRestore, Captions, Pencil, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { archiveContent, getAdminContents, unarchiveContent } from "@/lib/api";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useT } from "@/lib/i18n/useT";
import type { AdminContentSort, Channel, Content, ContentStatus } from "@/lib/types";
import EditModal from "./EditModal";
import { CONTENT_TYPE_LABEL_KEYS } from "./HomeView";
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
  const [uploadOpen, setUploadOpen] = useState(false);
  const { language } = useLanguage();
  const t = useT();
  const toast = useToast();
  // 編集・アーカイブ成功直後の行が、CQRS 同期前の並び替え/ページ応答やポーリング応答で古い値に巻き戻るのを防ぐため
  // 保存済み行を保持し、応答側の updated_at が保存値より新しい（ポーリングでは同等以上）ときにのみ反映する。
  const protectedSavedRef = useRef<Map<string, Content>>(new Map());
  const prevInitialContentsRef = useRef(initialContents);

  // ページ送り・並び替え応答が届いてもモーダル状態を保つため、AdminTable を再マウントせず一覧だけ同期する。
  // 保存後に遅延到着したページ応答が保存済みの同一 ID 行を古い値で上書きしないよう保護する。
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

  // Poll while any row is still converting so pending/processing rows flip to
  // ready (or error) without requiring a manual page reload.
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
    const archiving = !confirmTarget.archived_at;
    setArchivingId(confirmTarget.id);
    try {
      const updated = archiving
        ? await archiveContent(confirmTarget.id)
        : await unarchiveContent(confirmTarget.id);
      protectedSavedRef.current.set(updated.id, updated);
      setContents((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setConfirmTarget(null);
    } catch (e) {
      toast(e instanceof Error ? e.message : t("error.admin.archiveFailed"), "warn");
    } finally {
      setArchivingId(null);
    }
  }

  const sortOptions = [
    { value: "updated_desc", label: t("admin.sort.updatedDescLabel") },
    { value: "updated_asc", label: t("admin.sort.updatedAscLabel") },
    { value: "created_desc", label: t("admin.sort.createdDescLabel") },
    { value: "created_asc", label: t("admin.sort.createdAscLabel") },
    { value: "title_asc", label: t("admin.sort.titleAscLabel") },
    { value: "title_desc", label: t("admin.sort.titleDescLabel") },
  ];

  const tableHeaders = [
    t("admin.table.colTitle"),
    t("admin.table.colChannelTitle"),
    t("admin.table.colTypeTitle"),
    t("admin.table.colStatusTitle"),
    t("admin.table.colTagsTitle"),
    t("admin.table.colUpdatedAtTitle"),
    "",
  ];

  const isConfirmArchiving = confirmTarget ? !confirmTarget.archived_at : false;

  return (
    <Stack gap="md">
      <Stack
        direction="row"
        align="center"
        justify={onSortChange ? "between" : "end"}
        wrap
        gap="md"
      >
        {onSortChange ? (
          <SelectField
            inline
            label={t("admin.sort.label")}
            value={sort ?? "updated_desc"}
            disabled={sortDisabled}
            onChange={(e) => onSortChange(e.target.value as AdminContentSort)}
            options={sortOptions}
          />
        ) : (
          <span />
        )}
        <Button
          variant="primary"
          size="sm"
          icon={<Upload size={14} aria-hidden="true" />}
          onClick={() => setUploadOpen(true)}
        >
          {t("admin.table.uploadLabel")}
        </Button>
      </Stack>

      <Table>
        <TableHead>
          <TableRow>
            {tableHeaders.map((h, idx) => (
              <TableHeaderCell key={idx}>{h}</TableHeaderCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {contents.length === 0 && (
            <TableRow>
              <TableCell colSpan={7} className="pechka-table-empty">
                {t("common.noContents")}
              </TableCell>
            </TableRow>
          )}
          {contents.map((content) => (
            <TableRow key={content.id} onClick={() => setEditingContent(content)}>
              <TableCell className="pechka-table-title-cell" title={content.title}>
                {content.title}
              </TableCell>

              <TableCell className="pechka-table-nowrap">
                {/* nuage-i18n-ignore: デフォルトチャンネルの識別子（翻訳対象の文言ではない） */}
                <Chip>{content.channel_id ?? "bluray"}</Chip>
              </TableCell>

              <TableCell className="pechka-table-nowrap pechka-table-muted">
                {CONTENT_TYPE_LABEL_KEYS[content.content_type]
                  ? t(CONTENT_TYPE_LABEL_KEYS[content.content_type])
                  : content.content_type}
              </TableCell>

              <TableCell className="pechka-table-nowrap">
                <Stack direction="row" gap="xs" align="center">
                  <Chip tone={STATUS_TONE[content.status] ?? "neutral"}>
                    {STATUS_LABEL[content.status] ?? content.status}
                  </Chip>
                  {content.archived_at && (
                    <Chip tone="neutral">{t("admin.table.archivedLabel")}</Chip>
                  )}
                </Stack>
              </TableCell>

              <TableCell>
                <Stack direction="row" gap="xs" wrap align="center">
                  {(content.tags ?? []).slice(0, 3).map((tag) => (
                    <Chip key={tag} tone="accent">
                      {tag}
                    </Chip>
                  ))}
                  {(content.tags ?? []).length > 3 && (
                    <span className="pechka-mono-meta">+{(content.tags ?? []).length - 3}</span>
                  )}
                </Stack>
              </TableCell>

              <TableCell className="pechka-table-nowrap pechka-mono-meta">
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

              <TableCell
                className="pechka-table-nowrap"
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
              >
                <Stack direction="row" gap="xs">
                  <IconButton
                    size="sm"
                    label={t("admin.table.editAriaLabel")}
                    icon={<Pencil size={15} aria-hidden="true" />}
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingContent(content);
                    }}
                    onKeyDown={(e) => e.stopPropagation()}
                  />
                  <IconButton
                    size="sm"
                    label={t("admin.table.subtitlesAriaLabel")}
                    icon={<Captions size={15} aria-hidden="true" />}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSubtitleContent(content);
                    }}
                    onKeyDown={(e) => e.stopPropagation()}
                  />
                  <IconButton
                    size="sm"
                    variant={content.archived_at ? "ghost" : "danger"}
                    label={
                      content.archived_at
                        ? t("admin.table.unarchiveLabel")
                        : t("admin.table.archiveLabel")
                    }
                    icon={
                      content.archived_at ? (
                        <ArchiveRestore size={15} aria-hidden="true" />
                      ) : (
                        <Archive size={15} aria-hidden="true" />
                      )
                    }
                    disabled={archivingId === content.id}
                    loading={archivingId === content.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmTarget(content);
                    }}
                    onKeyDown={(e) => e.stopPropagation()}
                  />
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
        closeDisabled={archivingId !== null}
        size="sm"
        title={isConfirmArchiving ? t("admin.table.archiveLabel") : t("admin.table.unarchiveLabel")}
        closeLabel={t("ui.close")}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={archivingId !== null}
              onClick={() => setConfirmTarget(null)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              variant={isConfirmArchiving ? "danger" : "primary"}
              loading={archivingId !== null}
              onClick={handleConfirmArchive}
            >
              {isConfirmArchiving ? t("admin.table.archiveLabel") : t("admin.table.unarchiveLabel")}
            </Button>
          </>
        }
      >
        <p className="pechka-description">
          {isConfirmArchiving
            ? t("admin.table.archiveConfirmText")
            : t("admin.table.unarchiveConfirmText")}
        </p>
      </Modal>
    </Stack>
  );
}
