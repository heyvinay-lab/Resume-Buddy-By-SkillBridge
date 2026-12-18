"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ClassicAtsTemplate } from "@/components/templates/ClassicAtsTemplate";
import { PortfolioV1Template } from "@/components/templates/PortfolioV1Template";
import { StructuredTemplate } from "@/components/templates/StructuredTemplate";
import {
  MM_TO_PX,
  PAPER_DIMENSIONS,
  PRINT_MULTI_MARGIN_MM,
  countExpectedSections,
  resolvePaperSize,
  solveSmartAutoFit,
  type FitMetricsReport,
} from "@/lib/resume/auto-fit";
import type {
  ResumeTemplateId,
  SpacingMode,
  TailoredResumeContent,
} from "@/types/resume";

export interface OverflowReport {
  overflows: boolean;
  heightMm: number;
  isA4Width: boolean;
  metrics?: FitMetricsReport;
}

interface ResumeRendererProps {
  templateId: ResumeTemplateId;
  spacingMode: SpacingMode;
  content: TailoredResumeContent;
  onOverflowChange?: (report: OverflowReport) => void;
  onOptimizingChange?: (optimizing: boolean) => void;
  interactiveLinks?: boolean;
  headingTag?: "h1" | "h2";
  syncPrintPageRule?: boolean;
  className?: string;
}

interface ScaleLayoutState {
  scale: number;
  sheetHeightPx: number;
}

/**
 * Shared proportional A4 Smart Auto Fit renderer used across Studio,
 * Template Preview, Public Shared Resume, Onboarding, and Dashboard cards.
 * Zoom scale applies exclusively via `transform: scale3d(...)` on the outer
 * paper wrapper so typography/spacing layout metrics remain identical across
 * mobile, desktop, print, and PDF export.
 */
export function ResumeRenderer({
  templateId,
  spacingMode,
  content,
  onOverflowChange,
  onOptimizingChange,
  interactiveLinks = true,
  headingTag = "h2",
  syncPrintPageRule = false,
  className = "",
}: ResumeRendererProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const hasSolvedVisibleRef = useRef(false);
  const lastStageWidthRef = useRef(0);
  const prevStructuralKeyRef = useRef<string>("");

  const paperSize = resolvePaperSize(content.layout);
  const paper = PAPER_DIMENSIONS[paperSize];

  const [fitMetrics, setFitMetrics] = useState<FitMetricsReport | null>(null);
  const [layout, setLayout] = useState<ScaleLayoutState>({
    scale: 1,
    sheetHeightPx: paper.heightPx,
  });

  useEffect(() => {
    if (!syncPrintPageRule || typeof document === "undefined") return;
    const styleId = "rb-dynamic-page-rule";
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    const pageKeyword = paperSize === "letter" ? "letter portrait" : "A4 portrait";
    styleEl.textContent = `@media print { @page { size: ${pageKeyword}; margin: 0; } @page resume-multipage { size: ${pageKeyword}; margin: 12mm 0; } }`;
  }, [syncPrintPageRule, paperSize]);

  const useDedicatedMarkup =
    !content.volunteer?.length &&
    !content.publications?.length &&
    !content.custom_sections?.length &&
    !content.contact.social_links?.length &&
    !(content.layout?.section_order?.length) &&
    (templateId === "portfolio-v1" || templateId === "classic-ats");

  const expectedSectionCount = useMemo(
    () => countExpectedSections(content, templateId, useDedicatedMarkup),
    [content, templateId, useDedicatedMarkup]
  );

  const structuralKey = `${templateId}:${spacingMode}:${JSON.stringify(content.layout ?? null)}`;
  const contentKey = useMemo(() => JSON.stringify(content), [content]);

  const onOverflowRef = useRef(onOverflowChange);
  const onOptimizingRef = useRef(onOptimizingChange);
  useEffect(() => {
    onOverflowRef.current = onOverflowChange;
    onOptimizingRef.current = onOptimizingChange;
  }, [onOverflowChange, onOptimizingChange]);

  const syncStageScale = useCallback(() => {
    const stage = stageRef.current;
    const container = paperRef.current?.querySelector(".resume-container");
    if (!stage || !(container instanceof HTMLElement)) return false;

    const containerWidth = stage.clientWidth;
    if (containerWidth <= 0) return false;
    lastStageWidthRef.current = containerWidth;

    const sheetHeightPx = Math.max(paper.heightPx, container.offsetHeight);
    const nextScale =
      containerWidth < paper.widthPx ? containerWidth / paper.widthPx : 1;

    setLayout((prev) => {
      if (
        Math.abs(prev.scale - nextScale) < 0.002 &&
        Math.abs(prev.sheetHeightPx - sheetHeightPx) < 1
      ) {
        return prev;
      }
      return { scale: nextScale, sheetHeightPx };
    });
    return true;
  }, [paper.heightPx, paper.widthPx]);

  // Re-run bounded Auto-Fit solver only when content, template, mode, or layout visibility/order changes
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const container = paperRef.current?.querySelector(".resume-container");
    if (!stage || !(container instanceof HTMLElement)) return;

    let cancelled = false;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let rafId = 0;

    const runSolve = () => {
      if (cancelled) return;
      if (stage.clientWidth <= 0 || container.clientWidth <= 0) {
        hasSolvedVisibleRef.current = false;
        return;
      }

      const solved = solveSmartAutoFit(container, {
        spacingMode,
        templateId,
        layout: content.layout,
        expectedSectionCount,
      });

      hasSolvedVisibleRef.current = true;
      onOptimizingRef.current?.(false);

      setFitMetrics((prev) => {
        if (
          prev &&
          prev.naturalHeightPx === solved.naturalHeightPx &&
          prev.fontScale === solved.fontScale &&
          prev.pagePadYPx === solved.pagePadYPx &&
          prev.sectionGapPx === solved.sectionGapPx &&
          prev.colLeftGapPx === solved.colLeftGapPx &&
          prev.colRightGapPx === solved.colRightGapPx &&
          prev.statusKind === solved.statusKind &&
          prev.pageCount === solved.pageCount
        ) {
          return prev;
        }
        return solved;
      });

      onOverflowRef.current?.({
        overflows: solved.overflows,
        heightMm: solved.heightMm,
        isA4Width: true,
        metrics: solved,
      });

      syncStageScale();
    };

    const isStructuralChange = prevStructuralKeyRef.current !== structuralKey;
    prevStructuralKeyRef.current = structuralKey;

    if (isStructuralChange || !hasSolvedVisibleRef.current) {
      runSolve();
    } else {
      onOptimizingRef.current?.(true);
      debounceTimer = setTimeout(() => {
        rafId = window.requestAnimationFrame(runSolve);
      }, 85);
    }

    let fontDone = false;
    if (typeof document !== "undefined" && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (cancelled || fontDone) return;
        fontDone = true;
        if (stage.clientWidth > 0 && container.clientWidth > 0) {
          runSolve();
        }
      });
    }

    return () => {
      cancelled = true;
      if (debounceTimer) clearTimeout(debounceTimer);
      window.cancelAnimationFrame(rafId);
    };
  }, [
    structuralKey,
    contentKey,
    spacingMode,
    templateId,
    content.layout,
    expectedSectionCount,
    syncStageScale,
  ]);

  // Observe ONLY width changes on outer stage (prevents vertical height ResizeObserver loops)
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    let rafId = 0;
    const handleWidthChange = () => {
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        const nextWidth = stage.clientWidth;
        if (nextWidth <= 0) {
          lastStageWidthRef.current = 0;
          hasSolvedVisibleRef.current = false;
          return;
        }

        const widthChanged = Math.abs(nextWidth - lastStageWidthRef.current) >= 1;
        if (!widthChanged && hasSolvedVisibleRef.current) {
          return;
        }

        if (!hasSolvedVisibleRef.current) {
          const container = paperRef.current?.querySelector(".resume-container");
          if (container instanceof HTMLElement && container.clientWidth > 0) {
            const solved = solveSmartAutoFit(container, {
              spacingMode,
              templateId,
              layout: content.layout,
              expectedSectionCount,
            });
            hasSolvedVisibleRef.current = true;
            setFitMetrics(solved);
            onOverflowRef.current?.({
              overflows: solved.overflows,
              heightMm: solved.heightMm,
              isA4Width: true,
              metrics: solved,
            });
          }
        }
        syncStageScale();
      });
    };

    handleWidthChange();
    const observer = new ResizeObserver(handleWidthChange);
    observer.observe(stage);
    window.addEventListener("resize", handleWidthChange);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener("resize", handleWidthChange);
    };
  }, [spacingMode, templateId, content.layout, expectedSectionCount, syncStageScale]);

  // Strict Section 4 rule: determine page count strictly from inner content height
  const measuredContentHeight = fitMetrics?.naturalHeightPx ?? 0;
  const pageCount =
    measuredContentHeight > paper.breakThresholdPx
      ? Math.max(2, Math.ceil(measuredContentHeight / paper.heightPx))
      : 1;
  const isMultipage = pageCount >= 2;

  const pageGuideOffsets = useMemo(() => {
    if (!isMultipage || !fitMetrics) return [];
    const offsets: number[] = [];
    const printMarginPx = Math.round(PRINT_MULTI_MARGIN_MM * MM_TO_PX);
    for (let p = 1; p < pageCount; p++) {
      offsets.push(printMarginPx + p * paper.printPageBodyPx);
    }
    return offsets;
  }, [isMultipage, fitMetrics, pageCount, paper.printPageBodyPx]);

  const scaledHeight =
    layout.scale < 1 ? Math.ceil(layout.sheetHeightPx * layout.scale) : undefined;

  return (
    <div ref={stageRef} className={`w-full print:w-auto ${className}`}>
      <div
        style={scaledHeight ? { height: `${scaledHeight}px` } : undefined}
        className="resume-viewport relative w-full overflow-hidden print:!static print:!h-auto print:overflow-visible"
      >
        <div
          ref={paperRef}
          style={{
            width: `${paper.widthPx}px`,
            transform:
              layout.scale < 1
                ? `scale3d(${layout.scale}, ${layout.scale}, 1)`
                : undefined,
            transformOrigin: "top left",
            backfaceVisibility: layout.scale < 1 ? "hidden" : undefined,
          }}
          className={
            layout.scale < 1
              ? "resume-paper-layer absolute top-0 left-0 isolate will-change-transform print:!static print:!mx-auto print:!transform-none"
              : "resume-paper-layer relative mx-auto print:!mx-auto print:!transform-none"
          }
        >
          {!useDedicatedMarkup ? (
            <StructuredTemplate
              content={content}
              templateId={templateId}
              spacingMode={spacingMode}
              interactiveLinks={interactiveLinks}
              multipage={isMultipage}
              headingTag={headingTag}
            />
          ) : templateId === "classic-ats" ? (
            <ClassicAtsTemplate
              content={content}
              spacingMode={spacingMode}
              interactiveLinks={interactiveLinks}
              multipage={isMultipage}
            />
          ) : (
            <PortfolioV1Template
              content={content}
              spacingMode={spacingMode}
              interactiveLinks={interactiveLinks}
              multipage={isMultipage}
            />
          )}

          {pageGuideOffsets.map((topPx, idx) => (
            <div
              key={topPx}
              aria-hidden="true"
              style={{ top: `${topPx}px` }}
              className="pointer-events-none absolute inset-x-0 z-20 flex items-center select-none print:hidden"
            >
              <div className="h-px flex-1 border-t border-dashed border-[#047857]/55" />
              <span className="rounded-full border border-[#047857]/35 bg-white/95 px-2.5 py-0.5 text-[10px] font-semibold text-[#047857] shadow-xs">
                Page {idx + 2} begins
              </span>
              <div className="h-px flex-1 border-t border-dashed border-[#047857]/55" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
