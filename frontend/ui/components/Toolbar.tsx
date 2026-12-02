"use client";

import type { FocusEventHandler, ReactNode, Ref } from "react";

interface ToolbarProps {
  title?: ReactNode;
  titleAs?: "div" | "h1" | "h2";
  subtitle?: ReactNode;
  start?: ReactNode;
  end?: ReactNode;
  extra?: ReactNode;
  hidden?: boolean;
  autoHide?: boolean;
  onFocus?: FocusEventHandler<HTMLElement>;
  toolbarRef?: Ref<HTMLElement>;
}

/** 画面上のガラスのツールバーである。上端のセーフエリア (ノッチ・ステータスバー) の分だけ下げる。 */
export function Toolbar({
  title,
  titleAs = "div",
  subtitle,
  start,
  end,
  extra,
  hidden = false,
  autoHide = false,
  onFocus,
  toolbarRef,
}: ToolbarProps) {
  const TitleTag = titleAs;
  return (
    <header
      ref={toolbarRef}
      className="nui-toolbar"
      data-auto-hide={autoHide ? "true" : undefined}
      data-hidden={hidden ? "true" : "false"}
      onFocus={onFocus}
    >
      <div className="nui-toolbar-row">
        <div className="nui-toolbar-start">{start}</div>
        <div className="nui-toolbar-title">
          {title ? <TitleTag className="nui-toolbar-title-main">{title}</TitleTag> : null}
          {subtitle ? <div className="nui-toolbar-title-sub">{subtitle}</div> : null}
        </div>
        <div className="nui-toolbar-end">{end}</div>
      </div>
      {extra ? <div className="nui-toolbar-extra">{extra}</div> : null}
    </header>
  );
}
