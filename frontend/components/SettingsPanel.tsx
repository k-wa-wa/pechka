"use client";

import { ListItem, ListSection } from "@nuage/ui";
import { Check } from "lucide-react";
import { type Language, useLanguage } from "@/lib/i18n/LanguageContext";

/** 設定項目リスト（PC の SettingsModal とスマホ設定タブで共用する）。 */
export default function SettingsPanel() {
  const { language, setLanguage, t } = useLanguage();

  const items: { code: Language; label: string }[] = [
    { code: "ja", label: t("settings.langJa") },
    { code: "en", label: t("settings.langEn") },
  ];

  return (
    <ListSection title={t("settings.language")}>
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
