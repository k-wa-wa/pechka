"use client";

import { Search, X } from "lucide-react";
import {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  useId,
  useLayoutEffect,
  useRef,
} from "react";

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string | null;
}

/** 1 行の入力欄である。スマホでは 16px 以上 (iOS の拡大を防ぐ)。 */
export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, error, id, className, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div className={`nui-field ${className ?? ""}`.trim()} data-invalid={error ? "true" : "false"}>
      {label ? (
        <label className="nui-field-label" htmlFor={inputId}>
          {label}
        </label>
      ) : null}
      <input
        ref={ref}
        id={inputId}
        className="nui-input"
        aria-invalid={error ? true : undefined}
        {...rest}
      />
      {error ? (
        <p className="nui-field-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
});

interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string | null;
  /** 入力に合わせて伸びる最大の行数 */
  maxRows?: number;
  /** 自動伸縮するか (既定 true) */
  autoResize?: boolean;
}

function resizeTextarea(el: HTMLTextAreaElement | null, maxRows: number, autoResize: boolean) {
  if (!autoResize || !el) return;
  el.style.height = "auto";
  const style = window.getComputedStyle(el);
  const line = parseFloat(style.lineHeight) || 20;
  const pad = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
  const max = line * maxRows + pad;
  el.style.height = `${Math.min(el.scrollHeight, max)}px`;
  el.style.overflowY = el.scrollHeight > max ? "auto" : "hidden";
}

/** 入力に合わせて高さが伸びる、複数行の入力欄である。label・error にも対応する。 */
export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  {
    label,
    error,
    id,
    maxRows = 6,
    autoResize = true,
    value,
    className,
    rows = 2,
    onInput,
    ...rest
  },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const innerRef = useRef<HTMLTextAreaElement | null>(null);

  useLayoutEffect(() => {
    void value;
    resizeTextarea(innerRef.current, maxRows, autoResize);
  }, [value, maxRows, autoResize]);

  const textareaEl = (
    <textarea
      ref={(el) => {
        innerRef.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      }}
      id={inputId}
      rows={rows}
      value={value}
      aria-invalid={error ? true : undefined}
      className={`nui-input nui-textarea ${!label && className ? className : ""}`.trim()}
      onInput={(e) => {
        resizeTextarea(e.currentTarget, maxRows, autoResize);
        onInput?.(e);
      }}
      {...rest}
    />
  );

  if (!label && !error) {
    return textareaEl;
  }

  return (
    <div className={`nui-field ${className ?? ""}`.trim()} data-invalid={error ? "true" : "false"}>
      {label ? (
        <label className="nui-field-label" htmlFor={inputId}>
          {label}
        </label>
      ) : null}
      {textareaEl}
      {error ? (
        <p className="nui-field-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
});

interface SearchFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> {
  value: string;
  onChange: (value: string) => void;
  clearLabel?: string;
}

/** 検索欄である。中身があれば右に消すボタンを出す。 */
export const SearchField = forwardRef<HTMLInputElement, SearchFieldProps>(function SearchField(
  { value, onChange, placeholder = "検索", clearLabel = "消す", className, ...rest },
  ref,
) {
  return (
    <div className={`nui-search ${className ?? ""}`.trim()}>
      <Search size={16} className="nui-search-icon" aria-hidden="true" />
      <input
        ref={ref}
        type="search"
        className="nui-input nui-search-input"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => onChange(e.target.value)}
        {...rest}
      />
      {value ? (
        <button
          type="button"
          className="nui-search-clear nui-pressable"
          aria-label={clearLabel}
          onClick={() => onChange("")}
        >
          <X size={14} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
});

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string | null;
  options?: SelectOption[];
  inline?: boolean;
}

/** 選択欄 (select) である。スマホでは 16px 以上 (iOS の拡大を防ぐ)。 */
export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(function SelectField(
  { label, error, options, children, id, inline = false, className, ...rest },
  ref,
) {
  const autoId = useId();
  const selectId = id ?? autoId;
  return (
    <div
      className={`nui-field ${inline ? "nui-field-inline" : ""} ${className ?? ""}`.trim()}
      data-invalid={error ? "true" : "false"}
    >
      {label ? (
        <label className="nui-field-label" htmlFor={selectId}>
          {label}
        </label>
      ) : null}
      <select
        ref={ref}
        id={selectId}
        className="nui-input nui-select"
        aria-invalid={error ? true : undefined}
        {...rest}
      >
        {options
          ? options.map((opt) => (
              <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                {opt.label}
              </option>
            ))
          : children}
      </select>
      {error ? (
        <p className="nui-field-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
});

interface FileFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label?: string;
  hint?: ReactNode;
  error?: string | null;
}

/** ファイル選択欄である。 */
export const FileField = forwardRef<HTMLInputElement, FileFieldProps>(function FileField(
  { label, hint, error, id, className, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div className={`nui-field ${className ?? ""}`.trim()} data-invalid={error ? "true" : "false"}>
      {label ? (
        <label className="nui-field-label" htmlFor={inputId}>
          {label}
        </label>
      ) : null}
      <input
        ref={ref}
        id={inputId}
        type="file"
        className="nui-input nui-file-input"
        aria-invalid={error ? true : undefined}
        {...rest}
      />
      {hint ? <span className="nui-field-hint">{hint}</span> : null}
      {error ? (
        <p className="nui-field-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
});
