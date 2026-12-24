"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import type { SpacingMode } from "@/types/resume";

export interface FitModeOption {
  value: SpacingMode;
  label: string;
  mobileLabel: string;
  description: string;
}

export const PREVIEW_FIT_MODE_OPTIONS: FitModeOption[] = [
  {
    value: "auto",
    label: "Auto Fit",
    mobileLabel: "Auto Fit",
    description: "Balances spacing and font scale for 90–100% A4/Letter utilization",
  },
  {
    value: "compact",
    label: "Compact",
    mobileLabel: "Compact",
    description: "Prioritizes tighter vertical density to reduce page count",
  },
  {
    value: "standard",
    label: "Manual",
    mobileLabel: "Manual",
    description: "Unlocks font size, line height, margins, accent, and gap sliders",
  },
];

interface FitModeSelectorProps {
  value: SpacingMode;
  onChange: (mode: SpacingMode) => void;
  variant?: "segmented" | "dropdown";
  onManualSelected?: () => void;
}

export function FitModeSelector({
  value,
  onChange,
  variant = "segmented",
  onManualSelected,
}: FitModeSelectorProps) {
  const prefersReducedMotion = useReducedMotion();
  const [menuOpen, setMenuOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const activeOption =
    PREVIEW_FIT_MODE_OPTIONS.find((item) => item.value === value) ??
    PREVIEW_FIT_MODE_OPTIONS[0];

  const handleSelect = (mode: SpacingMode) => {
    onChange(mode);
    if (mode === "standard") {
      onManualSelected?.();
    }
  };

  if (variant === "dropdown") {
    return (
      <div ref={rootRef} className="relative">
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-controls={menuId}
          aria-label={`Layout fit mode: ${activeOption.label}`}
          onClick={() => setMenuOpen((open) => !open)}
          className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#ECFDF5] px-3 py-2 text-xs font-semibold text-[#065F46] transition-colors hover:bg-[#D1FAE5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34D399]/60 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-500/25"
        >
          <span>{activeOption.mobileLabel}</span>
          <ChevronDown
            aria-hidden="true"
            className={`h-3.5 w-3.5 transition-transform duration-150 ${
              menuOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {menuOpen && (
          <div
            id={menuId}
            role="menu"
            aria-label="Layout fit mode"
            className="absolute left-0 top-full z-40 mt-2 w-56 rounded-2xl border border-[#E5E7EB] bg-white p-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.18)] dark:border-white/[0.1] dark:bg-[#14141B]"
          >
            {PREVIEW_FIT_MODE_OPTIONS.map((option) => {
              const selected = option.value === value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  onClick={() => {
                    handleSelect(option.value);
                    setMenuOpen(false);
                  }}
                  className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34D399]/60 ${
                    selected
                      ? "bg-[#ECFDF5] font-semibold text-[#065F46] dark:bg-emerald-500/15 dark:text-emerald-200"
                      : "text-[#171717] hover:bg-[#F7F8FA] dark:text-ink dark:hover:bg-white/[0.06]"
                  }`}
                >
                  <div>
                    <div>{option.label}</div>
                    <div className="mt-0.5 text-[11px] font-normal text-[#64748B] dark:text-ink-muted">
                      {option.description}
                    </div>
                  </div>
                  {selected && (
                    <Check
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0 text-[#065F46] dark:text-emerald-300"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="Layout fit mode"
      className="rb-liquid-glass-well inline-flex items-center gap-0.5 rounded-xl border p-1"
    >
      {PREVIEW_FIT_MODE_OPTIONS.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            title={option.description}
            onClick={() => handleSelect(option.value)}
            className={`relative inline-flex min-h-9 items-center justify-center whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[13px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
              selected
                ? "font-semibold text-accent dark:text-emerald-200"
                : "font-medium text-ink-muted hover:text-ink"
            }`}
          >
            {selected && (
              <motion.span
                layoutId="preview-fit-mode-pill"
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 520, damping: 38 }
                }
                aria-hidden="true"
                className="rb-liquid-glass-pill-accent absolute inset-0 rounded-lg"
              />
            )}
            <span className="relative z-10">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
