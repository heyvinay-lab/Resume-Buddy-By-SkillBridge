"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { SharedHeader } from "@/components/navigation/SharedHeader";
import { MobilePreviewSettings } from "@/components/preview/MobilePreviewSettings";
import { ResumeCanvas } from "@/components/preview/ResumeCanvas";
import { TemplateWorkspaceHeader } from "@/components/preview/TemplateWorkspaceHeader";
import type { OverflowReport } from "@/components/templates/ResumeRenderer";
import {
  checkTemplateCompatibility,
  DEFAULT_RESUME_TEMPLATE_ID,
  findTemplateSpec,
  resolveActiveTemplateId,
} from "@/components/templates/registry";
import { usePreviewFullscreen } from "@/hooks/usePreviewFullscreen";
import { usePreviewZoom } from "@/hooks/usePreviewZoom";
import { useResponsivePreview } from "@/hooks/useResponsivePreview";
import { buildSignInHref } from "@/lib/auth/return-path";
import { readAuthHint, subscribeAuthHint } from "@/lib/auth/session-hint";
import {
  DEFAULT_RESUME_LAYOUT,
  resetFormattingLayout,
} from "@/lib/resume/document";
import { triggerPrintPdfExport } from "@/lib/resume/export-pdf";
import {
  buildCreateFromPreviewHref,
  savePreviewLayoutPreset,
} from "@/lib/resume/preview-preset";
import { SAMPLE_PORTFOLIO_RESUME } from "@/lib/sample-resume";
import type {
  ActiveResumeTemplateId,
  PaperSize,
  ResumeLayout,
  ResumeTemplateId,
  SpacingMode,
} from "@/types/resume";

interface SampleResumePageProps {
  initialTemplate: ResumeTemplateId;
}

export function SampleResumePage({ initialTemplate }: SampleResumePageProps) {
  const hasSessionHint = useSyncExternalStore(
    subscribeAuthHint,
    readAuthHint,
    () => false
  );
  const [authResolved, setAuthResolved] = useState<boolean | null>(null);
  const isAuthenticated = authResolved ?? hasSessionHint;

  const [selectedTemplateId, setSelectedTemplateId] =
    useState<ActiveResumeTemplateId>(() => resolveActiveTemplateId(initialTemplate));
  const selectedSpec = findTemplateSpec(selectedTemplateId);

  const [spacingMode, setSpacingMode] = useState<SpacingMode>("auto");
  const [paperSize, setPaperSize] = useState<PaperSize>("a4");
  const [grayscalePreview, setGrayscalePreview] = useState(false);
  const [customLayout, setCustomLayout] = useState<ResumeLayout | null>(null);
  const [manualPanelOpen, setManualPanelOpen] = useState(false);
  const [mobileSettingsOpen, setMobileSettingsOpen] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [compatibilityNotice, setCompatibilityNotice] = useState<string | null>(null);

  const [overflow, setOverflow] = useState<OverflowReport | null>(null);
  const [measuring, setMeasuring] = useState(true);
  const [measureFailed, setMeasureFailed] = useState(false);

  const rootContainerRef = useRef<HTMLDivElement>(null);
  const useTemplateLockRef = useRef(false);
  const { isFullscreen, toggleFullscreen } = usePreviewFullscreen(rootContainerRef);
  const { isScrolled } = useResponsivePreview();
  const zoom = usePreviewZoom(paperSize);

  // Respect existing navigation's dynamic height without modifying navbar files
  useEffect(() => {
    const container = rootContainerRef.current;
    if (!container || typeof window === "undefined") return;

    const syncNavbarHeight = () => {
      const headerEl = document.querySelector("header");
      if (headerEl) {
        const height = Math.round(headerEl.getBoundingClientRect().height);
        if (height > 0) {
          container.style.setProperty("--rb-header-h", `${height}px`);
        }
      }
    };

    syncNavbarHeight();
    const headerEl = document.querySelector("header");
    const observer =
      headerEl && typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(syncNavbarHeight)
        : null;
    if (headerEl && observer) {
      observer.observe(headerEl);
    }
    window.addEventListener("resize", syncNavbarHeight);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", syncNavbarHeight);
    };
  }, [isFullscreen]);

  const baseLayout = customLayout ?? DEFAULT_RESUME_LAYOUT;
  const effectiveLayout = useMemo<ResumeLayout>(
    () => ({
      ...baseLayout,
      paper_size: paperSize,
    }),
    [baseLayout, paperSize]
  );

  const previewContent = useMemo(
    () => ({
      ...SAMPLE_PORTFOLIO_RESUME,
      layout: effectiveLayout,
    }),
    [effectiveLayout]
  );

  const handleSelectTemplate = useCallback(
    (nextTemplateId: ActiveResumeTemplateId) => {
      const compatibility = checkTemplateCompatibility(nextTemplateId, effectiveLayout);
      if (!compatibility.compatible) {
        const nextSpec = findTemplateSpec(nextTemplateId);
        setCompatibilityNotice(
          `${nextSpec.shortName} adjusted ${compatibility.incompatibleFields.join(", ")} to fit.`
        );
        setPaperSize(nextSpec.defaultConfig.paperSize);
      } else {
        setCompatibilityNotice(null);
      }
      setSelectedTemplateId(nextTemplateId);
    },
    [effectiveLayout]
  );

  const handleOverflowChange = useCallback((report: OverflowReport) => {
    setOverflow(report);
    const invalid =
      report.metrics != null &&
      (!Number.isFinite(report.metrics.naturalHeightPx) ||
        report.metrics.naturalHeightPx <= 0);
    setMeasureFailed(invalid);
    setMeasuring(false);
  }, []);

  const handleOptimizingChange = useCallback((optimizing: boolean) => {
    if (optimizing) {
      setMeasuring(true);
      setMeasureFailed(false);
    }
  }, []);

  useEffect(() => {
    if (!measuring) return;
    const timeoutId = window.setTimeout(() => {
      setMeasureFailed(true);
      setMeasuring(false);
    }, 5000);
    return () => window.clearTimeout(timeoutId);
  }, [measuring]);

  const updateManualLayout = useCallback(
    (patch: Partial<ResumeLayout>) => {
      setSpacingMode("standard");
      setCustomLayout((prev) => ({
        ...(prev ?? DEFAULT_RESUME_LAYOUT),
        paper_size: paperSize,
        ...patch,
      }));
    },
    [paperSize]
  );

  const handleResetLayout = useCallback(() => {
    setSpacingMode("auto");
    setPaperSize("a4");
    setGrayscalePreview(false);
    setManualPanelOpen(false);
    setExportError(null);
    setCompatibilityNotice(null);
    setCustomLayout((prev) => (prev ? resetFormattingLayout(prev) : null));
  }, []);

  const handlePrint = useCallback(async () => {
    if (exportingPdf) return;
    setExportError(null);
    setExportingPdf(true);
    try {
      await triggerPrintPdfExport({
        content: previewContent,
        resumeTitle: selectedSpec.name,
        beforePrint: async () => {
          for (let i = 0; i < 35; i += 1) {
            const node = document.querySelector<HTMLElement>('[data-rb-renderer="true"]');
            if (node && node.getAttribute("data-rb-ready") === "true") {
              await new Promise<void>((r) =>
                window.requestAnimationFrame(() => window.requestAnimationFrame(() => r()))
              );
              return;
            }
            await new Promise<void>((r) => window.setTimeout(r, 40));
          }
        },
        onStatusChange: (nextStatus, msg) => {
          if (nextStatus === "error" && msg) {
            setExportError(msg);
          }
        },
      });
    } finally {
      setExportingPdf(false);
    }
  }, [exportingPdf, previewContent, selectedSpec.name]);

  const handleDownloadDocx = useCallback(async () => {
    if (exportingDocx) return;
    setExportError(null);
    setExportingDocx(true);
    try {
      const { downloadResumeDocx } = await import("@/lib/resume/export-docx");
      await downloadResumeDocx(previewContent, selectedTemplateId, selectedSpec.id);
    } catch {
      setExportError("Could not generate Word (.docx) file. Please try again.");
    } finally {
      setExportingDocx(false);
    }
  }, [exportingDocx, previewContent, selectedTemplateId, selectedSpec.id]);

  const handleUseTemplateClick = useCallback(() => {
    if (useTemplateLockRef.current) return;
    useTemplateLockRef.current = true;
    savePreviewLayoutPreset(spacingMode, effectiveLayout);
    window.setTimeout(() => {
      useTemplateLockRef.current = false;
    }, 800);
  }, [spacingMode, effectiveLayout]);

  const createHref = useMemo(
    () =>
      buildCreateFromPreviewHref({
        templateId: selectedTemplateId ?? DEFAULT_RESUME_TEMPLATE_ID,
        spacingMode,
        paperSize,
        font: effectiveLayout.font,
      }),
    [selectedTemplateId, spacingMode, paperSize, effectiveLayout.font]
  );

  const useTemplateHref = isAuthenticated
    ? createHref
    : buildSignInHref(createHref);

  return (
    <div
      ref={rootContainerRef}
      className={
        isFullscreen
          ? "studio-desk-bg fixed inset-0 z-50 overflow-y-auto text-ink print:static print:overflow-visible print:bg-white"
          : "studio-desk-bg min-h-screen text-ink print:min-h-0 print:bg-white"
      }
    >
      {!isFullscreen && (
        <SharedHeader onAuthChange={(signedIn) => setAuthResolved(signedIn)} />
      )}

      <main
        id="main-content"
        className="w-full pb-8 print:m-0 print:max-w-none print:p-0"
      >
        <TemplateWorkspaceHeader
          selectedTemplateId={selectedTemplateId}
          selectedSpec={selectedSpec}
          onSelectTemplate={handleSelectTemplate}
          useTemplateHref={useTemplateHref}
          onUseTemplateClick={handleUseTemplateClick}
          exportingDocx={exportingDocx}
          exportingPdf={exportingPdf}
          exportError={exportError ?? compatibilityNotice}
          onDownloadPdf={handlePrint}
          onDownloadDocx={handleDownloadDocx}
          onPrint={handlePrint}
          spacingMode={spacingMode}
          paperSize={paperSize}
          grayscale={grayscalePreview}
          layout={effectiveLayout}
          manualPanelOpen={manualPanelOpen}
          onManualPanelOpenChange={setManualPanelOpen}
          onChangeSpacingMode={setSpacingMode}
          onChangePaperSize={setPaperSize}
          onToggleGrayscale={setGrayscalePreview}
          onUpdateManualLayout={updateManualLayout}
          onResetLayout={handleResetLayout}
          zoomMode={zoom.zoomMode}
          effectiveZoomPct={zoom.effectiveZoomPct}
          canZoomIn={zoom.canZoomIn}
          canZoomOut={zoom.canZoomOut}
          onZoomOut={zoom.zoomOut}
          onZoomIn={zoom.zoomIn}
          onFitWidth={zoom.setFitWidth}
          onFitPage={zoom.setFitPage}
          onSelectZoomPct={zoom.setZoomPct}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          isScrolled={isScrolled}
          onOpenMobileSettings={() => setMobileSettingsOpen(true)}
          mobileSettingsOpen={mobileSettingsOpen}
          metrics={overflow?.metrics}
          measuring={measuring}
          measureFailed={measureFailed}
        />

        <ResumeCanvas
          templateId={selectedTemplateId}
          spacingMode={spacingMode}
          content={previewContent}
          grayscale={grayscalePreview}
          zoomScale={zoom.zoomScale}
          onFitScaleChange={zoom.onFitScaleChange}
          onOverflowChange={handleOverflowChange}
          onOptimizingChange={handleOptimizingChange}
          metrics={overflow?.metrics}
          measureFailed={measureFailed}
          exportError={exportError}
          onSwitchCompact={() => setSpacingMode("compact")}
          onResetLayout={handleResetLayout}
        />
      </main>

      <MobilePreviewSettings
        open={mobileSettingsOpen}
        onClose={() => setMobileSettingsOpen(false)}
        spacingMode={spacingMode}
        onChangeSpacingMode={setSpacingMode}
        paperSize={paperSize}
        onChangePaperSize={setPaperSize}
        grayscale={grayscalePreview}
        onToggleGrayscale={setGrayscalePreview}
        zoomMode={zoom.zoomMode}
        effectiveZoomPct={zoom.effectiveZoomPct}
        canZoomIn={zoom.canZoomIn}
        canZoomOut={zoom.canZoomOut}
        onZoomOut={zoom.zoomOut}
        onZoomIn={zoom.zoomIn}
        onFitWidth={zoom.setFitWidth}
        onFitPage={zoom.setFitPage}
        onSelectZoomPct={zoom.setZoomPct}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        layout={effectiveLayout}
        onUpdateManualLayout={updateManualLayout}
        onResetLayout={handleResetLayout}
        metrics={overflow?.metrics}
        measuring={measuring}
        measureFailed={measureFailed}
      />
    </div>
  );
}
