"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import { PortfolioClassicTemplate } from "@/components/templates/PortfolioClassicTemplate";
import { resolveActiveTemplateId } from "@/components/templates/registry";
import {
  PAPER_DIMENSIONS,
  countExpectedSections,
  resolvePaperSize,
  solveSmartAutoFit,
  type FitMetricsReport,
} from "@/lib/resume/auto-fit";
import {
  paginateFromMeasureDom,
  type ResumePagePlan,
} from "@/lib/resume/pagination";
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
  fitMode?: "width" | "page";
  zoomScale?: number | null;
  onFitScaleChange?: (scale: number) => void;
  onOverflowChange?: (report: OverflowReport) => void;
  onOptimizingChange?: (optimizing: boolean) => void;
  interactiveLinks?: boolean;
  headingTag?: "h1" | "h2";
  syncPrintPageRule?: boolean;
  enablePrintRoot?: boolean;
  className?: string;
}

interface ScaleLayoutState {
  scale: number;
  sheetHeightPx: number;
}

function subscribeNoop() {
  return () => {};
}

function readInlineFitVars(el: HTMLElement): CSSProperties {
  const vars: Record<string, string> = {};
  for (let i = 0; i < el.style.length; i += 1) {
    const prop = el.style[i];
    if (prop && (prop.startsWith("--rb-") || prop === "--resume-accent")) {
      const value = el.style.getPropertyValue(prop);
      if (value) vars[prop] = value;
    }
  }
  return vars as CSSProperties;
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
  fitMode = "width",
  zoomScale = null,
  onFitScaleChange,
  onOverflowChange,
  onOptimizingChange,
  interactiveLinks = true,
  headingTag = "h2",
  syncPrintPageRule = false,
  enablePrintRoot = false,
  className = "",
}: ResumeRendererProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const canonicalMeasureRef = useRef<HTMLDivElement>(null);
  const hasSolvedVisibleRef = useRef(false);
  const solvedKeyRef = useRef<string>("");
  const fontsReadyMeasuredRef = useRef(false);
  const lastStageWidthRef = useRef(0);
  const lastStageHeightRef = useRef(0);
  const prevStructuralKeyRef = useRef<string>("");

  const paperSize = resolvePaperSize(content.layout);
  const paper = PAPER_DIMENSIONS[paperSize];

  const isClient = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const [measureActive, setMeasureActive] = useState(true);
  const [isSolving, setIsSolving] = useState(false);
  const [fitMetrics, setFitMetrics] = useState<FitMetricsReport | null>(null);
  const [pagePlans, setPagePlans] = useState<ResumePagePlan[]>([]);
  const [solvedVars, setSolvedVars] = useState<CSSProperties>({});
  const [layout, setLayout] = useState<ScaleLayoutState>({
    scale: 1,
    sheetHeightPx: paper.heightPx,
  });
  const [stageWidthPx, setStageWidthPx] = useState(0);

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
    styleEl.textContent = `@page { size: ${pageKeyword}; margin: 0; }`;
  }, [syncPrintPageRule, paperSize]);

  const activeTemplateId = resolveActiveTemplateId(templateId);

  const expectedSectionCount = useMemo(
    () => countExpectedSections(content, activeTemplateId, true),
    [content, activeTemplateId]
  );

  const structuralKey = `${activeTemplateId}:${spacingMode}:${JSON.stringify(content.layout ?? null)}`;
  const contentKey = useMemo(
    () =>
      JSON.stringify({
        ...content,
        analysis_snapshot: undefined,
        tailoring_meta: undefined,
      }),
    [content]
  );
  const fullRenderKey = `${structuralKey}::${contentKey}`;

  const onOverflowRef = useRef(onOverflowChange);
  const onOptimizingRef = useRef(onOptimizingChange);
  const onFitScaleRef = useRef(onFitScaleChange);
  useEffect(() => {
    onOverflowRef.current = onOverflowChange;
    onOptimizingRef.current = onOptimizingChange;
    onFitScaleRef.current = onFitScaleChange;
  }, [onOverflowChange, onOptimizingChange, onFitScaleChange]);

  const syncStageScale = useCallback(
    (explicitPageCount?: number) => {
      const stage = stageRef.current;
      const container = paperRef.current?.querySelector(
        ".resume-page-sheet, .resume-page"
      );
      if (!stage || !(container instanceof HTMLElement)) return false;

      const containerWidth = stage.clientWidth;
      if (containerWidth <= 0) return false;
      const containerHeight = stage.clientHeight;
      lastStageWidthRef.current = containerWidth;
      lastStageHeightRef.current = containerHeight;
      setStageWidthPx(containerWidth);

      const activePages = explicitPageCount ?? Math.max(1, pagePlans.length);
      const sheetHeightPx =
        activePages > 1
          ? activePages * paper.heightPx + (activePages - 1) * 24
          : Math.max(paper.heightPx, container.offsetHeight);
      const fitWidthScale = containerWidth / paper.widthPx;
      const fitHeightScale =
        fitMode === "page" && containerHeight > 80
          ? containerHeight / paper.heightPx
          : 1;
      const nextScale =
        fitMode === "page"
          ? Math.max(0.28, Math.min(1, fitWidthScale, fitHeightScale))
          : fitWidthScale < 1
            ? fitWidthScale
            : 1;

      onFitScaleRef.current?.(nextScale);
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
    },
    [fitMode, pagePlans.length, paper.heightPx, paper.widthPx]
  );

  const runSolveAndPaginate = useCallback(() => {
    const measureHost = canonicalMeasureRef.current;
    const container =
      measureHost?.querySelector(".resume-page-sheet") ??
      paperRef.current?.querySelector(".resume-page-sheet");
    if (!(container instanceof HTMLElement)) return false;
    if (container.clientWidth <= 0) {
      hasSolvedVisibleRef.current = false;
      return false;
    }

    const usingCanonicalHost = Boolean(measureHost && measureHost.contains(container));
    const paperEl = paperRef.current;
    const measuredDomScale = usingCanonicalHost
      ? 1
      : paperEl && paper.widthPx > 0
        ? paperEl.getBoundingClientRect().width / paper.widthPx
        : 1;
    const activeScale = measuredDomScale > 0.05 ? measuredDomScale : 1;
    const solved = solveSmartAutoFit(container, {
      spacingMode,
      templateId,
      layout: content.layout,
      expectedSectionCount,
    });

    const singlePageCeiling = paper.safeSingleMaxPx;
    const plans: ResumePagePlan[] =
      solved.naturalHeightPx <= singlePageCeiling
        ? [{ pageNumber: 1, includeHeader: true, leftSections: [], rightSections: [] }]
        : paginateFromMeasureDom({
            containerEl: container,
            paperSize,
            pagePadYPx: solved.pagePadYPx,
            headerGapPx: solved.headerGapPx,
            sectionGapPx: solved.sectionGapPx,
            entryGapPx: solved.entryGapPx,
            headingGapPx: solved.headingGapPx,
            bulletGapPx: solved.paragraphGapPx,
            leftColGapPx: solved.colLeftGapPx,
            rightColGapPx: solved.colRightGapPx,
            activeScale,
          });

    const actualPageCount =
      solved.naturalHeightPx <= singlePageCeiling ? 1 : Math.max(1, plans.length);

    const adjustedMetrics: FitMetricsReport =
      solved.pageCount === actualPageCount
        ? solved
        : {
            ...solved,
            pageCount: actualPageCount,
            overflows: actualPageCount > 1,
            statusKind:
              actualPageCount === 2
                ? "fits-two-pages"
                : actualPageCount > 2
                  ? "fits-multi-pages"
                  : solved.statusKind,
            statusLabel:
              actualPageCount === 2
                ? "Flows to 2 pages cleanly"
                : actualPageCount > 2
                  ? `Flows across ${actualPageCount} pages`
                  : solved.statusLabel,
          };

    const nextVars = readInlineFitVars(container);
    hasSolvedVisibleRef.current = true;
    solvedKeyRef.current = fullRenderKey;
    setIsSolving(false);
    onOptimizingRef.current?.(false);

    setPagePlans(actualPageCount > 1 ? plans : []);
    setSolvedVars(nextVars);
    setFitMetrics((prev) => {
      if (
        prev &&
        prev.naturalHeightPx === adjustedMetrics.naturalHeightPx &&
        prev.fontScale === adjustedMetrics.fontScale &&
        prev.pagePadYPx === adjustedMetrics.pagePadYPx &&
        prev.sectionGapPx === adjustedMetrics.sectionGapPx &&
        prev.colLeftGapPx === adjustedMetrics.colLeftGapPx &&
        prev.colRightGapPx === adjustedMetrics.colRightGapPx &&
        prev.statusKind === adjustedMetrics.statusKind &&
        prev.clipped === adjustedMetrics.clipped &&
        prev.missingContent === adjustedMetrics.missingContent &&
        prev.pageCount === adjustedMetrics.pageCount
      ) {
        return prev;
      }
      return adjustedMetrics;
    });

    onOverflowRef.current?.({
      overflows: adjustedMetrics.overflows,
      heightMm: adjustedMetrics.heightMm,
      isA4Width: true,
      metrics: adjustedMetrics,
    });

    syncStageScale(actualPageCount);
    setMeasureActive(false);
    return true;
  }, [
    content.layout,
    expectedSectionCount,
    fullRenderKey,
    paper.safeSingleMaxPx,
    paper.widthPx,
    paperSize,
    spacingMode,
    syncStageScale,
    templateId,
  ]);

  // Trigger transient canonical measurement portal only when inputs change or fonts settle
  useLayoutEffect(() => {
    if (!isClient) return;
    let cancelled = false;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let rafId = 0;

    const isStructuralChange = prevStructuralKeyRef.current !== structuralKey;
    prevStructuralKeyRef.current = structuralKey;

    if (solvedKeyRef.current === "") {
      // Initial mount starts with measureActive = true
    } else if (isStructuralChange) {
      rafId = window.requestAnimationFrame(() => {
        if (!cancelled) setMeasureActive(true);
      });
    } else {
      setIsSolving(true);
      onOptimizingRef.current?.(true);
      debounceTimer = setTimeout(() => {
        if (!cancelled) setMeasureActive(true);
      }, 85);
    }

    if (!fontsReadyMeasuredRef.current && typeof document !== "undefined" && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (cancelled || fontsReadyMeasuredRef.current) return;
        fontsReadyMeasuredRef.current = true;
        setMeasureActive(true);
      });
    }

    return () => {
      cancelled = true;
      if (debounceTimer) clearTimeout(debounceTimer);
      window.cancelAnimationFrame(rafId);
    };
  }, [structuralKey, contentKey, isClient]);

  // Solve synchronously while canonicalMeasurePortal is temporarily mounted, then unmount before paint
  useLayoutEffect(() => {
    if (!isClient || !measureActive) return;
    runSolveAndPaginate();
  }, [isClient, measureActive, runSolveAndPaginate]);

  // Measure the physical sheets after pagination. The continuous source can
  // legitimately be taller than one sheet.
  useLayoutEffect(() => {
    if (!fitMetrics || measureActive || isSolving || fitMetrics.clipped) return;
    const sheets = paperRef.current?.querySelectorAll<HTMLElement>(
      "[data-rb-screen-page] .resume-container"
    );
    if (!sheets || !Array.from(sheets).some(sheet =>
      sheet.clientWidth > 0 && (sheet.scrollWidth > sheet.clientWidth + 2 ||
        sheet.scrollHeight > paper.heightPx + 2)
    )) return;
    onOverflowRef.current?.({
      overflows: true,
      heightMm: fitMetrics.heightMm,
      isA4Width: true,
      metrics: { ...fitMetrics, clipped: true, overflows: true, statusKind: "overflow" },
    });
  }, [fitMetrics, measureActive, isSolving, paper.heightPx, pagePlans]);

  // Observe ONLY width changes on outer stage (prevents vertical height ResizeObserver loops)
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    let rafId = 0;
    const handleWidthChange = () => {
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        const nextWidth = stage.clientWidth;
        const nextHeight = stage.clientHeight;
        if (nextWidth <= 0) {
          lastStageWidthRef.current = 0;
          lastStageHeightRef.current = 0;
          hasSolvedVisibleRef.current = false;
          return;
        }

        const widthChanged = Math.abs(nextWidth - lastStageWidthRef.current) >= 1;
        const heightChanged =
          fitMode === "page" && Math.abs(nextHeight - lastStageHeightRef.current) >= 2;
        if (!widthChanged && !heightChanged && hasSolvedVisibleRef.current) {
          return;
        }

        if (solvedKeyRef.current !== fullRenderKey) {
          setMeasureActive(true);
        } else {
          hasSolvedVisibleRef.current = true;
          syncStageScale();
        }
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
  }, [fitMode, fullRenderKey, syncStageScale]);

  const isMultipage = pagePlans.length >= 2;
  const pageCount = isMultipage ? pagePlans.length : 1;

  const effectiveScale = zoomScale ?? layout.scale;
  const scaledHeight =
    effectiveScale !== 1 || isMultipage
      ? Math.ceil(layout.sheetHeightPx * effectiveScale)
      : undefined;
  const scaledWidth =
    effectiveScale !== 1 ? Math.ceil(paper.widthPx * effectiveScale) : paper.widthPx;
  const isCenteredZoom = stageWidthPx > 0 && scaledWidth <= stageWidthPx;

  const printPortal =
    enablePrintRoot && isClient && typeof document !== "undefined"
      ? createPortal(
          <div
            aria-hidden="true"
            data-rb-print-root="true"
            data-paper={paperSize}
            className="resume-print-root"
          >
            {isMultipage ? (
              pagePlans.map((plan) => (
                <PortfolioClassicTemplate
                  key={`print-page-${plan.pageNumber}`}
                  content={content}
                  spacingMode={spacingMode}
                  interactiveLinks={true}
                  multipage={true}
                  headingTag={headingTag}
                  pageSlice={plan}
                  pageVars={solvedVars}
                  ariaLabel={`Print sheet page ${plan.pageNumber}`}
                  className="resume-container resume-page shrink-0 bg-white text-left text-gray-800 [overflow-wrap:anywhere]"
                />
              ))
            ) : (
              <PortfolioClassicTemplate
                content={content}
                spacingMode={spacingMode}
                interactiveLinks={true}
                multipage={false}
                headingTag={headingTag}
                pageVars={solvedVars}
                ariaLabel="Print sheet page 1"
                className="resume-container resume-page shrink-0 bg-white text-left text-gray-800 [overflow-wrap:anywhere]"
              />
            )}
          </div>,
          document.body
        )
      : null;

  const canonicalMeasurePortal =
    measureActive && isClient && typeof document !== "undefined"
      ? createPortal(
          <div
            aria-hidden="true"
            inert={true}
            data-rb-canonical-measure="true"
            style={{
              position: "fixed",
              left: 0,
              top: 0,
              width: 0,
              height: 0,
              overflow: "hidden",
              visibility: "hidden",
              pointerEvents: "none",
              zIndex: -50,
            }}
            className="print:hidden"
          >
            <div
              ref={canonicalMeasureRef}
              style={{
                width: `${paper.widthPx}px`,
                minWidth: `${paper.widthPx}px`,
                transform: "none",
              }}
            >
              <PortfolioClassicTemplate
                content={content}
                spacingMode={spacingMode}
                interactiveLinks={false}
                multipage={false}
                headingTag={headingTag}
                ariaLabel="Canonical 1:1 resume layout measurement host"
              />
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      {canonicalMeasurePortal}
      <div
        ref={stageRef}
        data-rb-renderer="true"
        data-rb-ready={fitMetrics && !isSolving ? "true" : "false"}
        data-rb-pages={pageCount}
        className={`w-full print:w-auto ${
          zoomScale == null ? "overflow-x-hidden print:overflow-visible" : ""
        } ${className}`}
      >
        <div
          style={{
            ...(scaledHeight ? { height: `${scaledHeight}px` } : {}),
            width:
              stageWidthPx === 0
                ? `min(100%, ${paper.widthPx}px)`
                : zoomScale == null
                  ? `${Math.min(scaledWidth, stageWidthPx)}px`
                  : isCenteredZoom
                    ? `${scaledWidth}px`
                    : `${Math.max(scaledWidth, stageWidthPx)}px`,
          }}
          className="resume-viewport relative mx-auto overflow-hidden print:!static print:!h-auto print:!w-auto print:overflow-visible"
        >
          <div
            ref={paperRef}
            style={{
              width: `${paper.widthPx}px`,
              transform:
                effectiveScale !== 1
                  ? `scale3d(${effectiveScale}, ${effectiveScale}, 1)`
                  : undefined,
              transformOrigin: "top left",
              backfaceVisibility: effectiveScale !== 1 ? "hidden" : undefined,
            }}
            className={
              effectiveScale !== 1
                ? "resume-paper-layer absolute top-0 left-0 isolate will-change-transform print:!static print:!mx-auto print:!transform-none"
                : "resume-paper-layer relative mx-auto print:!mx-auto print:!transform-none"
            }
          >
            {isMultipage ? (
              <div className="flex flex-col gap-6">
                {pagePlans.map((plan) => (
                  <div
                    key={`screen-page-${plan.pageNumber}`}
                    data-rb-screen-page={plan.pageNumber}
                    className="relative"
                  >
                    <PortfolioClassicTemplate
                      content={content}
                      spacingMode={spacingMode}
                      interactiveLinks={interactiveLinks}
                      multipage={true}
                      headingTag={headingTag}
                      pageSlice={plan}
                      pageVars={solvedVars}
                      className="resume-container resume-page shrink-0 bg-white text-left text-gray-800 shadow-2xl [overflow-wrap:anywhere] print:min-h-0 print:shadow-none"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-3 bottom-2.5 rounded-full border border-slate-200 bg-slate-50/90 px-2 py-0.5 text-[10px] font-medium text-slate-500 select-none print:hidden"
                    >
                      Page {plan.pageNumber} of {pageCount}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div data-rb-screen-page={1} className="relative">
                <PortfolioClassicTemplate
                  content={content}
                  spacingMode={spacingMode}
                  interactiveLinks={interactiveLinks}
                  multipage={false}
                  headingTag={headingTag}
                  pageVars={solvedVars}
                />
              </div>
            )}
          </div>
        </div>
      </div>
      {printPortal}
    </>
  );
}
