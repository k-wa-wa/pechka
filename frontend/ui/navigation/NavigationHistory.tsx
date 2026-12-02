"use client";

import { usePathname } from "next/navigation";
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react";

interface NavigationHistoryValue {
  canGoBack: boolean;
}

const NavigationHistoryContext = createContext<NavigationHistoryValue>({ canGoBack: false });

/** Next.js App Router 上でアプリ内遷移が発生したかを追跡し、BackButton の戻れる判定に使う。 */
export function NavigationHistoryProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const initialRef = useRef<string | null>(null);
  const [hasNavigated, setHasNavigated] = useState(false);

  useEffect(() => {
    if (initialRef.current === null) {
      initialRef.current = pathname;
      return;
    }
    if (pathname !== initialRef.current) {
      setHasNavigated(true);
    }
  }, [pathname]);

  return (
    <NavigationHistoryContext.Provider value={{ canGoBack: hasNavigated }}>
      {children}
    </NavigationHistoryContext.Provider>
  );
}

export function useNavigationHistory(): NavigationHistoryValue {
  return useContext(NavigationHistoryContext);
}
