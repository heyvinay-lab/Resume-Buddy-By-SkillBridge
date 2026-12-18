"use client";

import { useState } from "react";
import { Check, RotateCcw, Sliders, Sparkles } from "lucide-react";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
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
  templateId: ResumeTemplateId;
  spacingMode: SpacingMode;
  layout: ResumeLayout;
  fitMetrics?: FitMetricsReport | null;
  onTemplateChange: (templateId: ResumeTemplateId) => void;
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
  { label: "Editorial Plum", hex: "#4c237a" },
  { label: "SkillBridge Emerald", hex: "#047857" },
  { label: "Slate Ink", hex: "#0f172a" },
  { label: "Corporate Navy", hex: "#1e3a5f" },
  { label: "Deep Teal", hex: "#0f4c5c" },
  { label: "Indigo Studio", hex: "#312e81" },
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
  "min-h-9 w-full rounded-xl border border-border bg-canvas px-3 py-1.5 text-xs font-medium text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F] dark:focus:border-emerald-400";

function TemplateMiniWireframe({
  id,
  columns,
  accent,
}: {
  id: ResumeTemplateId;
  columns: number;
  accent: string;
}) {
  if (columns === 2) {
    return (
      <div className="w-11 shrink-0 rounded-md border border-slate-200 bg-white p-1.5 shadow-2xs">
        <div className="mb-1 flex items-center justify-between">
          <div className="h-1 w-5 rounded-full bg-slate-800" />
          <div
            className="h-1.5 w-1.5 rounded-xs"
            style={{ backgroundColor: accent }}
          />
        </div>
        <div className="grid grid-cols-[1.35fr_0.9fr] gap-1">
          <div className="space-y-0.5">
            <div
              className="h-0.5 w-full rounded"
              style={{ backgroundColor: accent }}
            />
            <div className="h-0.5 w-4/5 rounded bg-slate-300" />
            <div className="h-0.5 w-full rounded bg-slate-300" />
            <div className="h-0.5 w-3/4 rounded bg-slate-200" />
          </div>
          <div className="space-y-0.5">
            <div className="h-1.5 w-full rounded-xs bg-slate-100" />
            <div className="h-0.5 w-4/5 rounded bg-slate-200" />
            <div className="h-0.5 w-full rounded bg-slate-200" />
          </div>
        </div>
      </div>
    );
  }

  const centeredHeader = id === "executive";
  const splitHeader = id === "modern-professional";

  return (
    <div className="w-11 shrink-0 rounded-md border border-slate-200 bg-white p-1.5 shadow-2xs">
      <div
        className={`mb-1 flex items-center ${
          centeredHeader
            ? "justify-center"
            : splitHeader
              ? "justify-between"
              : "justify-start"
        }`}
      >
        <div className="h-1 w-6 rounded-full bg-slate-800" />
        {splitHeader ? (
          <div className="h-0.5 w-2.5 rounded-full bg-slate-300" />
        ) : null}
      </div>
      <div className="space-y-0.5">
        <div
          className="h-0.5 w-5 rounded"
          style={{ backgroundColor: accent }}
        />
        <div className="h-0.5 w-full rounded bg-slate-300" />
        <div className="h-0.5 w-5/6 rounded bg-slate-300" />
        <div className="h-0.5 w-full rounded bg-slate-200" />
      </div>
    </div>
  );
}

export function LayoutControlsPanel({
  templateId,
  spacingMode,
  layout,
  fitMetrics,
  onTemplateChange,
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
  const pageHeightMm = Math.round(paper.heightMm);
  const page1FillPct = fitMetrics
    ? Math.round((fitMetrics.naturalHeightPx / paper.heightPx) * 100)
    : null;
  const overflowMm = fitMetrics
    ? Math.max(0, fitMetrics.heightMm - pageHeightMm)
    : 0;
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
      {/* Visual 2-Column Template Picker */}
      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ink-muted">Template</span>
          <span className="text-[11px] font-medium text-ink-muted">
            {TEMPLATE_REGISTRY.length} layouts
          </span>
        </div>

        <div
          role="radiogroup"
          aria-label="Template"
          className="grid grid-cols-2 gap-2"
        >
          {TEMPLATE_REGISTRY.map((tpl) => {
            const selected = templateId === tpl.id;
            const atsFriendly = tpl.atsTier === "ats-first";
            return (
              <button
                key={tpl.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onTemplateChange(tpl.id)}
                className={`group relative flex min-w-0 flex-col items-start gap-2 rounded-2xl border p-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
                  selected
                    ? "border-accent bg-accent-soft/45 ring-1 ring-accent dark:border-emerald-400 dark:bg-emerald-500/15 dark:ring-emerald-400"
                    : "border-border bg-canvas/65 hover:border-accent/40 hover:bg-surface dark:border-white/[0.08] dark:bg-[#0B0B0F]"
                }`}
              >
                <div className="flex w-full items-start justify-between gap-1.5">
                  <TemplateMiniWireframe
                    id={tpl.id}
                    columns={tpl.columns}
                    accent={tpl.defaultAccent}
                  />
                  {selected ? (
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-ink">
                      <Check aria-hidden="true" className="h-3 w-3" />
                    </span>
                  ) : (
                    <span
                      className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold leading-none ${
                        atsFriendly
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300"
                          : "border-border bg-surface text-ink-muted dark:border-white/10 dark:bg-elevated"
                      }`}
                    >
                      {atsFriendly ? "ATS-friendly" : "2-Col"}
                    </span>
                  )}
                </div>

                <div className="min-w-0 w-full">
                  <span className="block truncate text-xs font-semibold text-ink">
                    {tpl.name}
                  </span>
                  {selected && atsFriendly ? (
                    <span className="mt-0.5 inline-block rounded-full bg-emerald-100/80 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200">
                      ATS-friendly
                    </span>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </div>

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
                className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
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
                  {overflowMm > 0
                    ? `${page1FillPct}% of Page 1 (+${overflowMm}mm overflow)`
                    : fitMetrics.pageCount >= 2
                      ? `${page1FillPct}% of Page 1 (${fitMetrics.pageCount} pages)`
                      : `${page1FillPct}% of Page 1 · Fits cleanly`}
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
                className={`h-full rounded-full transition-all duration-300 ${
                  overflowMm > 0 || fitMetrics.statusKind === "overflow"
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
                  className={`relative flex h-7 w-7 items-center justify-center rounded-full border transition ${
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

            <div className="ml-auto flex h-8 items-center gap-1.5 rounded-xl border border-border bg-canvas px-2 dark:border-white/10 dark:bg-[#0B0B0F]">
              <input
                type="color"
                aria-label="Accent color"
                className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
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
                className="w-[62px] bg-transparent font-mono text-[11px] uppercase text-ink focus:outline-none"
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
