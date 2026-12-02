"use client";

import { X } from "lucide-react";
import { type ReactNode, type RefObject, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useDialogA11y } from "@/lib/useDialogA11y";
import { IconButton } from "./Button";

export type ModalSize = "sm" | "md" | "lg";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  ariaLabel?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: ModalSize;
  dismissible?: boolean;
  closeLabel?: string;
  zIndex?: number;
  initialFocusRef?: RefObject<HTMLElement | null>;
}

/**
 * モーダルダイアログ (スマホ幅では下から出るシートになる)。
 * フォーカストラップ・最前面モーダルへのキーイベント限定・アンマウント時のフォーカス復帰を備える。
 */
export function Modal({
  open,
  onClose,
  title,
  ariaLabel,
  children,
  footer,
  size = "md",
  dismissible = true,
  closeLabel = "閉じる",
  zIndex,
  initialFocusRef,
}: ModalProps) {
  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <ModalDialog
      onClose={onClose}
      title={title}
      ariaLabel={ariaLabel}
      footer={footer}
      size={size}
      dismissible={dismissible}
      closeLabel={closeLabel}
      zIndex={zIndex}
      initialFocusRef={initialFocusRef}
    >
      {children}
    </ModalDialog>,
    document.body,
  );
}

function ModalDialog({
  onClose,
  title,
  ariaLabel,
  children,
  footer,
  size,
  dismissible,
  closeLabel,
  zIndex,
  initialFocusRef,
}: Omit<ModalProps, "open">) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y({
    dialogRef,
    onClose,
    closeDisabled: !dismissible,
    initialFocusRef,
  });

  return (
    <div
      className="nui-modal-backdrop"
      style={zIndex !== undefined ? { zIndex } : undefined}
      onClick={dismissible ? onClose : undefined}
    >
      <div
        ref={dialogRef}
        className="nui-modal"
        data-size={size}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        aria-labelledby={title && !ariaLabel ? titleId : undefined}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        {title !== undefined ? (
          <div className="nui-modal-header">
            <h2 id={titleId} className="nui-modal-title">
              {title}
            </h2>
            <IconButton
              label={closeLabel ?? "閉じる"}
              icon={<X size={18} aria-hidden="true" />}
              onClick={onClose}
              disabled={!dismissible}
            />
          </div>
        ) : null}
        <div className="nui-modal-body nui-scroll">{children}</div>
        {footer ? <div className="nui-modal-footer">{footer}</div> : null}
      </div>
    </div>
  );
}
