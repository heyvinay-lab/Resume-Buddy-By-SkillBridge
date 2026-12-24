"use client";

import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  ResumeRenderer,
  type OverflowReport,
} from "@/components/templates/ResumeRenderer";
import type { ResumeTemplateId, TailoredResumeContent } from "@/types/resume";

interface OnboardingPreviewPanelProps {
  templateId: ResumeTemplateId;
  previewContent: TailoredResumeContent;
  isPreviewPending?: boolean;
  showEmptyPlaceholder?: boolean;
  onRequestFullscreen: () => void;
}

/**
 * Dynamic Fit-Page preview container for Onboarding.
 * Computes proportional scaling from actual container width & height without
 * reserving full unscaled A4 page height in the document flow.
 */
export function OnboardingPreviewPanel({
  templateId,
  previewContent,
  isPreviewPending = false,
  showEmptyPlaceholder = false,
  onRequestFullscreen,
}: OnboardingPreviewPanelProps) {
  const [fitMode, setFitMode] = useState<"page" | "width">("page");
  const [manualZoom, setManualZoom] = useState<number | null>(null);
  const [computedFitScale, setComputedFitScale] = useState(1);
  const [overflow, setOverflow] = useState<OverflowReport | null>(null);
  const [pageIndex, setPageIndex] = useState(1);

  const pageCount = overflow?.metrics?.pageCount ?? 1;
  const clampedPageIndex = Math.min(pageIndex, pageCount);
  const effectiveZoomPct = Math.round((manualZoom ?? computedFitScale) * 100);

  const toggleFitMode = () => {
    setManualZoom(null);
    setFitMode((prev) => (prev === "page" ? "width" : "page"));
  };

  return (
    <div className="flex h-full min-h-0 flex-col rounded-[20px] border border-border/90 bg-surface shadow-xs dark:border-white/[0.09] dark:bg-elevated">
      {/* Clean Preview Toolbar: Live preview | A4 - Fit Page + Fullscreen */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border/75 px-3.5 py-2.5 dark:border-white/[0.08]">
        <div className="flex min-w-0 items-center gap-2">
          <p className="font-display text-sm font-semibold text-ink">
            Live preview
          </p>
          {isPreviewPending ? (
            <span className="text-[11px] text-ink-muted">Updating…</span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {pageCount > 1 ? (
            <div className="inline-flex items-center rounded-full border border-border bg-canvas px-1 text-[11px] font-medium text-ink dark:border-white/[0.1] dark:bg-[#0B0B0F]">
              <button
                type="button"
                aria-label="Previous preview page"
                disabled={clampedPageIndex <= 1}
                onClick={() => setPageIndex((p) => Math.max(1, p - 1))}
                className="inline-flex h-7 w-6 items-center justify-center text-ink-muted hover:text-ink disabled:opacity-40"
              >
                <ChevronLeft aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
              <span className="px-1 tabular-nums">
                {clampedPageIndex}/{pageCount}
              </span>
              <button
                type="button"
                aria-label="Next preview page"
                disabled={clampedPageIndex >= pageCount}
                onClick={() => setPageIndex((p) => Math.min(pageCount, p + 1))}
                className="inline-flex h-7 w-6 items-center justify-center text-ink-muted hover:text-ink disabled:opacity-40"
              >
                <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}

          <span className="inline-flex h-8 items-center rounded-full border border-border bg-canvas px-2.5 text-[11px] font-semibold text-ink-muted dark:border-white/[0.1] dark:bg-[#0B0B0F]">
            A4
          </span>

          <div className="inline-flex h-8 items-center rounded-full border border-border bg-canvas p-0.5 text-xs dark:border-white/[0.1] dark:bg-[#0B0B0F]">
            <button
              type="button"
              aria-label="Zoom out preview"
              onClick={() =>
                setManualZoom((prev) =>
                  Math.max(
                    0.35,
                    Number(((prev ?? computedFitScale) - 0.1).toFixed(2))
                  )
                )
              }
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
            >
              <Minus aria-hidden="true" className="h-3 w-3" />
            </button>

            <button
              type="button"
              onClick={toggleFitMode}
              title={
                manualZoom !== null
                  ? `${effectiveZoomPct}% — click to switch Fit mode`
                  : `Toggle Fit Page / Fit Width (${effectiveZoomPct}%)`
              }
              className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-semibold text-ink transition-colors hover:bg-surface dark:hover:bg-elevated"
            >
              <span>
                {manualZoom !== null
                  ? `${effectiveZoomPct}%`
                  : fitMode === "page"
                    ? "Fit Page"
                    : "Fit Width"}
              </span>
            </button>

            <button
              type="button"
              aria-label="Zoom in preview"
              onClick={() =>
                setManualZoom((prev) =>
                  Math.min(
                    1.25,
                    Number(((prev ?? computedFitScale) + 0.1).toFixed(2))
                  )
                )
              }
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
            >
              <Plus aria-hidden="true" className="h-3 w-3" />
            </button>

            {manualZoom !== null ? (
              <button
                type="button"
                aria-label="Reset zoom to fit page"
                onClick={() => {
                  setManualZoom(null);
                  setFitMode("page");
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
              >
                <RotateCcw aria-hidden="true" className="h-3 w-3" />
              </button>
            ) : null}
          </div>

          <button
            type="button"
            aria-label="Fullscreen preview"
            onClick={onRequestFullscreen}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-canvas text-ink-muted transition-colors hover:border-accent/45 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:border-white/[0.1] dark:bg-[#0B0B0F]"
          >
            <Maximize2 aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Bounded Responsive Scaled Document Stage */}
      <div className="studio-desk-bg relative flex min-h-[340px] flex-1 flex-col items-center justify-center overflow-auto p-3 lg:min-h-0">
        <ResumeRenderer
          templateId={templateId}
          spacingMode="auto"
          content={previewContent}
          fitMode={fitMode}
          zoomScale={manualZoom}
          onFitScaleChange={setComputedFitScale}
          onOverflowChange={setOverflow}
          interactiveLinks={false}
          className="flex h-full w-full items-center justify-center"
        />

        {/* Strictly preview-only visual placeholder when draft contains only contact info */}
        {showEmptyPlaceholder ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-6 bottom-6 mx-auto grid w-full max-w-[320px] grid-cols-3 gap-2 rounded-xl border border-dashed border-border/80 bg-surface/90 p-2.5 text-center backdrop-blur-xs dark:border-white/[0.12] dark:bg-elevated/90"
          >
            {["Education", "Projects", "Skills"].map((slot) => (
              <div key={slot} className="space-y-1">
                <div className="mx-auto h-1.5 w-10 rounded-full bg-border dark:bg-white/15" />
                <p className="text-[10px] font-medium text-ink-muted">{slot}</p>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function OnboardingFullscreenPreviewDialog({
  open,
  templateId,
  previewContent,
  onClose,
}: {
  open: boolean;
  templateId: ResumeTemplateId;
  previewContent: TailoredResumeContent;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Live A4 resume preview"
      className="fixed inset-0 z-50 flex flex-col bg-canvas/98 backdrop-blur-sm"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border bg-surface px-4 py-3 dark:border-white/[0.08] dark:bg-[#14141B]">
        <p className="font-display text-sm font-semibold text-ink">
          Live preview · A4
        </p>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-ink transition-colors hover:border-accent/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:border-white/10 dark:bg-elevated"
        >
          <X aria-hidden="true" className="h-4 w-4" />
          <span>Close Preview</span>
        </button>
      </div>
      <div className="studio-desk-bg flex-1 overflow-y-auto p-3 sm:p-6">
        <ResumeRenderer
          templateId={templateId}
          spacingMode="auto"
          content={previewContent}
          fitMode="width"
          interactiveLinks={false}
          className="mx-auto max-w-[794px]"
        />
      </div>
    </div>
  );
}
