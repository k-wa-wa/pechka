"use client";

import type {
  HTMLAttributes,
  KeyboardEvent,
  MouseEvent,
  ReactNode,
  TdHTMLAttributes,
  ThHTMLAttributes,
} from "react";

const INTERACTIVE_DESCENDANT_SELECTOR =
  'button, a, input, select, textarea, [role="button"], [role="link"]';

function isFromNestedInteractive(target: EventTarget | null, currentTarget: EventTarget): boolean {
  if (!(target instanceof Element)) return false;
  const interactive = target.closest(INTERACTIVE_DESCENDANT_SELECTOR);
  return interactive !== null && interactive !== currentTarget;
}

export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={`nui-table-wrap ${className ?? ""}`.trim()}>
      <table className="nui-table">{children}</table>
    </div>
  );
}

export function TableHead({ children }: { children: ReactNode }) {
  return <thead className="nui-table-head">{children}</thead>;
}

export function TableBody({ children }: { children: ReactNode }) {
  return <tbody className="nui-table-body">{children}</tbody>;
}

export function TableRow({
  children,
  className,
  onClick,
  onKeyDown,
  tabIndex,
  ...rest
}: HTMLAttributes<HTMLTableRowElement>) {
  const isClickable = typeof onClick === "function";

  const handleClick = (e: MouseEvent<HTMLTableRowElement>) => {
    if (!isClickable) return;
    if (isFromNestedInteractive(e.target, e.currentTarget)) return;
    onClick(e);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTableRowElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || !isClickable) return;
    if (isFromNestedInteractive(e.target, e.currentTarget)) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.currentTarget.click();
    }
  };

  return (
    <tr
      className={`nui-table-row ${className ?? ""}`.trim()}
      data-clickable={isClickable ? "true" : undefined}
      tabIndex={tabIndex ?? (isClickable ? 0 : undefined)}
      onClick={isClickable ? handleClick : undefined}
      onKeyDown={isClickable || onKeyDown ? handleKeyDown : undefined}
      {...rest}
    >
      {children}
    </tr>
  );
}

export function TableHeaderCell({
  children,
  className,
  ...rest
}: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th className={`nui-table-th ${className ?? ""}`.trim()} {...rest}>
      {children}
    </th>
  );
}

export function TableCell({
  children,
  className,
  ...rest
}: TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td className={`nui-table-td ${className ?? ""}`.trim()} {...rest}>
      {children}
    </td>
  );
}
