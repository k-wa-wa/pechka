"use client";

import { Home, Search, Settings, SlidersHorizontal, Tv } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { getChannels } from "@/lib/api";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import type { Channel } from "@/lib/types";
import {
  Container,
  ListItem,
  ListSection,
  Page,
  ScrollChromeProvider,
  SplitView,
  TabBar,
  type TabBarItem,
  useIsWide,
  useScrollChrome,
} from "@/ui";
import SearchModal from "./SearchModal";
import SearchPanel from "./SearchPanel";
import SettingsModal from "./SettingsModal";
import SettingsPanel from "./SettingsPanel";

const FALLBACK_CHANNELS: Channel[] = [
  {
    id: "bluray",
    name: "Blu-ray",
    description: "",
    created_at: "",
    updated_at: "",
  },
  {
    id: "tech-feed",
    name: "Tech Feed",
    description: "",
    created_at: "",
    updated_at: "",
  },
];

type MobileOverlayTab = "search" | "settings" | null;

interface CockpitShellProps {
  children: ReactNode;
  initialChannels?: Channel[];
}

/**
 * 案 2（PWA コックピット型）の外枠。
 * - PC・タブレット幅: SplitView で左サイドバーにナビ＋チャンネル一覧を常駐し、右にページを表示。
 * - スマホ幅: 下部フローティング TabBar（ホーム / 検索 / 管理 / 設定）を出し、下層画面では隠す。
 */
export default function CockpitShell(props: CockpitShellProps) {
  return (
    <ScrollChromeProvider>
      <CockpitShellInner {...props} />
    </ScrollChromeProvider>
  );
}

function CockpitShellInner({ children, initialChannels }: CockpitShellProps) {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const isWide = useIsWide();
  const { t } = useLanguage();
  const { resetBars } = useScrollChrome();

  const [channels, setChannels] = useState<Channel[]>(initialChannels ?? []);
  const [loadingChannels, setLoadingChannels] = useState(initialChannels === undefined);
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileOverlayTab>(null);

  useEffect(() => {
    if (initialChannels !== undefined) return;
    let cancelled = false;
    getChannels()
      .then((list) => {
        if (!cancelled) {
          setChannels(list.length > 0 ? list : FALLBACK_CHANNELS);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setChannels(FALLBACK_CHANNELS);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingChannels(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [initialChannels]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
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

  // ルートが変わったらスマホの検索・設定オーバーレイを閉じる
  useEffect(() => {
    void pathname;
    setMobileTab(null);
  }, [pathname]);

  // PC 幅に広がったらスマホ用オーバーレイを閉じる
  useEffect(() => {
    if (isWide) {
      setMobileTab(null);
    }
  }, [isWide]);

  // オーバーレイの開閉・切り替え時に隠れていたバーを復帰させる
  useEffect(() => {
    void mobileTab;
    resetBars();
  }, [mobileTab, resetBars]);

  const isTopRoute = pathname === "/" || pathname === "/admin";
  const showTabBar = isTopRoute || mobileTab !== null;

  const sidebar = (
    <Page
      title={
        <Link href="/" className="pechka-brand-link" onClick={() => setMobileTab(null)}>
          pechka
        </Link>
      }
    >
      <ListSection>
        <ListItem
          href="/"
          selected={pathname === "/"}
          start={<Home size={16} aria-hidden="true" />}
          title={t("nav.home")}
        />
        <ListItem
          href="/admin"
          selected={pathname === "/admin"}
          start={<SlidersHorizontal size={16} aria-hidden="true" />}
          title={t("nav.admin")}
        />
        <ListItem
          onClick={() => setSearchOpen(true)}
          htmlTitle={t("header.searchHint")}
          start={<Search size={16} aria-hidden="true" />}
          title={t("header.search")}
          end={<kbd className="nui-kbd">⌘K</kbd>}
        />
        <ListItem
          onClick={() => setSettingsOpen(true)}
          htmlTitle={t("header.settings")}
          start={<Settings size={16} aria-hidden="true" />}
          title={t("header.settings")}
        />
      </ListSection>

      <ListSection title={t("channel.label")} loading={loadingChannels}>
        {channels.map((ch) => {
          const href = `/channels/${ch.id}`;
          return (
            <ListItem
              key={ch.id}
              href={href}
              selected={pathname === href}
              start={<Tv size={16} aria-hidden="true" />}
              title={ch.name}
              subtitle={ch.id}
              chevron
            />
          );
        })}
      </ListSection>
    </Page>
  );

  const tabItems: TabBarItem[] = [
    {
      key: "home",
      label: t("nav.home"),
      icon: <Home size={20} aria-hidden="true" />,
      active: mobileTab === null && pathname === "/",
      onSelect: () => {
        setMobileTab(null);
        router.push("/");
      },
    },
    {
      key: "search",
      label: t("header.search"),
      icon: <Search size={20} aria-hidden="true" />,
      active: mobileTab === "search",
      onSelect: () => setMobileTab("search"),
    },
    {
      key: "admin",
      label: t("nav.admin"),
      icon: <SlidersHorizontal size={20} aria-hidden="true" />,
      active: mobileTab === null && pathname === "/admin",
      onSelect: () => {
        setMobileTab(null);
        router.push("/admin");
      },
    },
    {
      key: "settings",
      label: t("header.settings"),
      icon: <Settings size={20} aria-hidden="true" />,
      active: mobileTab === "settings",
      onSelect: () => setMobileTab("settings"),
    },
  ];

  return (
    <div className="nui-cockpit" data-has-tabbar={showTabBar ? "true" : "false"}>
      <SplitView responsive sidebar={sidebar} main={children} />

      {!isWide && mobileTab === "search" && (
        <div className="pechka-cockpit-mobile-overlay">
          <Page title={t("header.search")} autoHideBars>
            <Container maxWidth="md">
              <SearchPanel onSelectResult={() => setMobileTab(null)} />
            </Container>
          </Page>
        </div>
      )}

      {!isWide && mobileTab === "settings" && (
        <div className="pechka-cockpit-mobile-overlay">
          <Page title={t("settings.title")} autoHideBars>
            <SettingsPanel />
          </Page>
        </div>
      )}

      {showTabBar && <TabBar items={tabItems} className="nui-tabbar-mobile-only" autoHide />}

      <SearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
