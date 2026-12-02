"use client";

import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useNavigationHistory } from "./NavigationHistory";

interface BackButtonProps {
  label?: string;
  /** アプリ内履歴が無い場合（直接URLを開いた等）に戻る先 */
  fallbackHref?: string;
  onClick?: () => void;
}

/** 積まれた画面や下層画面の左上に置く「戻る」。履歴も fallbackHref も無いときは出さない。 */
export function BackButton({ label = "戻る", fallbackHref, onClick }: BackButtonProps) {
  const router = useRouter();
  const { canGoBack, markBackNavigation } = useNavigationHistory();

  if (!onClick && !canGoBack && !fallbackHref) {
    return null;
  }

  const handleClick = () => {
    if (onClick) {
      onClick();
      return;
    }
    if (canGoBack) {
      markBackNavigation();
      router.back();
      return;
    }
    if (fallbackHref) {
      router.push(fallbackHref);
    }
  };

  return (
    <button
      type="button"
      className="nui-icon-button nui-back-button nui-pressable"
      aria-label={label}
      title={label}
      onClick={handleClick}
    >
      <ChevronLeft size={24} strokeWidth={2} aria-hidden="true" />
    </button>
  );
}
