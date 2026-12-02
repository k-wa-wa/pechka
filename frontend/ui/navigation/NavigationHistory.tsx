"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

interface NavigationHistoryValue {
  canGoBack: boolean;
  markBackNavigation: () => void;
}

const NavigationHistoryContext = createContext<NavigationHistoryValue>({
  canGoBack: false,
  markBackNavigation: () => {},
});

/** Next.js App Router 上でアプリ内の履歴深さを追跡し、BackButton の戻れる判定に使う。 */
export function NavigationHistoryProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const stackRef = useRef<string[]>([]);
  const indexRef = useRef<number>(0);
  const pendingPopRef = useRef<boolean>(false);
  const backTimerRef = useRef<number | null>(null);
  const [canGoBack, setCanGoBack] = useState(false);

  const markBackNavigation = useCallback(() => {
    pendingPopRef.current = true;
    if (backTimerRef.current !== null) {
      window.clearTimeout(backTimerRef.current);
    }
    backTimerRef.current = window.setTimeout(() => {
      pendingPopRef.current = false;
      backTimerRef.current = null;
    }, 500);
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      pendingPopRef.current = true;
    };
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      if (backTimerRef.current !== null) {
        window.clearTimeout(backTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const stack = stackRef.current;
    if (stack.length === 0) {
      stackRef.current = [pathname];
      indexRef.current = 0;
      setCanGoBack(false);
      return;
    }

    const currentIdx = indexRef.current;
    if (stack[currentIdx] === pathname) {
      pendingPopRef.current = false;
      return;
    }

    if (pendingPopRef.current) {
      pendingPopRef.current = false;
      if (backTimerRef.current !== null) {
        window.clearTimeout(backTimerRef.current);
        backTimerRef.current = null;
      }

      if (currentIdx > 0 && stack[currentIdx - 1] === pathname) {
        indexRef.current = currentIdx - 1;
      } else if (currentIdx + 1 < stack.length && stack[currentIdx + 1] === pathname) {
        indexRef.current = currentIdx + 1;
      } else {
        const foundBack = stack.lastIndexOf(pathname, Math.max(0, currentIdx - 1));
        if (foundBack >= 0) {
          indexRef.current = foundBack;
        } else {
          indexRef.current = Math.max(0, currentIdx - 1);
          stackRef.current[indexRef.current] = pathname;
        }
      }
      setCanGoBack(indexRef.current > 0);
      return;
    }

    const nextStack = stack.slice(0, currentIdx + 1);
    nextStack.push(pathname);
    stackRef.current = nextStack;
    indexRef.current = nextStack.length - 1;
    setCanGoBack(indexRef.current > 0);
  }, [pathname]);

  return (
    <NavigationHistoryContext.Provider value={{ canGoBack, markBackNavigation }}>
      {children}
    </NavigationHistoryContext.Provider>
  );
}

export function useNavigationHistory(): NavigationHistoryValue {
  return useContext(NavigationHistoryContext);
}
