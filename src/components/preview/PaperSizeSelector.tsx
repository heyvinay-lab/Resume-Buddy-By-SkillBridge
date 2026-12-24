"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { PaperSize } from "@/types/resume";

export interface PaperSizeOption {
  value: PaperSize;
  shortLabel: string;
  label: string;
  dimensions: string;
}

export const PREVIEW_PAPER_OPTIONS: PaperSizeOption[] = [
  {
    value: "a4",
    shortLabel: "A4",
    label: "A4",
    dimensions: "210 × 297 mm",
  },
  {
    value: "letter",
    shortLabel: "Letter",
    label: "US Letter",
    dimensions: "215.9 × 279.4 mm",
  },
];

interface PaperSizeSelectorProps {
  value: PaperSize;
  onChange: (paperSize: PaperSize) => void;
}

export function PaperSizeSelector({
  value,
  onChange,
}: PaperSizeSelectorProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const active =
    PREVIEW_PAPER_OPTIONS.find((item) => item.value === value) ??
    PREVIEW_PAPER_OPTIONS[0];

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={`Paper size: ${active.label}`}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-[13px] font-medium text-[#171717] transition-colors duration-150 hover:bg-[#F7F8FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34D399]/60 dark:text-ink dark:hover:bg-white/[0.06]"
      >
        <span>{active.shortLabel}</span>
        <ChevronDown
          aria-hidden="true"
          className={`h-3.5 w-3.5 text-[#64748B] transition-transform duration-150 dark:text-ink-muted ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Paper size"
          className="absolute left-0 top-full z-40 mt-2 w-52 rounded-2xl border border-[#E5E7EB] bg-white p-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.18)] dark:border-white/[0.1] dark:bg-[#14141B]"
        >
          {PREVIEW_PAPER_OPTIONS.map((option) => {
            const selected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                  triggerRef.current?.focus();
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
                    {option.dimensions}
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
