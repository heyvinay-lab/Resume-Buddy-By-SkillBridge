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
            className="h-3.5 w-3.5 shrink-0 animate-spin motion-reduce:animate-none text-ink-muted"
          />
        );
      case "overflow":
        return (
          <AlertTriangle
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 text-warning"
          />
        );
      case "failed":
        return (
          <AlertCircle
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 text-error"
          />
        );
      case "multipage":
        return (
          <Layers
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]"
          />
        );
      default:
        return (
          <CheckCircle2
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 text-success"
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
        aria-label={`${compactMetric} — fit status details: ${status.label}`}
        title={status.label}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex h-8 items-center justify-center gap-1 rounded-lg px-1.5 text-[11px] font-medium tabular-nums transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 xl:min-w-[84px] ${
          status.kind === "overflow"
            ? "bg-warning-soft text-warning hover:opacity-90"
            : status.kind === "failed"
              ? "bg-error-soft text-error hover:opacity-90"
              : "text-[var(--text-secondary)] hover:bg-canvas hover:text-ink dark:hover:bg-white/[0.06]"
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
          className="absolute left-0 top-full z-50 mt-2 w-72 rounded-2xl border border-border bg-elevated p-3.5 text-xs shadow-[var(--shadow-dropdown)] dark:border-white/[0.1]"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-border pb-2 dark:border-white/[0.08]">
            <div className="flex items-center gap-1.5 font-semibold text-ink">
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
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-ink-muted hover:bg-canvas hover:text-ink dark:hover:bg-white/[0.06]"
            >
              <X aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>

          <dl className="space-y-1.5 text-[12px]">
            <div className="flex justify-between gap-2">
              <dt className="text-ink-muted">Status</dt>
              <dd className="font-medium text-ink">{status.label}</dd>
            </div>
            {metrics && (
              <>
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-muted">Pages</dt>
                  <dd className="font-medium tabular-nums text-ink">
                    {metrics.pageCount} {metrics.pageCount === 1 ? "page" : "pages"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-muted">Filled</dt>
                  <dd className="font-medium tabular-nums text-ink">
                    {Math.round(metrics.utilizationPct)}% filled
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-muted">Paper</dt>
                  <dd className="font-medium text-ink">{paperLabel}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-muted">Typography</dt>
                  <dd className="font-medium tabular-nums text-ink">
                    {metrics.bodyFontPt.toFixed(1)} pt · {metrics.lineHeight.toFixed(2)} line
                  </dd>
                </div>
              </>
            )}
          </dl>

          <p className="mt-3 border-t border-border pt-2 text-[11px] leading-relaxed text-ink-muted dark:border-white/[0.08]">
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
          ? "border-error/30 bg-error-soft text-error"
          : "border-warning/30 bg-warning-soft text-warning"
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
          className="rounded-lg border border-error/40 bg-surface/80 px-2.5 py-1 text-[11px] font-semibold text-error transition-colors hover:bg-surface dark:bg-white/10"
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
