"use client";

import { Search, Settings } from "lucide-react";
import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { Button, IconButton, TopHeader } from "@/lib/nuage-ui";
import SearchModal from "./SearchModal";
import SettingsModal from "./SettingsModal";

export default function Header() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { t } = useLanguage();

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        // 他のモーダルダイアログ（編集・アップロード等）が開いている間は検索を開かない
        if (!searchOpen && document.querySelector('[role="dialog"][aria-modal="true"]')) {
          e.preventDefault();
          return;
        }
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [searchOpen]);

  const navItems = [
    { href: "/", label: t("nav.home") },
    { href: "/admin", label: t("nav.admin") },
  ];

  return (
    <>
      <TopHeader
        brand="pechka"
        brandHref="/"
        navItems={navItems}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSearchOpen(true)}
              title={t("header.searchHint")}
              aria-label={t("header.searchHint")}
              icon={<Search size={14} aria-hidden="true" />}
            >
              <span className="header-search-hint">{t("header.search")}</span>
              <kbd
                className="header-search-hint"
                style={{
                  fontSize: 10,
                  border: "1px solid var(--line)",
                  borderRadius: "var(--radius-sm)",
                  padding: "0 4px",
                  color: "var(--muted)",
                }}
              >
                ⌘K
              </kbd>
            </Button>

            <IconButton
              label={t("header.settings")}
              variant="outline"
              icon={<Settings size={16} aria-hidden="true" />}
              onClick={() => setSettingsOpen(true)}
            />
          </>
        }
      />

      <SearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  );
}
