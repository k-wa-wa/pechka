"use client";

import { Check, Settings } from "lucide-react";
import { type Language, useLanguage } from "@/lib/i18n/LanguageContext";
import { Button, ListItem, ListSection, Modal, Stack } from "@/lib/nuage-ui";

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export default function SettingsModal({ isOpen, onClose }: Props) {
  const { language, setLanguage, t } = useLanguage();

  const languages: { code: Language; label: string }[] = [
    { code: "ja", label: t("settings.langJa") },
    { code: "en", label: t("settings.langEn") },
  ];

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      size="sm"
      closeLabel={t("settings.close")}
      title={
        <Stack direction="row" gap={2} align="center">
          <Settings size={18} style={{ color: "var(--accent)" }} aria-hidden="true" />
          <span>{t("settings.title")}</span>
        </Stack>
      }
      footer={
        <Button variant="secondary" onClick={onClose}>
          {t("settings.close")}
        </Button>
      }
    >
      <ListSection title={t("settings.language")}>
        {languages.map((item) => {
          const selected = language === item.code;
          return (
            <ListItem
              key={item.code}
              title={item.label}
              selected={selected}
              emphasized={selected}
              onClick={() => setLanguage(item.code)}
              end={
                selected ? (
                  <Check size={16} style={{ color: "var(--accent)" }} aria-hidden="true" />
                ) : null
              }
            />
          );
        })}
      </ListSection>
    </Modal>
  );
}
