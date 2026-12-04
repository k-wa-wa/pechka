"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface NavigationStackState {
  stack: string[];
  index: number;
}

const BACK_PENDING_TIMEOUT_MS = 500;

/**
 * パス遷移に応じてアプリ内履歴スタックを1ステップ進める純粋関数。
 * `isBack` が true の場合はブラウザ履歴の戻る/進む（または BackButton）に追従してインデックスを移動する。
 */
export function advanceNavigationStack(
  state: NavigationStackState,
  pathname: string,
  isBack: boolean,
): NavigationStackState {
  const { stack, index } = state;
  if (stack.length === 0) {
    return { stack: [pathname], index: 0 };
  }

  if (stack[index] === pathname) {
    return state;
  }

  if (isBack) {
    if (index > 0 && stack[index - 1] === pathname) {
      return { stack, index: index - 1 };
    }
    if (index + 1 < stack.length && stack[index + 1] === pathname) {
      return { stack, index: index + 1 };
    }
    const foundBack = stack.lastIndexOf(pathname, Math.max(0, index - 1));
    if (foundBack >= 0) {
      return { stack, index: foundBack };
    }
    const nextIndex = Math.max(0, index - 1);
    const nextStack = [...stack];
    nextStack[nextIndex] = pathname;
    return { stack: nextStack, index: nextIndex };
  }

  const nextStack = stack.slice(0, index + 1);
  nextStack.push(pathname);
  return { stack: nextStack, index: nextStack.length - 1 };
}

/**
 * Next.js App Router 上でアプリ内の遷移履歴深さを追跡し、
 * NuageProvider の `canGoBack` / `onBack` と接続するためのフック。
 */
export function useNavigationHistory(pathname: string) {
  const stateRef = useRef<NavigationStackState>({ stack: [], index: 0 });
  const pendingPopRef = useRef<boolean>(false);
  const backTimerRef = useRef<number | null>(null);
  const [canGoBack, setCanGoBack] = useState(false);

  const clearBackTimer = useCallback(() => {
    if (backTimerRef.current !== null) {
      window.clearTimeout(backTimerRef.current);
      backTimerRef.current = null;
    }
  }, []);

  const markBackNavigation = useCallback(() => {
    pendingPopRef.current = true;
    clearBackTimer();
    backTimerRef.current = window.setTimeout(() => {
      pendingPopRef.current = false;
      backTimerRef.current = null;
    }, BACK_PENDING_TIMEOUT_MS);
  }, [clearBackTimer]);

  useEffect(() => {
    const handlePopState = () => {
      markBackNavigation();
    };
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      clearBackTimer();
    };
  }, [markBackNavigation, clearBackTimer]);

  useEffect(() => {
    const isBack = pendingPopRef.current;
    pendingPopRef.current = false;
    if (isBack) {
      clearBackTimer();
    }

    const next = advanceNavigationStack(stateRef.current, pathname, isBack);
    stateRef.current = next;
    setCanGoBack(next.index > 0);
  }, [pathname, clearBackTimer]);

  return { canGoBack, markBackNavigation };
}
