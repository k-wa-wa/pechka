"use client";

import {
  Alert,
  Button,
  Chip,
  EmptyState,
  IconButton,
  LoadingState,
  Modal,
  Stack,
  TextArea,
} from "@nuage/ui";
import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import {
  deleteSubtitleCue,
  getSubtitleCues,
  getSubtitleTracks,
  insertSubtitleCue,
  updateSubtitleCue,
  updateSubtitleTrackStatus,
} from "@/lib/api";
import { useT } from "@/lib/i18n/useT";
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
  const t = useT();
  const [tracks, setTracks] = useState<SubtitleTrack[]>([]);
  const [selectedTrack, setSelectedTrack] = useState<SubtitleTrack | null>(null);
  const [cues, setCues] = useState<SubtitleCue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingCueId, setSavingCueId] = useState<string | null>(null);

  useEffect(() => {
    getSubtitleTracks(content.id)
      .then((list) => {
        setTracks(list);
        if (list.length > 0) setSelectedTrack(list[0]);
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
      setTracks((prev) => prev.map((track) => (track.id === updated.id ? updated : track)));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  const flaggedCount = cues.filter((c) => c.flagged).length;

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={t("subtitleEditor.title", { title: content.title })}
      closeLabel={t("ui.close")}
    >
      <Stack gap="md">
        {loading && <LoadingState message={t("common.loadingText")} />}

        {!loading && tracks.length === 0 && <EmptyState>{t("subtitleEditor.empty")}</EmptyState>}

        {!loading && tracks.length > 0 && selectedTrack && (
          <>
            <Stack direction="row" align="center" justify="between" wrap gap="sm">
              <Stack direction="row" align="center" gap="sm" wrap>
                <Chip tone={selectedTrack.status === "published" ? "success" : "neutral"}>
                  {selectedTrack.status === "published"
                    ? t("subtitleEditor.status.publishedText")
                    : t("subtitleEditor.status.draftText")}
                </Chip>
                <span className="pechka-mono-meta">
                  {t("subtitleEditor.trackMetaText", {
                    language: selectedTrack.language,
                    model: selectedTrack.model,
                    count: cues.length,
                  })}
                </span>
                {flaggedCount > 0 && (
                  <Chip tone="blocked">
                    {t("subtitleEditor.flaggedCountText", { count: flaggedCount })}
                  </Chip>
                )}
              </Stack>
              <Button
                size="sm"
                variant={selectedTrack.status === "published" ? "secondary" : "primary"}
                onClick={handleTogglePublish}
              >
                {selectedTrack.status === "published"
                  ? t("subtitleEditor.unpublishLabel")
                  : t("subtitleEditor.publishLabel")}
              </Button>
            </Stack>

            <Stack gap="xs">
              {cues.map((cue) => (
                <div
                  key={cue.id}
                  className="pechka-cue-row"
                  data-flagged={cue.flagged ? "true" : "false"}
                >
                  <span
                    className="pechka-cue-time"
                    title={
                      cue.text !== cue.original_text
                        ? t("subtitleEditor.cue.originalText", { text: cue.original_text })
                        : undefined
                    }
                  >
                    {formatMs(cue.start_ms)} → {formatMs(cue.end_ms)}
                  </span>
                  <div className="pechka-cue-body">
                    <TextArea
                      defaultValue={cue.text}
                      rows={1}
                      maxRows={4}
                      disabled={savingCueId === cue.id}
                      onBlur={(e) => {
                        if (e.target.value !== cue.text) handleTextChange(cue, e.target.value);
                      }}
                    />
                  </div>
                  <Stack direction="row" gap="xs">
                    <IconButton
                      label={t("subtitleEditor.cue.insertAfterAriaLabel")}
                      icon={<Plus size={14} aria-hidden="true" />}
                      onClick={() => handleInsertAfter(cue)}
                    />
                    <IconButton
                      label={t("subtitleEditor.cue.deleteAriaLabel")}
                      icon={<Trash2 size={14} aria-hidden="true" />}
                      onClick={() => handleDelete(cue)}
                    />
                  </Stack>
                </div>
              ))}
            </Stack>
          </>
        )}

        {error && <Alert tone="warn">{error}</Alert>}
      </Stack>
    </Modal>
  );
}
