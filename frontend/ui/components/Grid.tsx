"use client";

import type { CSSProperties, ReactNode } from "react";

interface ContainerProps {
  maxWidth?: "sm" | "md" | "lg" | "full";
  children: ReactNode;
  className?: string;
}

/** ページ本文の幅と余白を整えるコンテナである。 */
export function Container({ maxWidth = "lg", children, className }: ContainerProps) {
  return (
    <div className={`nui-container ${className ?? ""}`.trim()} data-max={maxWidth}>
      {children}
    </div>
  );
}

interface GridProps {
  minColWidth?: number;
  gap?: "sm" | "md" | "lg";
  children: ReactNode;
  className?: string;
}

/** カード等のレスポンシブグリッド配置プリミティブである。 */
export function Grid({ minColWidth = 260, gap = "md", children, className }: GridProps) {
  const style = { "--nui-grid-min": `${minColWidth}px` } as CSSProperties;
  return (
    <div className={`nui-grid ${className ?? ""}`.trim()} data-gap={gap} style={style}>
      {children}
    </div>
  );
}

interface StackProps {
  direction?: "row" | "column";
  gap?: "xs" | "sm" | "md" | "lg";
  align?: "start" | "center" | "end" | "stretch";
  justify?: "start" | "center" | "end" | "between";
  wrap?: boolean;
  children: ReactNode;
  className?: string;
}

/** 要素を 4px / 8px グリッドに沿って並べる配置プリミティブである。 */
export function Stack({
  direction = "column",
  gap = "md",
  align = "stretch",
  justify = "start",
  wrap = false,
  children,
  className,
}: StackProps) {
  return (
    <div
      className={`nui-stack-layout ${className ?? ""}`.trim()}
      data-dir={direction}
      data-gap={gap}
      data-align={align}
      data-justify={justify}
      data-wrap={wrap ? "true" : "false"}
    >
      {children}
    </div>
  );
}
