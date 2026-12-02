"use client";

import type { ReactNode } from "react";
import type { Tone } from "./Badge";

interface ProgressBarProps {
  value: number;
  label?: ReactNode;
  className?: string;
}

/** 進捗率 (0〜100) を示すバー。 */
export function ProgressBar({ value, label, className }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className={`nui-progress ${className ?? ""}`.trim()}>
      <div
        className="nui-progress-track"
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="nui-progress-fill" style={{ width: `${clamped}%` }} />
      </div>
      {label ? <span className="nui-progress-label">{label}</span> : null}
    </div>
  );
}

interface AlertProps {
  tone?: Exclude<Tone, "accent-subtle">;
  className?: string;
  children: ReactNode;
}

/** エラーや注意喚起を表示するインラインアラート。 */
export function Alert({ tone = "warn", className, children }: AlertProps) {
  return (
    <div
      className={`nui-alert ${className ?? ""}`.trim()}
      data-tone={tone}
      role={tone === "warn" ? "alert" : "status"}
    >
      {children}
    </div>
  );
}
