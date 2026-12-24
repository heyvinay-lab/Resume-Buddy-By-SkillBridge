"use client";

import { useState } from "react";
import { Check, RotateCcw, Sliders, Sparkles } from "lucide-react";
import {
  PAPER_DIMENSIONS,
  type FitMetricsReport,
} from "@/lib/resume/auto-fit";
import { DEFAULT_RESUME_LAYOUT } from "@/lib/resume/document";
import type {
  PaperSize,
  ResumeLayout,
  ResumeTemplateId,
  SpacingMode,
} from "@/types/resume";

interface LayoutControlsPanelProps {
  templateId?: ResumeTemplateId;
  spacingMode: SpacingMode;
  layout: ResumeLayout;
  fitMetrics?: FitMetricsReport | null;
  onTemplateChange?: (templateId: ResumeTemplateId) => void;
  onSpacingModeChange: (mode: SpacingMode) => void;
  onLayoutPatch: (patch: Partial<ResumeLayout>, promoteToManual?: boolean) => void;
  onResetDefaults: () => void;
  onFitToOnePage?: () => void;
  compact?: boolean;
}

const FIT_MODES: ReadonlyArray<{
  value: SpacingMode;
  label: string;
  hint: string;
}> = [
  {
    value: "auto",
    label: "Smart Auto Fit",
    hint: "Balances 90–100% page utilization & readability cleanly.",
  },
  {
    value: "compact",
    label: "Compact Fit",
    hint: "Prioritizes minimizing total A4 page count.",
  },
  {
    value: "standard",
    label: "Manual",
    hint: "Customize font sizes, line height, margins, and spacing.",
  },
];

const ACCENT_PRESETS: ReadonlyArray<{ label: string; hex: string }> = [
  { label: "Portfolio Purple", hex: "#7f13ec" },
  { label: "Editorial Plum", hex: "#4c237a" },
  { label: "SkillBridge Emerald", hex: "#047857" },
  { label: "Slate Ink", hex: "#0f172a" },
  { label: "Corporate Navy", hex: "#1e3a5f" },
  { label: "Deep Teal", hex: "#0f4c5c" },
];

const PAPER_OPTIONS: ReadonlyArray<{
  value: PaperSize;
  label: string;
  dimensions: string;
}> = [
  { value: "a4", label: "A4", dimensions: "210 × 297 mm" },
  { value: "letter", label: "Letter", dimensions: "8.5 × 11 in" },
];

const controlInputClass =
  "min-h-11 sm:min-h-9 w-full rounded-xl border border-border bg-canvas px-3 py-2 sm:py-1.5 text-base sm:text-xs font-medium text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F] dark:focus:border-emerald-400";

export function LayoutControlsPanel({
  spacingMode,
  layout,
  fitMetrics,
  onSpacingModeChange,
  onLayoutPatch,
  onResetDefaults,
  onFitToOnePage,
  compact = false,
}: LayoutControlsPanelProps) {
  const effectiveUiMode: SpacingMode =
    spacingMode === "relaxed" ? "standard" : spacingMode;
  const isManual = effectiveUiMode === "standard";
  const lineHeight = layout.line_height ?? DEFAULT_RESUME_LAYOUT.line_height ?? 1.42;
  const entryGap = layout.entry_gap ?? DEFAULT_RESUME_LAYOUT.entry_gap ?? 10;
  const paragraphGap =
    layout.paragraph_gap ?? DEFAULT_RESUME_LAYOUT.paragraph_gap ?? 4;
  const headingScale =
    layout.heading_scale ?? DEFAULT_RESUME_LAYOUT.heading_scale ?? 1.06;

  const [hexDraft, setHexDraft] = useState<string | null>(null);

  const paper = PAPER_DIMENSIONS[fitMetrics?.paperSize ?? layout.paper_size ?? "a4"];
  const page1FillPct = fitMetrics
    ? Math.round((fitMetrics.naturalHeightPx / paper.heightPx) * 100)
    : null;
  const isOverflowing = Boolean(
    fitMetrics &&
      (fitMetrics.overflows ||
        fitMetrics.pageCount >= 2 ||
        (page1FillPct ?? 0) > 100)
  );

  const handleFitTrigger = () => {
    if (onFitToOnePage) {
      onFitToOnePage();
      return;
    }
    if (effectiveUiMode !== "auto") {
      onSpacingModeChange("auto");
    } else if (isOverflowing) {
      onSpacingModeChange("compact");
    }
  };

  const commitHexDraft = (raw: string) => {
    const normalized = raw.trim().startsWith("#")
      ? raw.trim()
      : `#${raw.trim()}`;
    if (/^#[0-9a-fA-F]{6}$/.test(normalized)) {
      onLayoutPatch({ accent_color: normalized.toLowerCase() }, false);
    }
    setHexDraft(null);
  };

  return (
    <div className={compact ? "grid gap-3.5" : "grid gap-4"}>
      {/* Page Fitting Mode + Human-Readable Page-Fill Meter */}
      <div className="grid gap-2 rounded-2xl border border-border/80 bg-canvas/55 p-3 dark:border-white/[0.08] dark:bg-[#0B0B0F]/60">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ink-muted">
            Page fitting
          </span>
          <button
            type="button"
            onClick={onResetDefaults}
            title="Reset formatting to Smart Auto Fit defaults"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold text-ink-muted transition hover:bg-surface hover:text-ink dark:hover:bg-white/[0.06]"
          >
            <RotateCcw aria-hidden="true" className="h-3 w-3" />
            <span>Reset</span>
          </button>
        </div>

        <div
          role="group"
          aria-label="Page fitting mode"
          className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-surface p-1 dark:border-white/[0.08] dark:bg-[#14141B]"
        >
          {FIT_MODES.map((option) => {
            const active = effectiveUiMode === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                title={option.hint}
                onClick={() => onSpacingModeChange(option.value)}
                className={`rounded-lg px-2 py-2.5 sm:py-1.5 text-xs sm:text-[11px] font-semibold transition ${
                  active
                    ? "bg-accent-soft text-accent shadow-2xs ring-1 ring-accent/25 dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-emerald-400/25"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <p className="text-[11px] leading-relaxed text-ink-muted">
          {FIT_MODES.find((m) => m.value === effectiveUiMode)?.hint}
        </p>

        {fitMetrics ? (
          <div className="mt-1 space-y-2.5 border-t border-border/80 pt-2.5 dark:border-white/[0.08]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 space-y-0.5">
                <span className="block text-xs font-semibold tabular-nums text-ink">
                  {fitMetrics.clipped ? "Content exceeds page boundaries"
                    : fitMetrics.pageCount > 1 ? "Exceeds one-page target"
                    : "1 page · Fits"}
                </span>
                {!isManual ? (
                  <span className="block text-[11px] text-ink-muted">
                    Auto-tuned to {fitMetrics.bodyFontPt}pt · {fitMetrics.lineHeight}× line ·{" "}
                    {fitMetrics.marginTopMm}mm
                  </span>
                ) : (
                  <span className="block text-[11px] text-ink-muted">
                    Manual: {fitMetrics.bodyFontPt}pt · {fitMetrics.lineHeight}× line ·{" "}
                    {fitMetrics.pagePadYPx}px pad
                  </span>
                )}
              </div>

              {isOverflowing || effectiveUiMode !== "auto" ? (
                <button
                  type="button"
                  onClick={handleFitTrigger}
                  className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3 py-1 text-[11px] font-semibold text-primary-ink shadow-xs transition hover:bg-primary-hover"
                >
                  <Sparkles aria-hidden="true" className="h-3 w-3" />
                  <span>Fit to 1 Page</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onSpacingModeChange("standard")}
                  className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-xl border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink transition hover:border-accent/40 hover:text-accent dark:border-white/10"
                >
                  <Sliders aria-hidden="true" className="h-3 w-3" />
                  <span>Customize</span>
                </button>
              )}
            </div>

            {/* Visual Page-Fill Bar */}
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-border/80 dark:bg-white/[0.1]">
              <div
                className={`h-full rounded-full transition-[width,background-color] duration-200 ease-[var(--ease-out)] ${
                  fitMetrics.clipped
                    ? "bg-amber-500"
                    : "bg-emerald-500"
                }`}
                style={{ width: `${Math.min(100, Math.max(4, page1FillPct ?? 0))}%` }}
              />
            </div>
          </div>
        ) : null}
      </div>

      {/* Paper Size (Never Truncates) & Typeface */}
      <div className="grid gap-3">
        <div className="grid gap-1.5">
          <span className="text-xs font-semibold text-ink-muted">Paper size</span>
          <div
            role="radiogroup"
            aria-label="Paper size"
            className="grid grid-cols-2 gap-2"
          >
            {PAPER_OPTIONS.map((option) => {
              const active = (layout.paper_size ?? "a4") === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() =>
                    onLayoutPatch({ paper_size: option.value }, false)
                  }
                  className={`flex min-h-10 items-baseline justify-between gap-2 rounded-xl border px-3 py-1.5 text-left transition ${
                    active
                      ? "border-accent bg-accent-soft/45 text-ink ring-1 ring-accent dark:border-emerald-400 dark:bg-emerald-500/15"
                      : "border-border bg-canvas/65 text-ink-muted hover:border-accent/40 hover:text-ink dark:border-white/[0.08] dark:bg-[#0B0B0F]"
                  }`}
                >
                  <span className="text-xs font-semibold text-ink">
                    {option.label}
                  </span>
                  <span className="text-[11px] text-ink-muted">
                    {option.dimensions}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <label className="grid gap-1 text-xs font-semibold text-ink-muted">
          Typeface
          <select
            className={controlInputClass}
            value={layout.font}
            onChange={(event) =>
              onLayoutPatch(
                { font: event.target.value as ResumeLayout["font"] },
                false
              )
            }
          >
            <option value="default">Template default</option>
            <option value="serif">Serif (Source Serif 4)</option>
            <option value="mono">Monospace (IBM Plex Mono)</option>
          </select>
        </label>

        {/* Curated Accent Swatches + Custom Color Hex */}
        <div className="grid gap-1.5">
          <span className="text-xs font-semibold text-ink-muted">
            Accent color
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {ACCENT_PRESETS.map((preset) => {
              const selected =
                layout.accent_color.toLowerCase() === preset.hex.toLowerCase();
              return (
                <button
                  key={preset.hex}
                  type="button"
                  aria-label={`Accent ${preset.label}`}
                  aria-pressed={selected}
                  title={`${preset.label} (${preset.hex})`}
                  onClick={() =>
                    onLayoutPatch({ accent_color: preset.hex }, false)
                  }
                  className={`relative flex h-9 w-9 sm:h-7 sm:w-7 items-center justify-center rounded-full border transition ${
                    selected
                      ? "scale-105 border-ink ring-2 ring-accent/40 dark:border-white"
                      : "border-black/15 hover:scale-105 dark:border-white/20"
                  }`}
                  style={{ backgroundColor: preset.hex }}
                >
                  {selected ? (
                    <Check
                      aria-hidden="true"
                      className="h-3.5 w-3.5 text-white drop-shadow"
                    />
                  ) : null}
                </button>
              );
            })}

            <div className="ml-auto flex h-10 sm:h-8 items-center gap-1.5 rounded-xl border border-border bg-canvas px-2 dark:border-white/10 dark:bg-[#0B0B0F]">
              <input
                type="color"
                aria-label="Accent color"
                className="h-6 w-6 sm:h-5 cursor-pointer rounded border-0 bg-transparent p-0"
                value={layout.accent_color}
                onChange={(event) => {
                  setHexDraft(null);
                  onLayoutPatch({ accent_color: event.target.value }, false);
                }}
              />
              <input
                type="text"
                aria-label="Accent hex code"
                maxLength={7}
                value={hexDraft ?? layout.accent_color.toUpperCase()}
                onChange={(event) => setHexDraft(event.target.value)}
                onBlur={(event) => commitHexDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    commitHexDraft(event.currentTarget.value);
                  }
                }}
                className="w-[74px] sm:w-[62px] bg-transparent font-mono text-base sm:text-[11px] uppercase text-ink focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Granular Manual Formatting Controls */}
      {isManual ? (
        <div className="grid gap-2.5 border-t border-border/80 pt-3 dark:border-white/[0.08]">
          {(
            [
              ["font_size", "Body font size", 9, 13, 0.25, "pt", layout.font_size],
              ["heading_scale", "Heading scale", 0.9, 1.25, 0.02, "×", headingScale],
              ["line_height", "Line height", 1.15, 1.7, 0.02, "", lineHeight],
              ["margin_mm", "Page margins", 8, 25, 1, "mm", layout.margin_mm],
              ["section_gap", "Section spacing", 6, 32, 1, "px", layout.section_gap],
              ["entry_gap", "Entry spacing", 3, 24, 1, "px", entryGap],
              ["paragraph_gap", "Paragraph spacing", 1, 14, 1, "px", paragraphGap],
            ] as const
          ).map(([key, label, min, max, step, unit, val]) => (
            <label
              key={key}
              className="grid gap-1 text-xs font-semibold text-ink-muted"
            >
              <span className="flex justify-between tabular-nums">
                <span>{label}</span>
                <span className="text-ink">
                  {val}
                  {unit}
                </span>
              </span>
              <input
                className="h-5 accent-accent"
                type="range"
                min={min}
                max={max}
                step={step}
                value={val}
                onChange={(event) =>
                  onLayoutPatch(
                    { [key]: event.target.valueAsNumber } as Partial<ResumeLayout>,
                    true
                  )
                }
              />
            </label>
          ))}
        </div>
      ) : null}
    </div>
  );
}
