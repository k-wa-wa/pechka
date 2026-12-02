"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { IconButton } from "./Button";

export interface TopHeaderNavItem {
  href: string;
  label: ReactNode;
}

interface TopHeaderProps {
  brand: ReactNode;
  brandHref?: string;
  navItems: TopHeaderNavItem[];
  actions?: ReactNode;
  menuLabel?: string;
}

/**
 * 案 1 (Web 型) 向けの固定上部ヘッダー。
 * ロゴ、デスクトップナビ、アクション領域、モバイル用ハンバーガードロワーを備える。
 */
export function TopHeader({
  brand,
  brandHref = "/",
  navItems,
  actions,
  menuLabel = "Menu",
}: TopHeaderProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = usePathname();
  const prevPathnameRef = useRef(pathname);

  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      setDrawerOpen(false);
    }
  }, [pathname]);

  return (
    <>
      <header className="nui-top-header">
        <div className="nui-top-header-inner">
          <Link href={brandHref} className="nui-top-header-brand">
            {brand}
          </Link>

          <nav className="nui-top-header-nav" aria-label="Primary navigation">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="nui-top-header-link"
                data-active={pathname === item.href ? "true" : "false"}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="nui-top-header-spacer" />

          {actions ? <div className="nui-top-header-actions">{actions}</div> : null}

          <IconButton
            label={menuLabel}
            className="nui-top-header-hamburger"
            aria-expanded={drawerOpen}
            icon={
              drawerOpen ? (
                <X size={20} aria-hidden="true" />
              ) : (
                <Menu size={20} aria-hidden="true" />
              )
            }
            onClick={() => setDrawerOpen((v) => !v)}
          />
        </div>
      </header>

      {drawerOpen ? (
        <nav className="nui-top-header-drawer" aria-label="Mobile navigation">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="nui-top-header-drawer-link"
              data-active={pathname === item.href ? "true" : "false"}
              onClick={() => setDrawerOpen(false)}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      ) : null}
    </>
  );
}
