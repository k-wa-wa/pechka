"use client";

import type { ReactNode } from "react";
import { Badge } from "../components/Badge";
import { useOptionalScrollChrome } from "./ScrollChrome";

export interface TabBarItem {
  key: string;
  label: string;
  icon: ReactNode;
  badge?: number;
  active: boolean;
  onSelect: () => void;
}

export interface TabBarProps {
  items: TabBarItem[];
  className?: string;
  /** ScrollChromeProvider と連動してスクロール時に下へ隠すか */
  autoHide?: boolean;
  /** 表示/非表示を明示的に上書きする */
  hidden?: boolean;
}

/** 画面下のガラスのタブバーである。 */
export function TabBar({ items, className, autoHide = false, hidden }: TabBarProps) {
  const scrollChrome = useOptionalScrollChrome();
  const isHidden = hidden ?? (autoHide ? (scrollChrome?.barsHidden ?? false) : false);

  return (
    <nav
      className={`nui-tabbar ${className ?? ""}`.trim()}
      data-auto-hide={autoHide ? "true" : undefined}
      data-hidden={isHidden ? "true" : "false"}
      onFocus={() => {
        if (autoHide && isHidden) {
          scrollChrome?.setBarsHidden(false);
        }
      }}
      aria-label="タブ"
    >
      <div className="nui-tabbar-inner">
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            className="nui-tabbar-item nui-pressable"
            data-active={item.active ? "true" : "false"}
            aria-current={item.active ? "page" : undefined}
            data-tab={item.key}
            onClick={item.onSelect}
          >
            <span className="nui-tabbar-icon" aria-hidden="true">
              {item.icon}
              {item.badge ? <Badge count={item.badge} className="nui-tabbar-badge" /> : null}
            </span>
            <span className="nui-tabbar-label">{item.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
