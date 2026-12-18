"use client";

import { RotateCcw, Sliders } from "lucide-react";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import type { FitMetricsReport } from "@/lib/resume/auto-fit";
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

const controlInputClass =
  "min-h-9 w-full rounded-xl border border-border bg-canvas px-3 py-1.5 text-xs font-medium text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F] dark:focus:border-emerald-400";

export function LayoutControlsPanel({
  templateId,
  spacingMode,
  layout,
  fitMetrics,
  onTemplateChange,
  onSpacingModeChange,
  onLayoutPatch,
  onResetDefaults,
  compact = false,
}: LayoutControlsPanelProps) {
  const effectiveUiMode: SpacingMode =
    spacingMode === "relaxed" ? "standard" : spacingMode;
  const isManual = effectiveUiMode === "standard";
  const lineHeight = layout.line_height ?? DEFAULT_RESUME_LAYOUT.line_height ?? 1.42;
  const entryGap = layout.entry_gap ?? DEFAULT_RESUME_LAYOUT.entry_gap ?? 10;
  const paragraphGap = layout.paragraph_gap ?? DEFAULT_RESUME_LAYOUT.paragraph_gap ?? 4;
  const headingScale = layout.heading_scale ?? DEFAULT_RESUME_LAYOUT.heading_scale ?? 1.06;

  return (
    <div className={compact ? "grid gap-3" : "grid gap-3.5"}>
      {/* Template + Mode */}
      <label className="grid gap-1 text-xs font-semibold text-ink-muted">
        Template
        <select
          className={controlInputClass}
          value={templateId}
          onChange={(event) =>
            onTemplateChange(event.target.value as ResumeTemplateId)
          }
        >
          {TEMPLATE_REGISTRY.map((tpl) => (
            <option key={tpl.id} value={tpl.id}>
              {tpl.name}
            </option>
          ))}
        </select>
      </label>

      <div className="grid gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ink-muted">
            Page fitting mode
          </span>
          <button
            type="button"
            onClick={onResetDefaults}
            title="Reset formatting to Smart Auto Fit defaults"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold text-ink-muted transition hover:bg-canvas hover:text-ink dark:hover:bg-white/[0.06]"
          >
            <RotateCcw aria-hidden="true" className="h-3 w-3" />
            <span>Reset</span>
          </button>
        </div>

        <div
          role="group"
          aria-label="Page fitting mode"
          className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-canvas p-1 dark:border-white/[0.08] dark:bg-[#0B0B0F]"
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
                    ? "bg-surface text-accent shadow-2xs ring-1 ring-border/70 dark:bg-elevated dark:text-emerald-300 dark:ring-white/10"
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
      </div>

      {/* Live Calculated Telemetry Summary when in Smart/Compact */}
      {!isManual && fitMetrics ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/80 bg-canvas/70 px-3 py-2 text-[11px] dark:border-white/[0.08] dark:bg-[#0B0B0F]/70">
          <div className="space-y-0.5">
            <span className="block font-semibold text-ink">
              Auto-tuned: {fitMetrics.bodyFontPt}pt · {fitMetrics.lineHeight} line ·{" "}
              {fitMetrics.marginTopMm}mm
            </span>
            <span className="block tabular-nums text-ink-muted">
              Fill: {fitMetrics.utilizationPct}% of A4 · {fitMetrics.heightMm}mm
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSpacingModeChange("standard")}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink transition hover:border-accent/40 hover:text-accent dark:border-white/10"
          >
            <Sliders aria-hidden="true" className="h-3 w-3" />
            <span>Customize</span>
          </button>
        </div>
      ) : null}

      {/* Typeface, Paper Size & Accent Color (Available in All Modes) */}
      <div className="grid grid-cols-2 gap-2.5">
        <label className="grid gap-1 text-xs font-semibold text-ink-muted">
          Paper size
          <select
            className={controlInputClass}
            value={layout.paper_size ?? "a4"}
            onChange={(event) =>
              onLayoutPatch(
                { paper_size: event.target.value as PaperSize },
                false
              )
            }
          >
            <option value="a4">A4 (210 × 297 mm)</option>
            <option value="letter">US Letter (8.5 × 11 in)</option>
          </select>
        </label>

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
            <option value="serif">Serif</option>
            <option value="mono">Monospace</option>
          </select>
        </label>

        <label className="col-span-2 grid gap-1 text-xs font-semibold text-ink-muted">
          Accent color
          <div className="flex h-9 items-center gap-2 rounded-xl border border-border bg-canvas px-2 dark:border-white/10 dark:bg-[#0B0B0F]">
            <input
              type="color"
              aria-label="Accent color"
              className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
              value={layout.accent_color}
              onChange={(event) =>
                onLayoutPatch({ accent_color: event.target.value }, false)
              }
            />
            <span className="font-mono text-[11px] uppercase text-ink-muted">
              {layout.accent_color}
            </span>
          </div>
        </label>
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
