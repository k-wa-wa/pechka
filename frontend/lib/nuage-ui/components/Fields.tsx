"use client";

import { Search, X } from "lucide-react";
import {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
} from "react";

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: ReactNode;
  error?: string | null;
}

/** 1 行の入力欄。スマホでは 16px 以上 (iOS の拡大を防ぐ)。 */
export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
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
        className="nui-input"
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

interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: ReactNode;
  error?: string | null;
  /** 入力に合わせて伸びる最大の行数（指定時のみ自動伸長する） */
  maxRows?: number;
}

/** 複数行の入力欄。label / error に対応し、maxRows 指定時は入力に合わせて伸びる。 */
export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  { label, hint, error, maxRows, id, value, className, rows = 3, onChange, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const innerRef = useRef<HTMLTextAreaElement | null>(null);

  const resize = useCallback(() => {
    if (maxRows === undefined) return;
    const el = innerRef.current;
    if (!el) return;
    el.style.height = "auto";
    const style = window.getComputedStyle(el);
    const line = Number.parseFloat(style.lineHeight) || 20;
    const pad = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom);
    const max = line * maxRows + pad;
    el.style.height = `${Math.min(el.scrollHeight, max)}px`;
    el.style.overflowY = el.scrollHeight > max ? "auto" : "hidden";
  }, [maxRows]);

  useLayoutEffect(() => {
    resize();
  }, [resize]);

  const textarea = (
    <textarea
      ref={(el) => {
        innerRef.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      }}
      id={inputId}
      rows={rows}
      value={value}
      onChange={(e) => {
        resize();
        onChange?.(e);
      }}
      aria-invalid={error ? true : undefined}
      className={`nui-input nui-textarea ${!label && className ? className : ""}`.trim()}
      {...rest}
    />
  );

  if (!label && !hint && !error) {
    return textarea;
  }

  return (
    <div className={`nui-field ${className ?? ""}`.trim()} data-invalid={error ? "true" : "false"}>
      {label ? (
        <label className="nui-field-label" htmlFor={inputId}>
          {label}
        </label>
      ) : null}
      {textarea}
      {hint ? <span className="nui-field-hint">{hint}</span> : null}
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

/** 検索欄。中身があれば右に消すボタンを出す。 */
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
  hint?: ReactNode;
  error?: string | null;
  options?: SelectOption[];
  inline?: boolean;
  fullWidth?: boolean;
}

/** セレクト入力欄。label / error / inline 配置に対応する。 */
export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(function SelectField(
  {
    label,
    hint,
    error,
    options,
    inline = false,
    fullWidth = true,
    id,
    className,
    children,
    ...rest
  },
  ref,
) {
  const autoId = useId();
  const selectId = id ?? autoId;

  return (
    <div
      className={`nui-field ${className ?? ""}`.trim()}
      data-inline={inline ? "true" : "false"}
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
        data-full-width={fullWidth ? "true" : "false"}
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
      {hint ? <span className="nui-field-hint">{hint}</span> : null}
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

/** ファイル選択入力欄。label / hint / error に対応する。 */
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
        className="nui-input"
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
