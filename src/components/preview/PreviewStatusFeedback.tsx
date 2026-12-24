"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Layers,
  Loader2,
  X,
} from "lucide-react";
import type { ResumeTemplateSpec } from "@/components/templates/registry";
import type { FitMetricsReport } from "@/lib/resume/auto-fit";
import { fitLabel } from "@/components/templates/FitStatusBadge";
import type { SpacingMode } from "@/types/resume";

export type PreviewDocumentStatusKind =
  | "measuring"
  | "auto-fitted"
  | "compact"
  | "manual"
  | "multipage"
  | "overflow"
  | "failed";

export interface PreviewDocumentStatus {
  kind: PreviewDocumentStatusKind;
  label: string;
}

export function derivePreviewDocumentStatus({
  spacingMode,
  metrics,
  measuring,
  measureFailed,
}: {
  spacingMode: SpacingMode;
  metrics?: FitMetricsReport | null;
  measuring?: boolean;
  measureFailed?: boolean;
}): PreviewDocumentStatus {
  if (measureFailed) {
    return { kind: "failed", label: "Measurement unavailable" };
  }

  if (measuring || !metrics || metrics.naturalHeightPx <= 0) {
    return { kind: "measuring", label: "Measuring…" };
  }

  const label = fitLabel(metrics);
  if (metrics.clipped || metrics.missingContent) return { kind: "overflow", label };
  if (metrics.pageCount > 1) return { kind: "multipage", label };
  const kind = spacingMode === "compact" ? "compact"
    : spacingMode === "standard" ? "manual" : "auto-fitted";
  return { kind, label };
}

interface PreviewStatusFeedbackProps {
  spacingMode: SpacingMode;
  metrics?: FitMetricsReport | null;
  measuring: boolean;
  measureFailed: boolean;
  spec: ResumeTemplateSpec;
  exportError?: string | null;
}

export function PreviewStatusFeedback({
  spacingMode,
  metrics,
  measuring,
  measureFailed,
  spec,
  exportError,
}: PreviewStatusFeedbackProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverId = useId();

  const status = derivePreviewDocumentStatus({
    spacingMode,
    metrics,
    measuring,
    measureFailed,
  });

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

  const paperLabel =
    metrics?.paperSize === "letter"
      ? "US Letter (8.5 × 11 in)"
      : "A4 (210 × 297 mm)";

  const compactMetric =
    status.kind === "measuring"
      ? "Checking…"
      : status.kind === "overflow"
        ? "Overflow"
        : status.kind === "failed"
          ? "Check failed"
          : status.kind === "multipage"
            ? `${metrics?.pageCount ?? 2} pages`
            : `Layout fits`;

  const renderIcon = () => {
    switch (status.kind) {
      case "measuring":
        return (
          <Loader2
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 animate-spin motion-reduce:animate-none text-[#64748B] dark:text-ink-muted"
          />
        );
      case "overflow":
        return (
          <AlertTriangle
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 text-[#D97706] dark:text-amber-300"
          />
        );
      case "failed":
        return (
          <AlertCircle
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 text-[#DC2626] dark:text-red-400"
          />
        );
      case "multipage":
        return (
          <Layers
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 text-[#475569] dark:text-slate-300"
          />
        );
      default:
        return (
          <CheckCircle2
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 text-[#059669] dark:text-emerald-400"
          />
        );
    }
  };

  return (
    <div ref={rootRef} className="relative inline-flex items-center">
      <span className="sr-only" role="status" aria-live="polite">
        {exportError ? exportError : status.label}
      </span>

      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        aria-label={`Fit status details: ${status.label}`}
        title={status.label}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex h-8 items-center gap-1 rounded-lg px-1.5 text-[11px] font-medium tabular-nums transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34D399]/60 ${
          status.kind === "overflow"
            ? "bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-200"
            : status.kind === "failed"
              ? "bg-red-50 text-[#DC2626] hover:bg-red-100 dark:bg-red-500/15 dark:text-red-300"
              : "text-[#475569] hover:bg-[#F7F8FA] hover:text-[#171717] dark:text-ink-muted dark:hover:bg-white/[0.06] dark:hover:text-ink"
        }`}
      >
        {renderIcon()}
        <span className="hidden xl:inline">{compactMetric}</span>
      </button>

      {open && (
        <div
          id={popoverId}
          role="dialog"
          aria-label="Document measurement details"
          className="absolute left-0 top-full z-50 mt-2 w-72 rounded-2xl border border-[#E5E7EB] bg-white p-3.5 text-xs shadow-[0_18px_42px_-12px_rgba(15,23,42,0.2)] dark:border-white/[0.1] dark:bg-[#14141B] dark:shadow-[0_22px_50px_-14px_rgba(0,0,0,0.85)]"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2 dark:border-white/[0.08]">
            <div className="flex items-center gap-1.5 font-semibold text-[#171717] dark:text-ink">
              {renderIcon()}
              <span>
                {spacingMode === "compact"
                  ? "Compact Fit"
                  : spacingMode === "standard"
                    ? "Manual Layout"
                    : "Auto Fit"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close fit details"
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#64748B] hover:bg-[#F7F8FA] hover:text-[#171717] dark:text-ink-muted dark:hover:bg-white/[0.06]"
            >
              <X aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>

          <dl className="space-y-1.5 text-[12px]">
            <div className="flex justify-between gap-2">
              <dt className="text-[#64748B] dark:text-ink-muted">Status</dt>
              <dd className="font-medium text-[#171717] dark:text-ink">{status.label}</dd>
            </div>
            {metrics && (
              <>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#64748B] dark:text-ink-muted">Pages</dt>
                  <dd className="font-medium tabular-nums text-[#171717] dark:text-ink">
                    {metrics.pageCount} {metrics.pageCount === 1 ? "page" : "pages"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#64748B] dark:text-ink-muted">Filled</dt>
                  <dd className="font-medium tabular-nums text-[#171717] dark:text-ink">
                    {Math.round(metrics.utilizationPct)}% filled
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#64748B] dark:text-ink-muted">Paper</dt>
                  <dd className="font-medium text-[#171717] dark:text-ink">{paperLabel}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#64748B] dark:text-ink-muted">Typography</dt>
                  <dd className="font-medium tabular-nums text-[#171717] dark:text-ink">
                    {metrics.bodyFontPt.toFixed(1)} pt · {metrics.lineHeight.toFixed(2)} line
                  </dd>
                </div>
              </>
            )}
          </dl>

          <p className="mt-3 border-t border-[#E5E7EB] pt-2 text-[11px] leading-relaxed text-[#64748B] dark:border-white/[0.08] dark:text-ink-muted">
            {spec.atsCompatibilityNote}
          </p>
        </div>
      )}
    </div>
  );
}

interface PreviewOverflowAlertProps {
  spacingMode: SpacingMode;
  metrics?: FitMetricsReport | null;
  measureFailed: boolean;
  exportError?: string | null;
  onSwitchCompact: () => void;
  onResetLayout: () => void;
}

export function PreviewOverflowAlert({
  spacingMode,
  metrics,
  measureFailed,
  exportError,
  onSwitchCompact,
  onResetLayout,
}: PreviewOverflowAlertProps) {
  const status = derivePreviewDocumentStatus({
    spacingMode,
    metrics,
    measuring: false,
    measureFailed,
  });

  if (!exportError && status.kind !== "overflow" && status.kind !== "failed") {
    return null;
  }

  return (
    <div
      role="alert"
      className={`mx-auto mb-3 flex w-full max-w-[794px] flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium print:hidden ${
        exportError || status.kind === "failed"
          ? "border-red-200 bg-red-50 text-[#DC2626] dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
          : "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
      }`}
    >
      <div className="flex items-center gap-2">
        {exportError || status.kind === "failed" ? (
          <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
        ) : (
          <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0" />
        )}
        <span>{exportError || status.label}</span>
      </div>

      {status.kind === "failed" && (
        <button
          type="button"
          onClick={onResetLayout}
          className="rounded-lg border border-red-300 bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-[#DC2626] transition-colors hover:bg-white dark:border-red-500/40 dark:bg-white/10 dark:text-red-200"
        >
          Retry measurement
        </button>
      )}

      {status.kind === "overflow" && (
        <div className="flex items-center gap-2">
          {spacingMode !== "compact" && (
            <button
              type="button"
              onClick={onSwitchCompact}
              className="rounded-lg bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-amber-900 shadow-2xs transition-colors hover:bg-white dark:bg-white/10 dark:text-amber-100"
            >
              Use Compact
            </button>
          )}
          <button
            type="button"
            onClick={onResetLayout}
            className="rounded-lg border border-amber-300 px-2.5 py-1 text-[11px] font-semibold transition-colors hover:bg-white/60 dark:border-amber-500/40"
          >
            Reset
          </button>
        </div>
      )}
    </div>
  );
}
