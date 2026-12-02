"use client";

import type { ReactNode, TdHTMLAttributes, ThHTMLAttributes } from "react";

/** 横スクロール可能な枠線付きテーブルコンテナ。 */
export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={`nui-table-wrap ${className ?? ""}`.trim()}>
      <table className="nui-table">{children}</table>
    </div>
  );
}

export function TableHead({ children }: { children: ReactNode }) {
  return (
    <thead>
      <tr className="nui-table-head-row">{children}</tr>
    </thead>
  );
}

export function TableBody({ children }: { children: ReactNode }) {
  return <tbody>{children}</tbody>;
}

export function TableRow({ children, className }: { children: ReactNode; className?: string }) {
  return <tr className={`nui-table-row ${className ?? ""}`.trim()}>{children}</tr>;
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

export function TableEmpty({ colSpan, children }: { colSpan: number; children: ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="nui-table-empty">
        {children}
      </td>
    </tr>
  );
}
