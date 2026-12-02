"use client";

import { useState } from "react";
import { uploadContent } from "@/lib/api";
import { useLanguage } from "@/lib/i18n/LanguageContext";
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
} from "@/lib/nuage-ui";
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
  const { t } = useLanguage();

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
      setError(e instanceof Error ? e.message : t("uploadModal.uploadFailed"));
    } finally {
      setUploading(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={t("uploadModal.title")}
      size="md"
      dismissible={!uploading}
      closeLabel={t("settings.close")}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={uploading}>
            {t("uploadModal.btnCancel")}
          </Button>
          <Button
            variant="primary"
            onClick={handleUpload}
            disabled={!canUpload}
            loading={uploading}
          >
            {uploading ? t("uploadModal.uploading") : t("uploadModal.btnUpload")}
          </Button>
        </>
      }
    >
      <Stack gap={4}>
        <SelectField
          label={t("uploadModal.fieldChannel")}
          value={channelId}
          disabled={uploading}
          onChange={(e) => setChannelId(e.target.value)}
          options={channelOptions.map((ch) => ({
            value: ch.id,
            label: `${ch.name} (${ch.id})`,
          }))}
        />

        <FileField
          label={t("uploadModal.fieldFile")}
          accept={UPLOAD_ACCEPT_ATTR}
          disabled={uploading}
          hint={t("uploadModal.fileHint")}
          onChange={(e) => {
            const selected = e.target.files?.[0] ?? null;
            setFile(selected);
            if (selected && title.trim() === "") {
              setTitle(selected.name.replace(/\.[^/.]+$/, ""));
            }
          }}
        />

        <TextField
          label={t("uploadModal.fieldTitle")}
          value={title}
          disabled={uploading}
          onChange={(e) => setTitle(e.target.value)}
        />

        <TextArea
          label={t("uploadModal.fieldDescription")}
          value={description}
          disabled={uploading}
          rows={3}
          onChange={(e) => setDescription(e.target.value)}
        />

        <TextField
          label={t("uploadModal.fieldTags")}
          value={tags}
          disabled={uploading}
          placeholder="tag1, tag2, tag3"
          onChange={(e) => setTags(e.target.value)}
        />

        {uploading && (
          <ProgressBar value={progress} label={`${t("uploadModal.uploading")} ${progress}%`} />
        )}

        {error && <Alert tone="warn">{error}</Alert>}
      </Stack>
    </Modal>
  );
}
