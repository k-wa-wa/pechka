"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { Alert, Button, Modal, SelectField, Stack, TextArea, TextField } from "@/lib/nuage-ui";
import type { Channel, Content, ContentStatus, UpdateContentRequest } from "@/lib/types";

const FALLBACK_CHANNELS: Pick<Channel, "id" | "name">[] = [
  { id: "bluray", name: "Blu-ray" },
  { id: "tech-feed", name: "Tech Feed" },
];

interface Props {
  content: Content;
  channels?: Channel[];
  onClose: () => void;
  onSave: (updated: Content) => void;
}

const STATUS_OPTIONS: ContentStatus[] = ["pending", "processing", "ready", "error"];

export default function EditModal({ content, channels, onClose, onSave }: Props) {
  const channelOptions = channels && channels.length > 0 ? channels : FALLBACK_CHANNELS;
  const [channelId, setChannelId] = useState(content.channel_id ?? "bluray");
  const [title, setTitle] = useState(content.title);
  const [description, setDescription] = useState(content.description);
  const [tags, setTags] = useState((content.tags ?? []).join(", "));
  const [status, setStatus] = useState<ContentStatus>(content.status);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { t } = useLanguage();

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const body: UpdateContentRequest = {
        channel_id: channelId,
        title: title || null,
        description: description || null,
        tags: tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        status,
      };
      const res = await fetch(`/api/v1/admin/contents/${content.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      const updated = (await res.json()) as Content;
      onSave(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={t("editModal.title")}
      size="md"
      dismissible={!saving}
      closeLabel={t("settings.close")}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            {t("editModal.btnCancel")}
          </Button>
          <Button variant="primary" onClick={handleSave} loading={saving}>
            {saving ? t("editModal.saving") : t("editModal.btnSave")}
          </Button>
        </>
      }
    >
      <Stack gap={4}>
        <SelectField
          label={t("editModal.fieldChannel")}
          value={channelId}
          disabled={saving}
          onChange={(e) => setChannelId(e.target.value)}
          options={channelOptions.map((ch) => ({
            value: ch.id,
            label: `${ch.name} (${ch.id})`,
          }))}
        />

        <TextField
          label={t("editModal.fieldTitle")}
          value={title}
          disabled={saving}
          onChange={(e) => setTitle(e.target.value)}
        />

        <TextArea
          label={t("editModal.fieldDescription")}
          value={description}
          disabled={saving}
          rows={4}
          onChange={(e) => setDescription(e.target.value)}
        />

        <TextField
          label={t("editModal.fieldTags")}
          value={tags}
          disabled={saving}
          placeholder="tag1, tag2, tag3"
          onChange={(e) => setTags(e.target.value)}
        />

        <SelectField
          label={t("editModal.fieldStatus")}
          value={status}
          disabled={saving}
          onChange={(e) => setStatus(e.target.value as ContentStatus)}
          options={STATUS_OPTIONS.map((s) => ({ value: s, label: s }))}
        />

        {error && <Alert tone="warn">{error}</Alert>}
      </Stack>
    </Modal>
  );
}
