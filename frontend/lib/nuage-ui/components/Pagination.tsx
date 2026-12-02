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
  disabled?: boolean;
  prevLabel?: ReactNode;
  nextLabel?: ReactNode;
  pageLabel?: ReactNode;
}

/** 前へ・次へボタンと現在ページ表示を備えたページネーション。 */
export function Pagination({
  page,
  totalPages,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  disabled = false,
  prevLabel = "前へ",
  nextLabel = "次へ",
  pageLabel = "ページ",
}: PaginationProps) {
  return (
    <nav className="nui-pagination" aria-label="Pagination">
      <Button variant="outline" size="sm" onClick={onPrev} disabled={disabled || !hasPrev}>
        {prevLabel}
      </Button>
      <span className="nui-pagination-label">
        {pageLabel} {page} / {totalPages}
      </span>
      <Button variant="outline" size="sm" onClick={onNext} disabled={disabled || !hasNext}>
        {nextLabel}
      </Button>
    </nav>
  );
}
