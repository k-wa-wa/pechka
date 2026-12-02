"use client";

import Link from "next/link";
import type { HTMLAttributes, ReactNode } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  href?: string;
  interactive?: boolean;
  padding?: "none" | "sm" | "md";
  children: ReactNode;
}

/** カード (状態とアクションの最小単位)。href または interactive 指定時は押下フィードバックを持つ。 */
export function Card({
  href,
  interactive = false,
  padding = "md",
  className,
  children,
  onClick,
  ...rest
}: CardProps) {
  const isInteractive = Boolean(href || onClick || interactive);
  const classes = `nui-card ${className ?? ""}`.trim();

  if (href) {
    return (
      <Link
        href={href}
        className={classes}
        data-padding={padding}
        data-interactive={isInteractive ? "true" : "false"}
      >
        {children}
      </Link>
    );
  }

  return (
    <div
      className={classes}
      data-padding={padding}
      data-interactive={isInteractive ? "true" : "false"}
      onClick={onClick}
      {...rest}
    >
      {children}
    </div>
  );
}
