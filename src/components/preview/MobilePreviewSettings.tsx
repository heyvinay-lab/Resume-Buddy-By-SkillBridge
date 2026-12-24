"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Maximize2, Minimize2, X } from "lucide-react";
import { FitModeSelector } from "@/components/preview/FitModeSelector";
import { GrayscaleToggle } from "@/components/preview/GrayscaleToggle";
import { ManualLayoutControls } from "@/components/preview/ManualLayoutControls";
import { PaperSizeSelector } from "@/components/preview/PaperSizeSelector";
import { derivePreviewDocumentStatus } from "@/components/preview/PreviewStatusFeedback";
import { ZoomControls } from "@/components/preview/ZoomControls";
import type { PreviewZoomMode } from "@/hooks/usePreviewZoom";
import type { FitMetricsReport } from "@/lib/resume/auto-fit";
import type { PaperSize, ResumeLayout, SpacingMode } from "@/types/resume";

interface MobilePreviewSettingsProps {
  open: boolean;
  onClose: () => void;
  spacingMode: SpacingMode;
  onChangeSpacingMode: (mode: SpacingMode) => void;
  paperSize: PaperSize;
  onChangePaperSize: (paperSize: PaperSize) => void;
  grayscale: boolean;
  onToggleGrayscale: (next: boolean) => void;
  zoomMode: PreviewZoomMode;
  effectiveZoomPct: number;
  canZoomIn: boolean;
  canZoomOut: boolean;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onFitWidth: () => void;
  onFitPage: () => void;
  onSelectZoomPct: (pct: number) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  layout: ResumeLayout;
  onUpdateManualLayout: (patch: Partial<ResumeLayout>) => void;
  onResetLayout: () => void;
  metrics?: FitMetricsReport | null;
  measuring: boolean;
  measureFailed: boolean;
}

export function MobilePreviewSettings({
  open,
  onClose,
  spacingMode,
  onChangeSpacingMode,
  paperSize,
  onChangePaperSize,
  grayscale,
  onToggleGrayscale,
  zoomMode,
  effectiveZoomPct,
  canZoomIn,
  canZoomOut,
  onZoomOut,
  onZoomIn,
  onFitWidth,
  onFitPage,
  onSelectZoomPct,
  isFullscreen,
  onToggleFullscreen,
  layout,
  onUpdateManualLayout,
  onResetLayout,
  metrics,
  measuring,
  measureFailed,
}: MobilePreviewSettingsProps) {
  const prefersReducedMotion = useReducedMotion();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const status = derivePreviewDocumentStatus({
    spacingMode,
    metrics,
    measuring,
    measureFailed,
  });

  useEffect(() => {
    if (!open) return;
    closeButtonRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Preview settings"
          className="fixed inset-0 z-50 flex items-end xl:hidden print:hidden"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
            onClick={onClose}
            aria-hidden="true"
            className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
          />

          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { y: "100%" }}
            animate={{ y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { y: "100%" }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
            }
            className="relative z-10 max-h-[84dvh] w-full overflow-y-auto overscroll-contain rounded-t-3xl border-t border-[#E5E7EB] bg-white px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3 shadow-2xl md:mx-auto md:mb-4 md:max-w-lg md:rounded-3xl md:border dark:border-white/[0.1] dark:bg-[#14141B]"
          >
            <div
              aria-hidden="true"
              className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#E5E7EB] md:hidden dark:bg-white/[0.16]"
            />

            <div className="mb-4 flex items-center justify-between border-b border-[#E5E7EB] pb-3 dark:border-white/[0.08]">
              <div>
                <h2 className="font-display text-base font-semibold text-[#171717] dark:text-ink">
                  Document settings
                </h2>
                <p className="text-xs text-[#64748B] dark:text-ink-muted">
                  {status.label}
                </p>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label="Close document settings"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#E5E7EB] text-[#64748B] transition-colors hover:bg-[#F7F8FA] hover:text-[#171717] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34D399]/60 dark:border-white/[0.1] dark:text-ink-muted dark:hover:bg-white/[0.06] dark:hover:text-ink"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl border border-[#E5E7EB] bg-[#F7F8FA] p-3 dark:border-white/[0.08] dark:bg-white/[0.03]">
                <span className="mb-2 block text-xs font-medium text-[#64748B] dark:text-ink-muted">
                  Fit mode
                </span>
                <FitModeSelector value={spacingMode} onChange={onChangeSpacingMode} />
              </div>

              <div className="rounded-2xl border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 py-2 dark:border-white/[0.08] dark:bg-white/[0.03]">
                <div className="flex items-center justify-between py-1">
                  <span className="text-[13px] font-medium text-[#475569] dark:text-ink-muted">
                    Paper size
                  </span>
                  <PaperSizeSelector value={paperSize} onChange={onChangePaperSize} />
                </div>

                <div className="border-t border-[#E5E7EB] py-1 dark:border-white/[0.08]">
                  <GrayscaleToggle
                    checked={grayscale}
                    onChange={onToggleGrayscale}
                    fullWidth
                  />
                </div>

                <div className="flex items-center justify-between border-t border-[#E5E7EB] py-1 dark:border-white/[0.08]">
                  <span className="text-[13px] font-medium text-[#475569] dark:text-ink-muted">
                    Preview zoom
                  </span>
                  <ZoomControls
                    zoomMode={zoomMode}
                    effectiveZoomPct={effectiveZoomPct}
                    canZoomIn={canZoomIn}
                    canZoomOut={canZoomOut}
                    onZoomOut={onZoomOut}
                    onZoomIn={onZoomIn}
                    onFitWidth={onFitWidth}
                    onFitPage={onFitPage}
                    onSelectZoomPct={onSelectZoomPct}
                  />
                </div>

                <div className="flex items-center justify-between border-t border-[#E5E7EB] py-1.5 dark:border-white/[0.08]">
                  <span className="text-[13px] font-medium text-[#475569] dark:text-ink-muted">
                    Fullscreen workspace
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onToggleFullscreen();
                    }}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-medium text-[#171717] hover:bg-[#F7F8FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34D399]/60 dark:border-white/[0.12] dark:bg-[#1B1B24] dark:text-ink"
                  >
                    {isFullscreen ? (
                      <>
                        <Minimize2 aria-hidden="true" className="h-3.5 w-3.5" />
                        <span>Exit fullscreen</span>
                      </>
                    ) : (
                      <>
                        <Maximize2 aria-hidden="true" className="h-3.5 w-3.5" />
                        <span>Enter fullscreen</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 dark:border-white/[0.08] dark:bg-white/[0.02]">
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-ink-muted">
                  Manual typography &amp; spacing
                </p>
                <ManualLayoutControls
                  layout={layout}
                  onUpdateLayout={onUpdateManualLayout}
                  onReset={onResetLayout}
                  compact
                />
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
