"use client";

import { Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import {
  deleteSubtitleCue,
  getSubtitleCues,
  getSubtitleTracks,
  insertSubtitleCue,
  updateSubtitleCue,
  updateSubtitleTrackStatus,
} from "@/lib/api";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import {
  Alert,
  Button,
  Card,
  Chip,
  EmptyState,
  IconButton,
  LoadingState,
  Modal,
  Stack,
  TextArea,
} from "@/lib/nuage-ui";
import type { Content, SubtitleCue, SubtitleTrack } from "@/lib/types";

interface Props {
  content: Content;
  onClose: () => void;
}

function formatMs(ms: number): string {
  const totalSec = ms / 1000;
  const m = Math.floor(totalSec / 60);
  const s = (totalSec % 60).toFixed(3).padStart(6, "0");
  return `${m}:${s}`;
}

export default function SubtitleEditorModal({ content, onClose }: Props) {
  const { t } = useLanguage();
  const [tracks, setTracks] = useState<SubtitleTrack[]>([]);
  const [selectedTrack, setSelectedTrack] = useState<SubtitleTrack | null>(null);
  const [cues, setCues] = useState<SubtitleCue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingCueId, setSavingCueId] = useState<string | null>(null);

  useEffect(() => {
    getSubtitleTracks(content.id)
      .then((tr) => {
        setTracks(tr);
        if (tr.length > 0) setSelectedTrack(tr[0]);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, [content.id]);

  useEffect(() => {
    if (!selectedTrack) {
      setCues([]);
      return;
    }
    getSubtitleCues(selectedTrack.id)
      .then(setCues)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [selectedTrack]);

  async function handleTextChange(cue: SubtitleCue, text: string) {
    setSavingCueId(cue.id);
    try {
      const updated = await updateSubtitleCue(cue.id, { text });
      setCues((prev) => prev.map((c) => (c.id === cue.id ? updated : c)));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSavingCueId(null);
    }
  }

  async function handleDelete(cue: SubtitleCue) {
    try {
      await deleteSubtitleCue(cue.id);
      setCues((prev) => prev.filter((c) => c.id !== cue.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function handleInsertAfter(cue: SubtitleCue) {
    if (!selectedTrack) return;
    try {
      const created = await insertSubtitleCue(selectedTrack.id, {
        seq: cue.seq + 1,
        start_ms: cue.end_ms,
        end_ms: cue.end_ms + 2000,
        text: "",
      });
      setCues((prev) => {
        const idx = prev.findIndex((c) => c.id === cue.id);
        const next = [...prev];
        next.splice(idx + 1, 0, created);
        return next;
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function handleTogglePublish() {
    if (!selectedTrack) return;
    const nextStatus = selectedTrack.status === "published" ? "draft" : "published";
    try {
      const updated = await updateSubtitleTrackStatus(selectedTrack.id, nextStatus);
      setSelectedTrack(updated);
      setTracks((prev) => prev.map((tr) => (tr.id === updated.id ? updated : tr)));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  const flaggedCount = cues.filter((c) => c.flagged).length;

  return (
    <Modal
      open
      onClose={onClose}
      title={`字幕編集 — ${content.title}`}
      size="lg"
      closeLabel={t("settings.close")}
    >
      <Stack gap={3}>
        {loading && <LoadingState message="読み込み中..." />}

        {!loading && tracks.length === 0 && (
          <EmptyState>このコンテンツには字幕がありません</EmptyState>
        )}

        {!loading && tracks.length > 0 && selectedTrack && (
          <>
            <Stack direction="row" gap={3} align="center" justify="space-between" wrap>
              <Stack direction="row" gap={2} align="center" wrap>
                <Chip tone={selectedTrack.status === "published" ? "success" : "neutral"}>
                  {selectedTrack.status === "published" ? "公開中" : "下書き"}
                </Chip>
                <span style={{ fontSize: "var(--text-sm)", color: "var(--muted)" }}>
                  {selectedTrack.language} / {selectedTrack.model} / {cues.length}行
                  {flaggedCount > 0 && (
                    <span style={{ color: "var(--blocked)" }}> ・要確認 {flaggedCount}件</span>
                  )}
                </span>
              </Stack>
              <Button
                size="sm"
                variant={selectedTrack.status === "published" ? "secondary" : "success"}
                onClick={handleTogglePublish}
              >
                {selectedTrack.status === "published" ? "非公開に戻す" : "公開する"}
              </Button>
            </Stack>

            <Stack gap={2}>
              {cues.map((cue) => (
                <Card
                  key={cue.id}
                  padding="sm"
                  style={{
                    backgroundColor: cue.flagged ? "var(--blocked-subtle)" : "var(--bg)",
                    borderColor: cue.flagged ? "var(--blocked)" : "var(--line)",
                  }}
                >
                  <Stack direction="row" gap={3} align="flex-start">
                    <span
                      style={{
                        fontSize: "var(--text-xs)",
                        color: "var(--muted)",
                        whiteSpace: "nowrap",
                        paddingTop: 6,
                        minWidth: 96,
                        fontFamily: "var(--font-mono)",
                      }}
                      title={
                        cue.text !== cue.original_text ? `元: ${cue.original_text}` : undefined
                      }
                    >
                      {formatMs(cue.start_ms)} → {formatMs(cue.end_ms)}
                    </span>
                    <div style={{ flex: 1, opacity: savingCueId === cue.id ? 0.5 : 1 }}>
                      <TextArea
                        defaultValue={cue.text}
                        rows={1}
                        aria-label={`字幕 ${formatMs(cue.start_ms)}`}
                        onBlur={(e) => {
                          if (e.target.value !== cue.text) handleTextChange(cue, e.target.value);
                        }}
                      />
                    </div>
                    <Stack direction="row" gap={1}>
                      <IconButton
                        label="この行の後に挿入"
                        size="sm"
                        variant="outline"
                        icon={<Plus size={14} aria-hidden="true" />}
                        onClick={() => handleInsertAfter(cue)}
                      />
                      <IconButton
                        label="削除"
                        size="sm"
                        variant="outline"
                        icon={<X size={14} style={{ color: "var(--warn)" }} aria-hidden="true" />}
                        onClick={() => handleDelete(cue)}
                      />
                    </Stack>
                  </Stack>
                </Card>
              ))}
            </Stack>
          </>
        )}

        {error && <Alert tone="warn">{error}</Alert>}
      </Stack>
    </Modal>
  );
}
