"use client";

import type { ReactNode } from "react";
import type { Tone } from "./Badge";

interface AlertProps {
  tone?: Tone;
  title?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** 警告・エラー・注意・成功などを示すメッセージ枠である。 */
export function Alert({ tone = "warn", title, children, className }: AlertProps) {
  const role = tone === "warn" ? "alert" : "status";
  return (
    <div className={`nui-alert ${className ?? ""}`.trim()} data-tone={tone} role={role}>
      {title ? <div className="nui-alert-title">{title}</div> : null}
      <div className="nui-alert-body">{children}</div>
    </div>
  );
}
