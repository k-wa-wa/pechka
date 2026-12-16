"use client";

import {
  Alert,
  Button,
  FileField,
  Modal,
  ProgressBar,
  SelectField,
  Stack,
  TextArea,
  TextField,
} from "@nuage/ui";
import { useState } from "react";
import { uploadContent } from "@/lib/api";
import { useT } from "@/lib/i18n/useT";
import { type Channel, type Content, UPLOAD_ACCEPT_ATTR } from "@/lib/types";

const FALLBACK_CHANNELS: Pick<Channel, "id" | "name">[] = [
  { id: "bluray", name: "Blu-ray" },
  { id: "tech-feed", name: "Tech Feed" },
];

interface Props {
  channels?: Channel[];
  onClose: () => void;
  onUploaded: (content: Content) => void;
}

export default function UploadModal({ channels, onClose, onUploaded }: Props) {
  const channelOptions = channels && channels.length > 0 ? channels : FALLBACK_CHANNELS;
  const [channelId, setChannelId] = useState(channelOptions[0]?.id ?? "bluray");
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState("");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const t = useT();

  const canUpload = file != null && title.trim() !== "" && !uploading;

  async function handleUpload() {
    if (!file) return;
    setUploading(true);
    setProgress(0);
    setError(null);
    try {
      const res = await uploadContent(
        file,
        {
          title,
          description: description || undefined,
          tags: tags
            .split(",")
            .map((tag) => tag.trim())
            .filter(Boolean),
          channel_id: channelId,
        },
        setProgress,
      );
      onUploaded(res.content);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("error.upload.failed"));
    } finally {
      setUploading(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      closeDisabled={uploading}
      title={t("uploadModal.title")}
      closeLabel={t("ui.close")}
      footer={
        <>
          <Button variant="secondary" disabled={uploading} onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="primary"
            disabled={!canUpload}
            loading={uploading}
            onClick={handleUpload}
          >
            {uploading ? t("uploadModal.uploadingLabel") : t("uploadModal.uploadLabel")}
          </Button>
        </>
      }
    >
      <Stack gap="lg">
        <SelectField
          label={t("uploadModal.channelLabel")}
          value={channelId}
          disabled={uploading}
          onChange={(e) => setChannelId(e.target.value)}
          options={channelOptions.map((ch) => ({
            value: ch.id,
            label: `${ch.name} (${ch.id})`,
          }))}
        />

        <FileField
          label={t("uploadModal.fileLabel")}
          accept={UPLOAD_ACCEPT_ATTR}
          disabled={uploading}
          hint={t("uploadModal.fileNote")}
          onChange={(e) => {
            const selected = e.target.files?.[0] ?? null;
            setFile(selected);
            if (selected && title.trim() === "") {
              setTitle(selected.name.replace(/\.[^/.]+$/, ""));
            }
          }}
        />

        <TextField
          label={t("uploadModal.titleLabel")}
          value={title}
          disabled={uploading}
          onChange={(e) => setTitle(e.target.value)}
        />

        <TextArea
          label={t("uploadModal.descriptionLabel")}
          value={description}
          disabled={uploading}
          rows={3}
          maxRows={6}
          onChange={(e) => setDescription(e.target.value)}
        />

        <TextField
          label={t("uploadModal.tagsLabel")}
          value={tags}
          disabled={uploading}
          placeholder={t("common.tagsPlaceholder")}
          onChange={(e) => setTags(e.target.value)}
        />

        {uploading && (
          <ProgressBar value={progress} label={t("uploadModal.progressText", { progress })} />
        )}

        {error && <Alert tone="warn">{error}</Alert>}
      </Stack>
    </Modal>
  );
}
