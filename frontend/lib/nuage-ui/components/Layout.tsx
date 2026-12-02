"use client";

import type { CSSProperties, ReactNode } from "react";

interface ContainerProps {
  size?: "sm" | "md" | "lg" | "full";
  padding?: "none" | "sm" | "md";
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

/** ページ幅と余白を揃えるコンテナ。 */
export function Container({
  size = "lg",
  padding = "md",
  className,
  style,
  children,
}: ContainerProps) {
  return (
    <div
      className={`nui-container ${className ?? ""}`.trim()}
      data-size={size}
      data-padding={padding}
      style={style}
    >
      {children}
    </div>
  );
}

interface GridProps {
  minItemWidth?: number | string;
  gap?: "sm" | "md" | "lg";
  className?: string;
  children: ReactNode;
}

/** レスポンシブなカードグリッド。 */
export function Grid({ minItemWidth = 260, gap = "md", className, children }: GridProps) {
  const minWidth = typeof minItemWidth === "number" ? `${minItemWidth}px` : minItemWidth;
  return (
    <div
      className={`nui-grid ${className ?? ""}`.trim()}
      data-gap={gap}
      style={{ "--nui-grid-min": minWidth } as CSSProperties}
    >
      {children}
    </div>
  );
}

interface StackProps {
  direction?: "row" | "column";
  gap?: 1 | 2 | 3 | 4 | 6;
  wrap?: boolean;
  align?: CSSProperties["alignItems"];
  justify?: CSSProperties["justifyContent"];
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

/** 要素を 4px / 8px グリッドの間隔で並べるスタック。 */
export function Stack({
  direction = "column",
  gap = 3,
  wrap = false,
  align,
  justify,
  className,
  style,
  children,
}: StackProps) {
  return (
    <div
      className={`nui-stack ${className ?? ""}`.trim()}
      data-direction={direction}
      data-gap={String(gap)}
      data-wrap={wrap ? "true" : "false"}
      style={{
        alignItems: align,
        justifyContent: justify,
        ...style,
      }}
    >
      {children}
    </div>
  );
}
