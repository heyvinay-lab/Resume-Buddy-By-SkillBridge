"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, Minus, Plus } from "lucide-react";
import type { PreviewZoomMode } from "@/hooks/usePreviewZoom";

export const ZOOM_PRESET_PERCENTAGES = [50, 75, 90, 100, 125, 150, 175, 200] as const;

interface ZoomControlsProps {
  zoomMode: PreviewZoomMode;
  effectiveZoomPct: number;
  canZoomIn: boolean;
  canZoomOut: boolean;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onFitWidth: () => void;
  onFitPage: () => void;
  onSelectZoomPct: (pct: number) => void;
  compactButtons?: boolean;
}

export function ZoomControls({
  zoomMode,
  effectiveZoomPct,
  canZoomIn,
  canZoomOut,
  onZoomOut,
  onZoomIn,
  onFitWidth,
  onFitPage,
  onSelectZoomPct,
  compactButtons = false,
}: ZoomControlsProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const pctButtonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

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
        pctButtonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const fitModes = [
    {
      id: "fit-width",
      label: "Fit to width",
      active: zoomMode === "fit-width",
      action: onFitWidth,
    },
    {
      id: "fit-page",
      label: "Fit to page",
      active: zoomMode === "fit-page",
      action: onFitPage,
    },
  ];

  const btnHeight = compactButtons ? "h-10 min-h-10" : "h-11 min-h-11";

  return (
    <div ref={rootRef} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={onZoomOut}
        disabled={!canZoomOut}
        aria-label="Zoom out"
        title="Zoom out"
        className={`inline-flex ${btnHeight} w-8 items-center justify-center rounded-xl text-[var(--text-secondary)] transition-colors duration-150 hover:bg-canvas hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 dark:hover:bg-white/[0.06]`}
      >
        <Minus aria-hidden="true" className="h-3.5 w-3.5" />
      </button>

      <button
        ref={pctButtonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Zoom options (${effectiveZoomPct}%)`}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex ${btnHeight} min-w-[3.1rem] items-center justify-center rounded-xl px-1 text-[13px] font-medium tabular-nums text-ink transition-colors duration-150 hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 dark:hover:bg-white/[0.06]`}
      >
        {effectiveZoomPct}%
      </button>

      <button
        type="button"
        onClick={onZoomIn}
        disabled={!canZoomIn}
        aria-label="Zoom in"
        title="Zoom in"
        className={`inline-flex ${btnHeight} w-8 items-center justify-center rounded-xl text-[var(--text-secondary)] transition-colors duration-150 hover:bg-canvas hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 dark:hover:bg-white/[0.06]`}
      >
        <Plus aria-hidden="true" className="h-3.5 w-3.5" />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Zoom options"
          className="absolute right-0 top-full z-50 mt-2 w-44 rounded-2xl border border-border bg-elevated p-1.5 shadow-[var(--shadow-dropdown)] dark:border-white/[0.1]"
        >
          {fitModes.map((preset) => (
            <button
              key={preset.id}
              type="button"
              role="menuitemradio"
              aria-checked={preset.active}
              onClick={() => {
                preset.action();
                setOpen(false);
                pctButtonRef.current?.focus();
              }}
              className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 ${
                preset.active
                  ? "bg-accent-soft font-semibold text-accent dark:bg-emerald-500/15 dark:text-emerald-200"
                  : "text-ink hover:bg-canvas dark:hover:bg-white/[0.06]"
              }`}
            >
              <span>{preset.label}</span>
              {preset.active && (
                <Check
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 text-accent dark:text-emerald-300"
                />
              )}
            </button>
          ))}

          <div
            role="separator"
            className="my-1 border-t border-border dark:border-white/[0.08]"
          />

          <div className="max-h-80 overflow-y-auto overscroll-contain">
            {ZOOM_PRESET_PERCENTAGES.map((pct) => {
              const active = zoomMode === "manual" && effectiveZoomPct === pct;
              return (
                <button
                  key={pct}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => {
                    onSelectZoomPct(pct);
                    setOpen(false);
                    pctButtonRef.current?.focus();
                  }}
                  className={`flex min-h-9 w-full items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-left text-xs tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 ${
                    active
                      ? "bg-accent-soft font-semibold text-accent dark:bg-emerald-500/15 dark:text-emerald-200"
                      : "text-ink hover:bg-canvas dark:hover:bg-white/[0.06]"
                  }`}
                >
                  <span>{pct}%</span>
                  {active && (
                    <Check
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0 text-accent dark:text-emerald-300"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
