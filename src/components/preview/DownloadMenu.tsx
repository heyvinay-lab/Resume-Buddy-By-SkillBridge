"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { ChevronDown, Download, FileText, Loader2, Printer } from "lucide-react";

interface DownloadMenuProps {
  onDownloadPdf: () => void;
  onDownloadDocx: () => Promise<void> | void;
  onPrint: () => void;
  exportingDocx?: boolean;
  exportingPdf?: boolean;
  compactOnMobile?: boolean;
}

export function DownloadMenu({
  onDownloadPdf,
  onDownloadDocx,
  onPrint,
  exportingDocx = false,
  exportingPdf = false,
  compactOnMobile = true,
}: DownloadMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const focusMenuItem = (index: number) => {
    if (!menuRef.current) return;
    const items = Array.from(
      menuRef.current.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])')
    );
    items[index]?.focus();
  };

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      window.requestAnimationFrame(() => focusMenuItem(0));
    }
  };

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!menuRef.current) return;
    const items = Array.from(
      menuRef.current.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])')
    );
    if (!items.length) return;
    const idx = items.indexOf(document.activeElement as HTMLButtonElement);

    if (event.key === "ArrowDown") {
      event.preventDefault();
      items[(idx + 1) % items.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      items[(idx - 1 + items.length) % items.length]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      items[items.length - 1]?.focus();
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleTriggerKeyDown}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label="Download resume"
        className={`rb-liquid-glass-button inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full border px-3 text-sm font-medium text-[#171717] transition-[background-color,border-color,transform] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34D399]/60 dark:text-ink ${
          compactOnMobile ? "sm:px-3.5" : "px-3.5"
        }`}
      >
        {exportingDocx || exportingPdf ? (
          <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-[#065F46] dark:text-emerald-300" />
        ) : (
          <Download aria-hidden="true" className="h-4 w-4 text-[#64748B] dark:text-ink-muted" />
        )}
        <span className={compactOnMobile ? "hidden sm:inline" : ""}>
          {exportingPdf ? "Preparing PDF…" : "Download"}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-3.5 w-3.5 text-[#64748B] transition-transform duration-150 dark:text-ink-muted ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open ? (
        <div
          id={menuId}
          ref={menuRef}
          role="menu"
          aria-label="Download options"
          onKeyDown={handleMenuKeyDown}
          style={{ transformOrigin: "top right" }}
          className="absolute right-0 z-50 mt-2 w-56 rounded-2xl border border-[#E5E7EB] bg-white p-1.5 shadow-[0_14px_34px_-10px_rgba(15,23,42,0.16)] transition-[opacity,transform] duration-150 dark:border-white/[0.1] dark:bg-[#1B1B24] dark:shadow-[0_20px_48px_-12px_rgba(0,0,0,0.85)]"
        >
          <button
            type="button"
            role="menuitem"
            disabled={exportingPdf}
            onClick={() => {
              setOpen(false);
              onDownloadPdf();
            }}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-sm font-medium text-[#171717] transition-colors duration-150 hover:bg-[#F7F8FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34D399]/60 disabled:opacity-50 dark:text-ink dark:hover:bg-white/[0.06]"
          >
            <Download aria-hidden="true" className="h-4 w-4 shrink-0 text-[#64748B] dark:text-ink-muted" />
            <span className="flex flex-col">
              <span>{exportingPdf ? "Preparing PDF…" : "Print / Save as PDF"}</span>
              <span className="text-[10.5px] font-normal text-[#64748B] dark:text-ink-muted">
                Selectable ATS vector text
              </span>
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            disabled={exportingDocx}
            onClick={() => {
              setOpen(false);
              void onDownloadDocx();
            }}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium text-[#171717] transition-colors duration-150 hover:bg-[#F7F8FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34D399]/60 disabled:opacity-50 dark:text-ink dark:hover:bg-white/[0.06]"
          >
            <FileText aria-hidden="true" className="h-4 w-4 text-[#64748B] dark:text-ink-muted" />
            <span>{exportingDocx ? "Generating Word…" : "Download Word (.docx)"}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            disabled={exportingPdf}
            onClick={() => {
              setOpen(false);
              onPrint();
            }}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium text-[#171717] transition-colors duration-150 hover:bg-[#F7F8FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34D399]/60 disabled:opacity-50 dark:text-ink dark:hover:bg-white/[0.06]"
          >
            <Printer aria-hidden="true" className="h-4 w-4 text-[#64748B] dark:text-ink-muted" />
            <span>Print Resume</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
