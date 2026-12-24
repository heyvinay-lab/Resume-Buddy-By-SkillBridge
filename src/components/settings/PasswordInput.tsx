"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { Eye, EyeOff } from "lucide-react";

interface PasswordInputProps {
  id?: string;
  name?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete?: "current-password" | "new-password";
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  describedBy?: string;
  errorId?: string;
  errorText?: string | null;
  minLength?: number;
  rightSlot?: React.ReactNode;
  inputClassName?: string;
  onCapsLockChange?: (capsLockActive: boolean) => void;
}

export function PasswordInput({
  id,
  name,
  label,
  value,
  onChange,
  autoComplete,
  placeholder,
  required = false,
  disabled = false,
  describedBy,
  errorId,
  errorText,
  minLength,
  rightSlot,
  inputClassName = "",
  onCapsLockChange,
}: PasswordInputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const resolvedErrorId = errorId ?? `${inputId}-error`;
  const [visible, setVisible] = useState(false);

  const combinedDescribedBy =
    [describedBy, errorText ? resolvedErrorId : undefined].filter(Boolean).join(" ") ||
    undefined;

  const handleCapsCheck = (event: KeyboardEvent<HTMLInputElement>) => {
    if (onCapsLockChange && typeof event.getModifierState === "function") {
      onCapsLockChange(event.getModifierState("CapsLock"));
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="text-xs font-semibold text-ink sm:text-[13px]"
        >
          {label}
        </label>
        {rightSlot}
      </div>
      <div className="relative flex items-center">
        <input
          id={inputId}
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={handleCapsCheck}
          onKeyUp={handleCapsCheck}
          autoComplete={autoComplete}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          minLength={minLength}
          aria-invalid={errorText ? true : undefined}
          aria-describedby={combinedDescribedBy}
          className={`min-h-12 w-full rounded-xl border bg-surface py-2.5 pr-11 pl-3.5 text-base text-ink placeholder:text-ink-muted/65 transition-[border-color,box-shadow] duration-150 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 sm:text-[15px] dark:bg-[#0F0F15] ${
            errorText
              ? "border-red-400 focus:border-red-500 focus:ring-red-500/20 dark:border-red-500/60"
              : "border-border focus:border-accent focus:ring-accent/20 dark:border-white/[0.12] dark:focus:border-emerald-400"
          } ${inputClassName}`}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          disabled={disabled}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          title={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="absolute right-1 inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 sm:right-1.5 sm:h-9 sm:w-9 dark:hover:bg-white/[0.06]"
        >
          {visible ? (
            <EyeOff aria-hidden="true" className="h-4 w-4" />
          ) : (
            <Eye aria-hidden="true" className="h-4 w-4" />
          )}
        </button>
      </div>
      {errorText ? (
        <p
          id={resolvedErrorId}
          role="alert"
          className="text-xs font-medium text-red-700 dark:text-red-300"
        >
          {errorText}
        </p>
      ) : null}
    </div>
  );
}
