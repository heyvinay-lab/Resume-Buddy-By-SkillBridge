"use client";

import {
  AlertTriangle,
  CheckCircle2,
  FileStack,
  Loader2,
  Minimize2,
} from "lucide-react";
import type { FitMetricsReport, FitStatusKind } from "@/lib/resume/auto-fit";

interface FitStatusBadgeProps {
  metrics?: FitMetricsReport | null;
  optimizing?: boolean;
  compact?: boolean;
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

function formatPillLabel(
  metrics?: FitMetricsReport | null,
  optimizing = false
): string {
  if (optimizing) return "Optimizing layout";
  if (!metrics) return "1 Page · Auto-Fitted";

  const paperLabel = metrics.paperSize === "letter" ? "Letter" : "A4";

  if (metrics.statusKind === "overflow") {
    return metrics.pageCount >= 2
      ? `${metrics.pageCount} Pages · Tight Fit (${metrics.heightMm}mm)`
      : `Content overflow (${metrics.heightMm}mm)`;
  }

  if (metrics.pageCount >= 2) {
    return `${metrics.pageCount} Pages · Multi-Page ${paperLabel}`;
  }

  if (metrics.statusKind === "underfilled") {
    return `1 Page · Underfilled (${metrics.utilizationPct}% fill)`;
  }

  if (metrics.mode === "compact") {
    return `1 Page · Compact Fit (${metrics.utilizationPct}% fill)`;
  }

  if (metrics.mode === "manual") {
    return `1 Page · Manual (${metrics.utilizationPct}% fill)`;
  }

  return `1 Page · Auto-Fitted (${metrics.utilizationPct}% fill)`;
}

export function FitStatusBadge({
  metrics,
  optimizing = false,
  compact = false,
}: FitStatusBadgeProps) {
  const statusKind: FitStatusKind = optimizing
    ? "optimizing"
    : metrics?.statusKind ?? "optimized-single";
  const label = formatPillLabel(metrics, optimizing);

  const detail =
    !optimizing && metrics
      ? `${metrics.bodyFontPt}pt · ${metrics.pagePadYPx}px pad`
      : null;

  return (
    <span
      role="status"
      title={
        metrics
          ? `${metrics.statusLabel} (${metrics.heightMm}mm · ${metrics.utilizationPct}% fill · ${metrics.bodyFontPt}pt · scale ${metrics.fontScale})`
          : label
      }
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
      ) : statusKind === "underfilled" ? (
        <Minimize2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
      ) : (
        <FileStack aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
      )}
      <span>{label}</span>
      {!compact && detail ? (
        <span className="hidden opacity-75 sm:inline"> · {detail}</span>
      ) : null}
    </span>
  );
}
