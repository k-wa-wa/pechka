"use client";

import type { ReactNode } from "react";

/** 未読数などの数のバッジ。0 以下なら出さない。99 を超えたら 99+。 */
export function Badge({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span className={`nui-badge ${className ?? ""}`.trim()} aria-label={`${count} 件`}>
      {count > 99 ? "99+" : count}
    </span>
  );
}

export type Tone = "neutral" | "accent" | "accent-subtle" | "success" | "warn" | "blocked";

interface ChipProps {
  tone?: Tone;
  pill?: boolean;
  className?: string;
  children: ReactNode;
}

/** 状態やラベルを表す小さなチップ。 */
export function Chip({ tone = "neutral", pill = false, className, children }: ChipProps) {
  return (
    <span
      className={`nui-chip ${className ?? ""}`.trim()}
      data-tone={tone}
      data-pill={pill ? "true" : "false"}
    >
      {children}
    </span>
  );
}
