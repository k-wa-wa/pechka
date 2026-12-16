"use client";

import { Modal } from "@nuage/ui";
import { useRef } from "react";
import { useT } from "@/lib/i18n/useT";
import SearchPanel from "./SearchPanel";

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export default function SearchModal({ isOpen, onClose }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const t = useT();

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title={t("search.title")}
      closeLabel={t("ui.close")}
      elevated
      initialFocusRef={inputRef}
    >
      <SearchPanel onSelectResult={onClose} inputRef={inputRef} />
    </Modal>
  );
}
