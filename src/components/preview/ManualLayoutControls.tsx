"use client";

import { useId } from "react";
import { RotateCcw } from "lucide-react";
import type { ResumeLayout } from "@/types/resume";

export const MANUAL_ACCENT_PRESETS = [
  { color: "#4C237A", label: "Classic Plum" },
  { color: "#1E3A8A", label: "Executive Navy" },
  { color: "#0F766E", label: "Teal" },
  { color: "#065F46", label: "Forest Green" },
  { color: "#374151", label: "Slate Charcoal" },
  { color: "#111827", label: "Onyx Black" },
] as const;

export const MANUAL_FONT_OPTIONS: ReadonlyArray<{
  value: ResumeLayout["font"];
  label: string;
  ariaLabel: string;
}> = [
  { value: "default", label: "Sans", ariaLabel: "Modern Sans" },
  { value: "serif", label: "Serif", ariaLabel: "Editorial Serif" },
  { value: "mono", label: "Mono", ariaLabel: "Technical Mono" },
];

interface SliderControlProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  displayValue: string;
  onChange: (nextValue: number) => void;
}

function SliderControl({
  id,
  label,
  value,
  min,
  max,
  step,
  displayValue,
  onChange,
}: SliderControlProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="text-xs font-medium text-[#171717] dark:text-ink"
        >
          {label}
        </label>
        <span className="text-xs font-semibold tabular-nums text-[#065F46] dark:text-emerald-300">
          {displayValue}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#E5E7EB] accent-[#34D399] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34D399]/60 dark:bg-white/[0.12]"
      />
    </div>
  );
}

interface ManualLayoutControlsProps {
  layout: ResumeLayout;
  onUpdateLayout: (patch: Partial<ResumeLayout>) => void;
  onReset: () => void;
  compact?: boolean;
}

export function ManualLayoutControls({
  layout,
  onUpdateLayout,
  onReset,
  compact = false,
}: ManualLayoutControlsProps) {
  const baseId = useId();
  const fontSize = layout.font_size ?? 10.5;
  const headingScale = layout.heading_scale ?? 1;
  const lineHeight = layout.line_height ?? 1.42;
  const marginMm = layout.margin_mm ?? 9;
  const sectionGap = layout.section_gap ?? 16;
  const entryGap = layout.entry_gap ?? 10;
  const paragraphGap = layout.paragraph_gap ?? 4;

  return (
    <div className={compact ? "space-y-4" : "space-y-4"}>
      <div className="space-y-1.5">
        <span className="block text-xs font-medium text-[#171717] dark:text-ink">
          Font pairing
        </span>
        <div
          role="radiogroup"
          aria-label="Font pairing"
          className="grid grid-cols-3 gap-1.5 rounded-xl bg-canvas p-1 dark:bg-white/[0.04]"
        >
          {MANUAL_FONT_OPTIONS.map((option) => {
            const active = layout.font === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={option.ariaLabel}
                onClick={() => onUpdateLayout({ font: option.value })}
                className={`min-h-10 whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
                  active
                    ? "bg-accent-soft font-semibold text-accent ring-1 ring-accent/25 dark:bg-emerald-500/18 dark:text-emerald-200 dark:ring-emerald-400/30"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#171717] dark:text-ink">
            Document accent
          </span>
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-mono text-[#64748B] dark:text-ink-muted">
            <span>{layout.accent_color.toUpperCase()}</span>
            <input
              type="color"
              aria-label="Custom document accent color"
              value={layout.accent_color}
              onChange={(event) =>
                onUpdateLayout({ accent_color: event.target.value })
              }
              className="h-6 w-6 cursor-pointer rounded border border-[#E5E7EB] bg-transparent p-0 dark:border-white/[0.14]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {MANUAL_ACCENT_PRESETS.map((preset) => {
            const active =
              layout.accent_color.toLowerCase() === preset.color.toLowerCase();
            return (
              <button
                key={preset.color}
                type="button"
                title={preset.label}
                aria-label={`Accent ${preset.label} (${preset.color})`}
                aria-pressed={active}
                onClick={() => onUpdateLayout({ accent_color: preset.color })}
                style={{ backgroundColor: preset.color }}
                className={`h-8 w-8 rounded-full border-2 transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34D399]/60 ${
                  active
                    ? "scale-110 border-[#171717] ring-2 ring-[#34D399]/40 dark:border-white"
                    : "border-white shadow-sm hover:scale-105 dark:border-[#1E1E28]"
                }`}
              />
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <SliderControl
          id={`${baseId}-font-size`}
          label="Body font size"
          min={9}
          max={13}
          step={0.5}
          value={fontSize}
          displayValue={`${fontSize.toFixed(1)} pt`}
          onChange={(next) => onUpdateLayout({ font_size: next })}
        />

        <SliderControl
          id={`${baseId}-heading-scale`}
          label="Heading scale"
          min={0.9}
          max={1.25}
          step={0.05}
          value={headingScale}
          displayValue={`${headingScale.toFixed(2)}×`}
          onChange={(next) => onUpdateLayout({ heading_scale: next })}
        />

        <SliderControl
          id={`${baseId}-line-height`}
          label="Line height"
          min={1.15}
          max={1.7}
          step={0.02}
          value={lineHeight}
          displayValue={lineHeight.toFixed(2)}
          onChange={(next) => onUpdateLayout({ line_height: next })}
        />

        <SliderControl
          id={`${baseId}-margins`}
          label="Page margins"
          min={8}
          max={25}
          step={1}
          value={marginMm}
          displayValue={`${marginMm} mm`}
          onChange={(next) => onUpdateLayout({ margin_mm: next })}
        />

        <SliderControl
          id={`${baseId}-section-gap`}
          label="Section spacing"
          min={6}
          max={32}
          step={1}
          value={sectionGap}
          displayValue={`${sectionGap} px`}
          onChange={(next) => onUpdateLayout({ section_gap: next })}
        />

        <SliderControl
          id={`${baseId}-entry-gap`}
          label="Entry spacing"
          min={3}
          max={24}
          step={1}
          value={entryGap}
          displayValue={`${entryGap} px`}
          onChange={(next) => onUpdateLayout({ entry_gap: next })}
        />
      </div>

      <SliderControl
        id={`${baseId}-paragraph-gap`}
        label="Paragraph spacing"
        min={1}
        max={14}
        step={1}
        value={paragraphGap}
        displayValue={`${paragraphGap} px`}
        onChange={(next) => onUpdateLayout({ paragraph_gap: next })}
      />

      <div className="pt-1">
        <button
          type="button"
          onClick={onReset}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 py-2 text-xs font-semibold text-[#171717] transition-colors hover:bg-[#EFF1F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34D399]/60 dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-ink dark:hover:bg-white/[0.08]"
        >
          <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
          <span>Reset to defaults</span>
        </button>
      </div>
    </div>
  );
}
