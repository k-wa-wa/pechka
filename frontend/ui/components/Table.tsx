"use client";

import type { HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from "react";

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

export function TableRow({ children, className, ...rest }: HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr className={`nui-table-row ${className ?? ""}`.trim()} {...rest}>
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
