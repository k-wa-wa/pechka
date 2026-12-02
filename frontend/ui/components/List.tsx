"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Skeleton } from "./Skeleton";
import { Spinner } from "./Spinner";

/** 見出しの付いた、角の丸いひとまとまりのリストである。 */
export function ListSection({
  title,
  footer,
  loading = false,
  children,
  className,
}: {
  title?: ReactNode;
  footer?: ReactNode;
  loading?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`nui-list-section ${className ?? ""}`.trim()}
      aria-busy={loading || undefined}
    >
      {title || loading ? (
        <div className="nui-list-header">
          {title ? <h2 className="nui-list-title">{title}</h2> : null}
          {loading ? <Spinner size={12} /> : null}
        </div>
      ) : null}
      <div className="nui-list" role="list">
        {children}
      </div>
      {footer ? <p className="nui-list-footer">{footer}</p> : null}
    </section>
  );
}

interface ListItemProps {
  title?: ReactNode;
  subtitle?: ReactNode;
  start?: ReactNode;
  end?: ReactNode;
  /** 右端に「>」を出す (押すと別の画面へ移る項目) */
  chevron?: boolean;
  /** 移り先 (Next.js Link になる) */
  href?: string;
  /** react-router 互換の移り先エイリアス */
  to?: string;
  onClick?: () => void;
  disabled?: boolean;
  /** 値部分やタイトルの未取得状態・処理中を示す */
  loading?: boolean;
  /** 未読などで強調する */
  emphasized?: boolean;
  selected?: boolean;
  htmlTitle?: string;
  className?: string;
}

/** リストの 1 行である。role="listitem" で包み、中の link/button の支援技術上のロールを保持する。 */
export function ListItem({
  title,
  subtitle,
  start,
  end,
  chevron,
  href,
  to,
  onClick,
  disabled = false,
  loading = false,
  emphasized,
  selected,
  htmlTitle,
  className,
}: ListItemProps) {
  const dest = href ?? to;
  const endContent = loading ? (
    end !== undefined ? (
      <Skeleton width={48} height={14} />
    ) : onClick ? (
      <Spinner size={14} />
    ) : null
  ) : (
    end
  );
  const titleContent =
    title !== undefined && title !== null && title !== "" ? (
      title
    ) : loading ? (
      <Skeleton width="60%" height={14} />
    ) : null;
  const inner = (
    <>
      {start ? <span className="nui-list-item-start">{start}</span> : null}
      <span className="nui-list-item-body">
        <span className="nui-list-item-title">{titleContent}</span>
        {subtitle ? <span className="nui-list-item-subtitle">{subtitle}</span> : null}
      </span>
      {endContent ? <span className="nui-list-item-end">{endContent}</span> : null}
      {chevron ? (
        <ChevronRight className="nui-list-item-chevron" size={16} aria-hidden="true" />
      ) : null}
    </>
  );
  const interactive = Boolean((dest || onClick) && !disabled);
  const itemProps = {
    className: `nui-list-item ${interactive ? "nui-pressable" : ""} ${className ?? ""}`.trim(),
    "data-emphasized": emphasized ? "true" : "false",
    "data-selected": selected ? "true" : "false",
    "data-loading": loading ? "true" : "false",
    "aria-busy": loading || undefined,
    title: htmlTitle,
  };

  let control: ReactNode;
  if (dest && !disabled) {
    control = (
      <Link
        href={dest}
        onClick={onClick}
        {...itemProps}
        aria-current={selected ? "page" : undefined}
      >
        {inner}
      </Link>
    );
  } else if (onClick) {
    control = (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || loading}
        aria-pressed={selected !== undefined ? selected : undefined}
        {...itemProps}
      >
        {inner}
      </button>
    );
  } else {
    control = <div {...itemProps}>{inner}</div>;
  }

  return (
    <div className="nui-list-row" role="listitem">
      {control}
    </div>
  );
}
