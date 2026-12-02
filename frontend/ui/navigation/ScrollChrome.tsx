"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export const HIDE_SCROLL_DELTA = 16;
export const SHOW_SCROLL_DELTA = 16;
export const MIN_HIDE_SCROLL_TOP = 48;
export const TOP_SHOW_THRESHOLD = 8;

export interface AutoHideScrollState {
  lastScrollTop: number;
  anchorTop: number;
  direction: "up" | "down" | null;
  hidden: boolean;
}

export interface AutoHideScrollMetrics {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
  minHideScrollTop?: number;
}

export const INITIAL_AUTO_HIDE_SCROLL_STATE: AutoHideScrollState = {
  lastScrollTop: 0,
  anchorTop: 0,
  direction: null,
  hidden: false,
};

/**
 * スクロール位置と移動方向から、ツールバー・タブバーを隠すべきかを判定する純粋関数。
 * iOS Safari の最上部・最下部バウンス跳ね返りでチラつかないよう端付近をガードする。
 */
export function evaluateAutoHideScroll(
  prev: AutoHideScrollState,
  metrics: AutoHideScrollMetrics,
): AutoHideScrollState {
  const maxScrollTop = Math.max(0, metrics.scrollHeight - metrics.clientHeight);
  const minHideScrollTop = Math.max(MIN_HIDE_SCROLL_TOP, metrics.minHideScrollTop ?? 0);

  if (maxScrollTop <= 0 || metrics.scrollTop <= 0) {
    return INITIAL_AUTO_HIDE_SCROLL_STATE;
  }

  const clampedTop = Math.min(Math.max(0, metrics.scrollTop), maxScrollTop);
  const delta = clampedTop - prev.lastScrollTop;
  if (delta === 0) return prev;

  const nextDirection: "up" | "down" = delta > 0 ? "down" : "up";

  if (clampedTop <= TOP_SHOW_THRESHOLD) {
    return {
      lastScrollTop: clampedTop,
      anchorTop: clampedTop,
      direction: nextDirection,
      hidden: false,
    };
  }

  const anchorTop = prev.direction !== nextDirection ? prev.lastScrollTop : prev.anchorTop;

  if (nextDirection === "down") {
    if (clampedTop < minHideScrollTop) {
      return {
        lastScrollTop: clampedTop,
        anchorTop: clampedTop,
        direction: "down",
        hidden: false,
      };
    }

    const shouldHide = prev.hidden || clampedTop - anchorTop >= HIDE_SCROLL_DELTA;
    return {
      lastScrollTop: clampedTop,
      anchorTop,
      direction: "down",
      hidden: shouldHide,
    };
  }

  const shouldShow = !prev.hidden || anchorTop - clampedTop >= SHOW_SCROLL_DELTA;
  return {
    lastScrollTop: clampedTop,
    anchorTop,
    direction: "up",
    hidden: !shouldShow,
  };
}

export interface ScrollChromeContextValue {
  /** スクロール連動で上下のナビゲーションクロームが隠れているか */
  barsHidden: boolean;
  /** バーの表示/非表示を明示的に設定する */
  setBarsHidden: (hidden: boolean) => void;
  /** バーを強制的に再表示する */
  resetBars: () => void;
}

const ScrollChromeContext = createContext<ScrollChromeContextValue | null>(null);

const FALLBACK_SCROLL_CHROME: ScrollChromeContextValue = {
  barsHidden: false,
  setBarsHidden: () => {},
  resetBars: () => {},
};

/**
 * ページ内スクロールに連動して Toolbar と TabBar を収納・復帰させるためのコンテキスト。
 * ルート遷移（pathname 変化）時に自動でバーを再表示する。
 */
export function ScrollChromeProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const [barsHidden, setBarsHidden] = useState(false);

  useEffect(() => {
    void pathname;
    setBarsHidden(false);
  }, [pathname]);

  const resetBars = useCallback(() => {
    setBarsHidden(false);
  }, []);

  const value = useMemo(
    () => ({
      barsHidden,
      setBarsHidden,
      resetBars,
    }),
    [barsHidden, resetBars],
  );

  return <ScrollChromeContext.Provider value={value}>{children}</ScrollChromeContext.Provider>;
}

/** Provider が存在する場合はコンテキストを返し、存在しない場合は null を返す。 */
export function useOptionalScrollChrome(): ScrollChromeContextValue | null {
  return useContext(ScrollChromeContext);
}

/** 現在の ScrollChrome コンテキストを取得する（Provider 外では常に表示状態のダミーを返す）。 */
export function useScrollChrome(): ScrollChromeContextValue {
  return useContext(ScrollChromeContext) ?? FALLBACK_SCROLL_CHROME;
}
