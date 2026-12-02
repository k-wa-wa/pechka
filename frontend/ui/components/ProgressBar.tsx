"use client";

import type { ReactNode } from "react";

interface ProgressBarProps {
  value: number;
  max?: number;
  label?: ReactNode;
  className?: string;
}

/** 進捗バーである。 */
export function ProgressBar({ value, max = 100, label, className }: ProgressBarProps) {
  const safeMax = max > 0 ? max : 100;
  const clamped = Math.min(safeMax, Math.max(0, value));
  const percent = Math.round((clamped / safeMax) * 100);
  return (
    <div className={`nui-progress ${className ?? ""}`.trim()}>
      <div
        className="nui-progress-track"
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={safeMax}
      >
        <div className="nui-progress-fill" style={{ width: `${percent}%` }} />
      </div>
      {label ? <span className="nui-progress-label">{label}</span> : null}
    </div>
  );
}
