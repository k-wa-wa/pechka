"use client";

import { ListItem, ListSection } from "@nuage/ui";
import { Check } from "lucide-react";
import { type Language, useLanguage } from "@/lib/i18n/LanguageContext";
import { useT } from "@/lib/i18n/useT";

/** 設定項目リスト（PC の SettingsModal とスマホ設定タブで共用する）。 */
export default function SettingsPanel() {
  const { language, setLanguage } = useLanguage();
  const t = useT();

  const items: { code: Language; label: string }[] = [
    { code: "ja", label: t("locale.name.ja") },
    { code: "en", label: t("locale.name.en") },
  ];

  return (
    <ListSection title={t("settings.language.title")}>
      {items.map((item) => {
        const selected = language === item.code;
        return (
          <ListItem
            key={item.code}
            title={item.label}
            selected={selected}
            emphasized={selected}
            onClick={() => setLanguage(item.code)}
            end={selected ? <Check size={16} aria-hidden="true" /> : undefined}
          />
        );
      })}
    </ListSection>
  );
}
