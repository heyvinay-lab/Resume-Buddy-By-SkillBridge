"use client";

import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, SlidersHorizontal, X } from "lucide-react";
import { DownloadMenu } from "@/components/preview/DownloadMenu";
import { FitModeSelector } from "@/components/preview/FitModeSelector";
import { FullscreenControl } from "@/components/preview/FullscreenControl";
import { GrayscaleToggle } from "@/components/preview/GrayscaleToggle";
import { ManualLayoutControls } from "@/components/preview/ManualLayoutControls";
import { PaperSizeSelector } from "@/components/preview/PaperSizeSelector";
import { PreviewStatusFeedback } from "@/components/preview/PreviewStatusFeedback";
import { TemplateSelector } from "@/components/preview/TemplateSelector";
import { ZoomControls } from "@/components/preview/ZoomControls";
import type { ResumeTemplateSpec } from "@/components/templates/registry";
import type { PreviewZoomMode } from "@/hooks/usePreviewZoom";
import type { FitMetricsReport } from "@/lib/resume/auto-fit";
import type {
  ActiveResumeTemplateId,
  PaperSize,
  ResumeLayout,
  SpacingMode,
} from "@/types/resume";

interface TemplateWorkspaceHeaderProps {
  selectedTemplateId: ActiveResumeTemplateId;
  selectedSpec: ResumeTemplateSpec;
  onSelectTemplate: (templateId: ActiveResumeTemplateId) => void;
  useTemplateHref: string;
  onUseTemplateClick: () => void;
  exportingDocx: boolean;
  exportingPdf?: boolean;
  exportError?: string | null;
  onDownloadPdf: () => void;
  onDownloadDocx: () => Promise<void> | void;
  onPrint: () => void;
  spacingMode: SpacingMode;
  paperSize: PaperSize;
  grayscale: boolean;
  layout: ResumeLayout;
  manualPanelOpen: boolean;
  onManualPanelOpenChange: (open: boolean) => void;
  onChangeSpacingMode: (mode: SpacingMode) => void;
  onChangePaperSize: (paperSize: PaperSize) => void;
  onToggleGrayscale: (next: boolean) => void;
  onUpdateManualLayout: (patch: Partial<ResumeLayout>) => void;
  onResetLayout: () => void;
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
  isScrolled: boolean;
  onOpenMobileSettings: () => void;
  mobileSettingsOpen: boolean;
  metrics?: FitMetricsReport | null;
  measuring: boolean;
  measureFailed: boolean;
}

export function TemplateWorkspaceHeader({
  selectedTemplateId,
  selectedSpec,
  onSelectTemplate,
  useTemplateHref,
  onUseTemplateClick,
  exportingDocx,
  exportingPdf = false,
  exportError,
  onDownloadPdf,
  onDownloadDocx,
  onPrint,
  spacingMode,
  paperSize,
  grayscale,
  layout,
  manualPanelOpen,
  onManualPanelOpenChange,
  onChangeSpacingMode,
  onChangePaperSize,
  onToggleGrayscale,
  onUpdateManualLayout,
  onResetLayout,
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
  isScrolled,
  onOpenMobileSettings,
  mobileSettingsOpen,
  metrics,
  measuring,
  measureFailed,
}: TemplateWorkspaceHeaderProps) {
  const prefersReducedMotion = useReducedMotion();
  const manualContainerRef = useRef<HTMLDivElement>(null);
  const manualDialogId = useId();

  useEffect(() => {
    if (!manualPanelOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (
        manualContainerRef.current &&
        !manualContainerRef.current.contains(event.target as Node)
      ) {
        onManualPanelOpenChange(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onManualPanelOpenChange(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [manualPanelOpen, onManualPanelOpenChange]);

  return (
    <div
      style={{ top: isFullscreen ? 0 : "var(--rb-header-h, 74px)" }}
      className={`sticky z-30 w-full transition-[background-color,box-shadow,padding,border-color] duration-200 print:hidden ${
        isScrolled
          ? "rb-liquid-glass-dock border-b py-2"
          : "border-b border-transparent bg-transparent pt-2.5 pb-1.5 sm:pt-3 sm:pb-2"
      }`}
    >
      <div
        ref={manualContainerRef}
        className="relative mx-auto w-full max-w-[1680px] px-4 sm:px-6 xl:px-8"
      >
        <div
          data-testid="preview-action-row"
          className="grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-2 md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-3 xl:gap-4"
        >
          {/* GROUP A: Page Identity + Interactive Template Dropdown */}
          <div className="min-w-0">
            <h1 className="font-display text-[22px] font-semibold leading-tight tracking-tight text-ink lg:text-[25px]">
              Templates
            </h1>
            <TemplateSelector
              selectedId={selectedTemplateId}
              onSelect={onSelectTemplate}
            />
          </div>

          {/* GROUP C: Download + Use This Template CTA */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 md:order-3">
            <DownloadMenu
              exportingDocx={exportingDocx}
              exportingPdf={exportingPdf}
              onDownloadPdf={onDownloadPdf}
              onDownloadDocx={onDownloadDocx}
              onPrint={onPrint}
              compactOnMobile
            />

            <Link
              href={useTemplateHref}
              prefetch={false}
              onClick={onUseTemplateClick}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-3 py-2.5 text-xs font-semibold text-primary-ink shadow-[var(--shadow-surface)] transition-[background-color,transform] duration-150 hover:bg-primary-hover active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 max-[359px]:px-2.5 sm:text-sm lg:px-4"
            >
              <span className="hidden lg:inline">Use this template</span>
              <span className="lg:hidden">Use template</span>
              <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
            </Link>
          </div>

          {/* GROUP B: Document Customization Toolbar */}
          <div className="col-span-2 flex min-w-0 justify-center md:order-2 md:col-span-1">
            {/* Desktop (>= 1280px) full connected single-row toolbar */}
            <div
              role="region"
              aria-label="Document customization toolbar"
              className="rb-liquid-glass hidden h-[54px] items-center gap-1 rounded-full border px-2 backdrop-blur-md xl:inline-flex"
            >
              <FitModeSelector
                value={spacingMode}
                onChange={(mode) => {
                  if (mode === "standard") {
                    onChangeSpacingMode("standard");
                    onManualPanelOpenChange(
                      spacingMode === "standard" ? !manualPanelOpen : true
                    );
                  } else {
                    onChangeSpacingMode(mode);
                    onManualPanelOpenChange(false);
                  }
                }}
              />

              <PreviewStatusFeedback
                spacingMode={spacingMode}
                metrics={metrics}
                measuring={measuring}
                measureFailed={measureFailed}
                spec={selectedSpec}
                exportError={exportError}
              />

              <span
                aria-hidden="true"
                className="mx-1 h-5 w-px shrink-0 bg-border dark:bg-white/[0.12]"
              />

              <PaperSizeSelector value={paperSize} onChange={onChangePaperSize} />

              <span
                aria-hidden="true"
                className="mx-1 h-5 w-px shrink-0 bg-border dark:bg-white/[0.12]"
              />

              <GrayscaleToggle checked={grayscale} onChange={onToggleGrayscale} />

              <span
                aria-hidden="true"
                className="mx-1 h-5 w-px shrink-0 bg-border dark:bg-white/[0.12]"
              />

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
                compactButtons
              />

              <span
                aria-hidden="true"
                className="mx-0.5 h-5 w-px shrink-0 bg-border dark:bg-white/[0.12]"
              />

              <FullscreenControl
                isFullscreen={isFullscreen}
                onToggle={onToggleFullscreen}
              />
            </div>

            {/* Tablet (768px..1279px) & Mobile (< 768px) compact single-row toolbar */}
            <div
              role="region"
              aria-label="Compact document controls"
              className="rb-liquid-glass flex h-[52px] w-full items-center justify-between gap-1 rounded-full border px-1.5 py-1 backdrop-blur-md md:inline-flex md:w-auto xl:hidden"
            >
              <FitModeSelector
                variant="dropdown"
                value={spacingMode}
                onChange={(mode) => {
                  onChangeSpacingMode(mode);
                  if (mode === "standard") {
                    onOpenMobileSettings();
                  }
                }}
              />

              <div className="hidden md:inline-flex items-center">
                <PreviewStatusFeedback
                  spacingMode={spacingMode}
                  metrics={metrics}
                  measuring={measuring}
                  measureFailed={measureFailed}
                  spec={selectedSpec}
                  exportError={exportError}
                />
              </div>

              <span
                aria-hidden="true"
                className="mx-0.5 hidden h-5 w-px shrink-0 bg-[#E5E7EB] md:inline-block dark:bg-white/[0.12]"
              />

              <PaperSizeSelector value={paperSize} onChange={onChangePaperSize} />

              <span
                aria-hidden="true"
                className="mx-0.5 hidden h-5 w-px shrink-0 bg-[#E5E7EB] md:inline-block dark:bg-white/[0.12]"
              />

              <button
                type="button"
                onClick={onOpenMobileSettings}
                aria-expanded={mobileSettingsOpen}
                aria-label="Open preview settings"
                title="Document settings"
                className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-xs font-medium text-[#171717] transition-colors hover:bg-[#F7F8FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34D399]/60 md:min-h-10 lg:px-2.5 dark:text-ink dark:hover:bg-white/[0.06]"
              >
                <SlidersHorizontal
                  aria-hidden="true"
                  className="h-3.5 w-3.5 text-[#475569] dark:text-ink-muted"
                />
                <span className="md:hidden lg:inline">Settings</span>
              </button>

              <div className="inline-flex items-center md:hidden lg:inline-flex">
                <span
                  aria-hidden="true"
                  className="mx-0.5 hidden h-5 w-px shrink-0 bg-[#E5E7EB] lg:inline-block dark:bg-white/[0.12]"
                />
                <FullscreenControl
                  isFullscreen={isFullscreen}
                  onToggle={onToggleFullscreen}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Desktop Anchored Manual Controls Popover — right gutter aligned at >= 1280px */}
        <AnimatePresence>
          {spacingMode === "standard" && manualPanelOpen && (
            <motion.div
              id={manualDialogId}
              role="dialog"
              aria-label="Manual layout controls"
              initial={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : { opacity: 0, y: -6, scale: 0.985 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: -6, scale: 0.985 }
              }
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
              }
              className="hidden xl:block absolute right-6 xl:right-8 top-full z-50 mt-2 w-[19.25rem] max-h-[min(78vh,620px)] overflow-y-auto overscroll-contain rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-[0_22px_50px_-14px_rgba(15,23,42,0.2)] dark:border-white/[0.1] dark:bg-[#14141B] dark:shadow-[0_24px_56px_-12px_rgba(0,0,0,0.85)]"
            >
              <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2.5 dark:border-white/[0.08]">
                <div>
                  <p className="text-sm font-semibold text-[#171717] dark:text-ink">
                    Manual layout
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-ink-muted">
                    Typography, margins, and spacing
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onManualPanelOpenChange(false)}
                  aria-label="Close manual layout controls"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#64748B] transition-colors hover:bg-[#F7F8FA] hover:text-[#171717] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34D399]/60 dark:text-ink-muted dark:hover:bg-white/[0.06] dark:hover:text-ink"
                >
                  <X aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>

              <ManualLayoutControls
                layout={layout}
                onUpdateLayout={onUpdateManualLayout}
                onReset={onResetLayout}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
