"use client";

import type { ReactNode } from "react";
import { Button } from "./Button";

interface PaginationProps {
  page: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  prevLabel?: string;
  nextLabel?: string;
  pageLabel?: ReactNode;
  disabled?: boolean;
  className?: string;
}

/** ページ送りコントロールである。 */
export function Pagination({
  page,
  totalPages,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  prevLabel = "前へ",
  nextLabel = "次へ",
  pageLabel = "ページ",
  disabled = false,
  className,
}: PaginationProps) {
  return (
    <div className={`nui-pagination ${className ?? ""}`.trim()}>
      <Button variant="secondary" size="sm" disabled={disabled || !hasPrev} onClick={onPrev}>
        {prevLabel}
      </Button>
      <span className="nui-pagination-label">
        {pageLabel} {page} / {totalPages}
      </span>
      <Button variant="secondary" size="sm" disabled={disabled || !hasNext} onClick={onNext}>
        {nextLabel}
      </Button>
    </div>
  );
}
