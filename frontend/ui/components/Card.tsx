"use client";

import Link from "next/link";
import type { HTMLAttributes, MouseEventHandler, ReactNode } from "react";

interface CardProps extends HTMLAttributes<HTMLElement> {
  href?: string;
  interactive?: boolean;
  padding?: "none" | "sm" | "md";
  onClick?: MouseEventHandler<HTMLElement>;
  children: ReactNode;
}

/** カードである (状態とアクションの最小単位)。href または onClick を渡すと押下・遷移対応カードになる。 */
export function Card({
  href,
  interactive,
  padding = "md",
  className,
  onClick,
  children,
  ...rest
}: CardProps) {
  const isInteractive = interactive ?? Boolean(href || onClick);
  const cls = `nui-card ${isInteractive ? "nui-pressable" : ""} ${className ?? ""}`.trim();

  if (href) {
    return (
      <Link
        href={href}
        className={cls}
        data-interactive={isInteractive ? "true" : "false"}
        data-padding={padding}
        onClick={onClick as MouseEventHandler<HTMLAnchorElement> | undefined}
        {...(rest as HTMLAttributes<HTMLAnchorElement>)}
      >
        {children}
      </Link>
    );
  }

  if (onClick) {
    return (
      <div
        role="button"
        tabIndex={0}
        className={cls}
        data-interactive="true"
        data-padding={padding}
        onClick={onClick}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick(e as unknown as React.MouseEvent<HTMLElement>);
          }
        }}
        {...rest}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      className={cls}
      data-interactive={isInteractive ? "true" : "false"}
      data-padding={padding}
      {...rest}
    >
      {children}
    </div>
  );
}
