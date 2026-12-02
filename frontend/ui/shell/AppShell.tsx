"use client";

import type { ReactNode } from "react";
import { NavigationHistoryProvider } from "../navigation/NavigationHistory";
import { useDocumentScrollLock } from "./useDocumentScrollLock";
import { useViewportFix } from "./useViewportFix";

interface AppShellProps {
  children: ReactNode;
}

/**
 * アプリの外枠である。iPhone の PWA で次をまとめて手当てする。
 * - 画面全体を動かさない (html/body の固定と、スクロールできない場所のタッチを止める)
 * - キーボードが開いている間は、見えている高さに合わせる
 */
export function AppShell({ children }: AppShellProps) {
  useViewportFix();
  useDocumentScrollLock();
  return (
    <NavigationHistoryProvider>
      <div className="nui-app">{children}</div>
    </NavigationHistoryProvider>
  );
}
