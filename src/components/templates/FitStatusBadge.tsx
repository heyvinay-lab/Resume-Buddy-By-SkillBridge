"use client";

import {
  AlertTriangle,
  CheckCircle2,
  FileStack,
  Loader2,
  Sparkles,
} from "lucide-react";
import {
  PAPER_DIMENSIONS,
  type FitMetricsReport,
  type FitStatusKind,
} from "@/lib/resume/auto-fit";

interface FitStatusBadgeProps {
  metrics?: FitMetricsReport | null;
  optimizing?: boolean;
  onAutoFit?: () => void;
}

const TONE_MAP: Record<FitStatusKind, string> = {
  "optimized-single":
    "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300",
  underfilled:
    "border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-500/25 dark:bg-sky-500/15 dark:text-sky-200",
  "fits-two-pages":
    "border-border bg-surface text-ink-muted dark:border-white/15 dark:bg-elevated",
  "fits-multi-pages":
    "border-border bg-surface text-ink-muted dark:border-white/15 dark:bg-elevated",
  optimizing:
    "border-accent/25 bg-accent-soft text-emerald-800 dark:border-emerald-400/25 dark:text-emerald-200",
  overflow:
    "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300",
};

export function fitLabel(metrics?: FitMetricsReport | null): string {
  if (!metrics) return "Measuring layout";
  if (metrics.clipped) return "Content exceeds page boundaries";
  if (metrics.missingContent) return "Check missing sections";
  if (metrics.pageCount > 1) {
    return `${metrics.pageCount} pages · ${PAPER_DIMENSIONS[metrics.paperSize].label}`;
  }
  return "1 page · Fits";
}

export function FitStatusBadge({
  metrics,
  optimizing = false,
  onAutoFit,
}: FitStatusBadgeProps) {
  const statusKind: FitStatusKind = optimizing || !metrics
    ? "optimizing"
    : metrics?.clipped || metrics?.missingContent ? "overflow"
    : metrics && metrics.pageCount > 1 ? "fits-multi-pages" : "optimized-single";
  const label = optimizing ? "Optimizing layout" : fitLabel(metrics);
  const pillTitle = label;

  const showAutoFitButton = Boolean(
    onAutoFit &&
      !optimizing &&
      metrics &&
      (metrics.overflows ||
        metrics.statusKind === "overflow" ||
        metrics.mode !== "smart")
  );

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span
        role="status"
        title={pillTitle}
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors ${TONE_MAP[statusKind]}`}
      >
        {statusKind === "optimizing" ? (
          <Loader2
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 animate-spin"
          />
        ) : statusKind === "optimized-single" ? (
          <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
        ) : statusKind === "overflow" ? (
          <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <FileStack aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
        )}
        <span>{label}</span>
      </span>

      {showAutoFitButton ? (
        <button
          type="button"
          onClick={onAutoFit}
          title="Adjusts margins, font scale, and section spacing to fit cleanly on 1 page"
          className="inline-flex min-h-7 items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-semibold text-ink shadow-2xs transition hover:border-accent/45 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:border-white/[0.12] dark:bg-elevated dark:hover:text-emerald-300"
        >
          <Sparkles aria-hidden="true" className="h-3 w-3 text-accent dark:text-emerald-300" />
          <span>Auto-fit</span>
        </button>
      ) : null}
    </div>
  );
}
