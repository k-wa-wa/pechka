"use client";

import { useRef } from "react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { Modal } from "@/ui";
import SearchPanel from "./SearchPanel";

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export default function SearchModal({ isOpen, onClose }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { t } = useLanguage();

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title={t("header.search")}
      closeLabel={t("settings.close")}
      elevated
      initialFocusRef={inputRef}
    >
      <SearchPanel onSelectResult={onClose} inputRef={inputRef} />
    </Modal>
  );
}
