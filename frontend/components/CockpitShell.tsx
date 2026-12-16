"use client";

import {
  AppShell,
  Container,
  ListItem,
  ListSection,
  type NuageLinkProps,
  NuageProvider,
  Page,
  ScrollChromeProvider,
  SplitView,
  TabBar,
  type TabBarItem,
  ToastProvider,
  useIsWide,
  useScrollChrome,
} from "@nuage/ui";
import { Home, Search, Settings, SlidersHorizontal, Tv } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { getChannels } from "@/lib/api";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useT } from "@/lib/i18n/useT";
import { useNavigationHistory } from "@/lib/navigationHistory";
import type { Channel } from "@/lib/types";
import SearchModal from "./SearchModal";
import SearchPanel from "./SearchPanel";
import SettingsModal from "./SettingsModal";
import SettingsPanel from "./SettingsPanel";

// API 通信に失敗した場合の最低限のナビゲーション維持用フォールバック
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

function NuageNextLink({ href, ...rest }: NuageLinkProps) {
  return <Link href={href} {...rest} />;
}

/**
 * 案 2（PWA コックピット型）の外枠。
 * - NuageProvider / AppShell / ScrollChromeProvider / ToastProvider をアプリ入口で統合する。
 * - PC・タブレット幅: SplitView で左サイドバーにナビ＋チャンネル一覧を常駐し、右にページを表示。
 * - スマホ幅: 下部フローティング TabBar（ホーム / 検索 / 管理 / 設定）を出し、下層画面では隠す。
 */
export default function CockpitShell(props: CockpitShellProps) {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const { uiLabels } = useLanguage();
  const { canGoBack, markBackNavigation } = useNavigationHistory(pathname);

  const handleBack = useCallback(() => {
    markBackNavigation();
    router.back();
  }, [markBackNavigation, router]);

  const handleNavigate = useCallback(
    (href: string) => {
      router.push(href);
    },
    [router],
  );

  return (
    <NuageProvider
      Link={NuageNextLink}
      pathname={pathname}
      canGoBack={canGoBack}
      onBack={handleBack}
      onNavigate={handleNavigate}
    >
      <AppShell labels={uiLabels}>
        <ScrollChromeProvider pathname={pathname}>
          <ToastProvider>
            <CockpitShellInner {...props} />
          </ToastProvider>
        </ScrollChromeProvider>
      </AppShell>
    </NuageProvider>
  );
}

function CockpitShellInner({ children, initialChannels }: CockpitShellProps) {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const isWide = useIsWide();
  const t = useT();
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
          // 正常応答が空配列のときはそのまま 0 件として扱う（フォールバックは通信エラー時のみ）
          setChannels(list);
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

  // ルート変更を検知してスマホ用オーバーレイを閉じる（依存配列トリガーのため biome 未使用警告回避として void 参照）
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

  // オーバーレイの開閉・切り替え時に隠れていたバーを復帰させる（依存配列トリガーとして void 参照）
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
          title={t("nav.homeLabel")}
        />
        <ListItem
          href="/admin"
          selected={pathname === "/admin"}
          start={<SlidersHorizontal size={16} aria-hidden="true" />}
          title={t("nav.adminLabel")}
        />
        <ListItem
          onClick={() => setSearchOpen(true)}
          htmlTitle={t("nav.searchAriaLabel")}
          start={<Search size={16} aria-hidden="true" />}
          title={t("nav.searchLabel")}
          end={<kbd className="nui-kbd">⌘K</kbd>}
        />
        <ListItem
          onClick={() => setSettingsOpen(true)}
          htmlTitle={t("nav.settingsLabel")}
          start={<Settings size={16} aria-hidden="true" />}
          title={t("nav.settingsLabel")}
        />
      </ListSection>

      <ListSection title={t("nav.channels.title")} loading={loadingChannels}>
        {!loadingChannels && channels.length === 0 ? (
          <ListItem title={t("nav.channels.empty")} disabled />
        ) : (
          channels.map((ch) => {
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
          })
        )}
      </ListSection>
    </Page>
  );

  const tabItems: TabBarItem[] = [
    {
      key: "home",
      label: t("nav.homeLabel"),
      icon: <Home size={20} aria-hidden="true" />,
      active: mobileTab === null && pathname === "/",
      onSelect: () => {
        if (pathname === "/") {
          setMobileTab(null);
          return;
        }
        router.push("/");
      },
    },
    {
      key: "search",
      label: t("nav.searchLabel"),
      icon: <Search size={20} aria-hidden="true" />,
      active: mobileTab === "search",
      onSelect: () => setMobileTab("search"),
    },
    {
      key: "admin",
      label: t("nav.adminLabel"),
      icon: <SlidersHorizontal size={20} aria-hidden="true" />,
      active: mobileTab === null && pathname === "/admin",
      onSelect: () => {
        if (pathname === "/admin") {
          setMobileTab(null);
          return;
        }
        router.push("/admin");
      },
    },
    {
      key: "settings",
      label: t("nav.settingsLabel"),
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
          <Page title={t("search.title")} autoHideBars>
            <Container maxWidth="md">
              <SearchPanel />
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
