"use client";

import { Button, Modal } from "@nuage/ui";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import SettingsPanel from "./SettingsPanel";

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export default function SettingsModal({ isOpen, onClose }: Props) {
  const { t } = useLanguage();

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title={t("settings.title")}
      closeLabel={t("ui.close")}
      size="sm"
      footer={
        <Button variant="secondary" onClick={onClose}>
          {t("settings.close")}
        </Button>
      }
    >
      <SettingsPanel />
    </Modal>
  );
}
