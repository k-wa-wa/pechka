"use client";

import { Button, Modal } from "@nuage/ui";
import { useT } from "@/lib/i18n/useT";
import SettingsPanel from "./SettingsPanel";

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export default function SettingsModal({ isOpen, onClose }: Props) {
  const t = useT();

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title={t("settings.title")}
      closeLabel={t("ui.close")}
      size="sm"
      footer={
        <Button variant="secondary" onClick={onClose}>
          {t("ui.close")}
        </Button>
      }
    >
      <SettingsPanel />
    </Modal>
  );
}
