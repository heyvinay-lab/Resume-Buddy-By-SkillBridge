import { DEFAULT_RESUME_LAYOUT, ENTRY_SECTIONS, resumeSectionIds, type EntrySection } from "@/lib/resume/document";
import type { ResumeLayout, ResumeTemplateId, SpacingMode, TailoredResumeContent } from "@/types/resume";

/** Exact A4 geometry at 96 CSS DPI (210mm x 297mm). */
export const MM_TO_PX = 96 / 25.4;
export const A4_WIDTH_PX = 794;
export const A4_HEIGHT_PX = 1123;
/** Safe ceiling on 1-page print height so Chromium never creates a trailing blank page 2. */
export const A4_SAFE_SINGLE_MAX_PX = 1116;
/** Target bottom range (~90%–99%) for well-populated 1-page resumes. */
export const A4_TARGET_MIN_FILL_PX = 1011;
export const A4_TARGET_IDEAL_PX = 1094;
/** Below ~78% utilization at max readability caps, report "Underfilled page" cleanly. */
export const A4_UNDERFILL_FLOOR_PX = 875;
/** Printable body budget per page during multi-page export (`297mm - 2 * 12mm` print margins). */
export const PRINT_MULTI_MARGIN_MM = 12;
export const PRINT_PAGE_BODY_PX = Math.round((297 - PRINT_MULTI_MARGIN_MM * 2) * MM_TO_PX);

export type FitMode = "smart" | "compact" | "manual";

export type FitStatusKind =
  | "optimizing"
  | "optimized-single"
  | "underfilled"
  | "fits-two-pages"
  | "fits-multi-pages"
  | "overflow";

export interface FitTokens {
  bodyFontPt: number;
  headingScale: number;
  lineHeight: number;
  marginTopMm: number;
  marginRightMm: number;
  marginBottomMm: number;
  marginSideMm: number;
  headerGapPx: number;
  sectionGapPx: number;
  headingGapPx: number;
  entryGapPx: number;
  paragraphGapPx: number;
  colLeftGapPx: number;
  colRightGapPx: number;
  colGapPx: number;
}

export interface FitMetricsReport extends FitTokens {
  mode: FitMode;
  naturalHeightPx: number;
  innerContentPx: number;
  heightMm: number;
  pageCount: number;
  utilizationPct: number;
  clipped: boolean;
  missingContent: boolean;
  isA4Width: boolean;
  overflows: boolean;
  statusKind: FitStatusKind;
  statusLabel: string;
}

export interface SolveAutoFitOptions {
  spacingMode?: SpacingMode;
  templateId?: ResumeTemplateId;
  layout?: ResumeLayout;
  expectedSectionCount?: number;
}

const SMART_BASELINE: FitTokens = {
  bodyFontPt: 10.5,
  headingScale: 1.06,
  lineHeight: 1.42,
  marginTopMm: 14,
  marginRightMm: 15,
  marginBottomMm: 14,
  marginSideMm: 15,
  headerGapPx: 14,
  sectionGapPx: 15,
  headingGapPx: 6,
  entryGapPx: 10,
  paragraphGapPx: 4,
  colLeftGapPx: 15,
  colRightGapPx: 15,
  colGapPx: 24,
};

/** Bounded aesthetic expansion ceiling for underfilled resumes (no artificial over-stretching). */
const SMART_EXPAND_MAX: FitTokens = {
  bodyFontPt: 11.8,
  headingScale: 1.14,
  lineHeight: 1.54,
  marginTopMm: 19,
  marginRightMm: 18,
  marginBottomMm: 19,
  marginSideMm: 18,
  headerGapPx: 22,
  sectionGapPx: 26,
  headingGapPx: 10,
  entryGapPx: 16,
  paragraphGapPx: 7,
  colLeftGapPx: 26,
  colRightGapPx: 26,
  colGapPx: 28,
};

/** Safe readable compression floor before flowing a resume onto multiple A4 pages. */
const SMART_COMPRESS_FLOOR: FitTokens = {
  bodyFontPt: 9.8,
  headingScale: 1.0,
  lineHeight: 1.28,
  marginTopMm: 12,
  marginRightMm: 12,
  marginBottomMm: 12,
  marginSideMm: 12,
  headerGapPx: 10,
  sectionGapPx: 10,
  headingGapPx: 4,
  entryGapPx: 6,
  paragraphGapPx: 2,
  colLeftGapPx: 10,
  colRightGapPx: 10,
  colGapPx: 20,
};

/** Stronger page-minimizing compression floor used when "Compact Fit" is selected. */
const COMPACT_FLOOR: FitTokens = {
  bodyFontPt: 9.25,
  headingScale: 0.96,
  lineHeight: 1.22,
  marginTopMm: 10,
  marginRightMm: 11,
  marginBottomMm: 10,
  marginSideMm: 11,
  headerGapPx: 8,
  sectionGapPx: 7,
  headingGapPx: 3,
  entryGapPx: 4,
  paragraphGapPx: 1.5,
  colLeftGapPx: 7,
  colRightGapPx: 7,
  colGapPx: 18,
};

const MAX_COL_BALANCE_GAP_PX = 34;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function interpolateTokens(from: FitTokens, to: FitTokens, t: number): FitTokens {
  const k = Math.max(0, Math.min(1, t));
  const sectionGapPx = Math.round(lerp(from.sectionGapPx, to.sectionGapPx, k));
  const marginSideMm = roundTo(lerp(from.marginSideMm, to.marginSideMm, k), 1);
  return {
    bodyFontPt: roundTo(lerp(from.bodyFontPt, to.bodyFontPt, k), 2),
    headingScale: roundTo(lerp(from.headingScale, to.headingScale, k), 3),
    lineHeight: roundTo(lerp(from.lineHeight, to.lineHeight, k), 3),
    marginTopMm: roundTo(lerp(from.marginTopMm, to.marginTopMm, k), 1),
    marginRightMm: marginSideMm,
    marginBottomMm: roundTo(lerp(from.marginBottomMm, to.marginBottomMm, k), 1),
    marginSideMm,
    headerGapPx: Math.round(lerp(from.headerGapPx, to.headerGapPx, k)),
    sectionGapPx,
    headingGapPx: Math.round(lerp(from.headingGapPx, to.headingGapPx, k)),
    entryGapPx: Math.round(lerp(from.entryGapPx, to.entryGapPx, k)),
    paragraphGapPx: roundTo(lerp(from.paragraphGapPx, to.paragraphGapPx, k), 1),
    colLeftGapPx: sectionGapPx,
    colRightGapPx: sectionGapPx,
    colGapPx: Math.round(lerp(from.colGapPx, to.colGapPx, k)),
  };
}

export function resolveFitMode(spacingMode?: SpacingMode): FitMode {
  if (spacingMode === "compact") return "compact";
  if (spacingMode === "standard" || spacingMode === "relaxed") return "manual";
  return "smart";
}

export function formatFitStatusLabel(kind: FitStatusKind, pageCount = 1): string {
  switch (kind) {
    case "optimizing":
      return "Optimizing layout";
    case "optimized-single":
      return "Optimized for one A4 page";
    case "underfilled":
      return "Underfilled page";
    case "fits-two-pages":
      return "Fits two A4 pages";
    case "fits-multi-pages":
      return `Fits ${pageCount} A4 pages`;
    case "overflow":
      return "Content overflow";
  }
}

function getMockCompatVars(tokens: FitTokens) {
  const padY = Math.round(tokens.marginTopMm * MM_TO_PX);
  const padX = Math.round(tokens.marginSideMm * MM_TO_PX);
  // Keep `--rb-font-scale` relative to legacy 9.4pt base, bounded sensibly cleanly
  const fontScale = roundTo(Math.max(0.85, Math.min(1.24, tokens.bodyFontPt / 9.5)), 3);
  return { padY, padX, fontScale };
}

export function applyAutoFitTokens(el: HTMLElement, tokens: FitTokens): void {
  const { padY, padX, fontScale } = getMockCompatVars(tokens);
  const padBottomPx = Math.round(tokens.marginBottomMm * MM_TO_PX);

  el.style.setProperty("--rb-body-size", `${tokens.bodyFontPt}pt`);
  el.style.setProperty("--rb-heading-scale", String(tokens.headingScale));
  el.style.setProperty("--rb-font-scale", String(fontScale));
  el.style.setProperty("--rb-line-height", String(tokens.lineHeight));

  el.style.setProperty("--rb-pad-top", `${tokens.marginTopMm}mm`);
  el.style.setProperty("--rb-pad-right", `${tokens.marginRightMm}mm`);
  el.style.setProperty("--rb-pad-bottom", `${tokens.marginBottomMm}mm`);
  el.style.setProperty("--rb-pad-left", `${tokens.marginSideMm}mm`);
  el.style.setProperty("--rb-page-pad", `${padY}px ${padX}px ${padBottomPx}px`);

  el.style.setProperty("--rb-header-pad", `${tokens.headerGapPx}px`);
  el.style.setProperty("--rb-header-gap", `${tokens.headerGapPx}px`);
  el.style.setProperty("--rb-section-gap", `${tokens.sectionGapPx}px`);
  el.style.setProperty("--rb-col1-gap", `${tokens.colLeftGapPx}px`);
  el.style.setProperty("--rb-col2-gap", `${tokens.colRightGapPx}px`);
  el.style.setProperty("--rb-col-gap", `${tokens.colGapPx}px`);
  el.style.setProperty("--rb-heading-gap", `${tokens.headingGapPx}px`);
  el.style.setProperty("--rb-item-gap", `${tokens.entryGapPx}px`);
  el.style.setProperty("--rb-bullet-gap", `${tokens.paragraphGapPx}px`);

  // Synchronize `.resume-flow` tokens so StructuredTemplate uses exact solved layout too
  el.style.setProperty("--resume-font-size", `${tokens.bodyFontPt}pt`);
  el.style.setProperty(
    "--resume-margin",
    `${tokens.marginTopMm}mm ${tokens.marginSideMm}mm ${tokens.marginBottomMm}mm`
  );
  el.style.setProperty("--resume-gap", `${tokens.sectionGapPx}px`);
}

export function clearAutoFitVars(el: HTMLElement): void {
  const props = [
    "--rb-body-size",
    "--rb-heading-scale",
    "--rb-font-scale",
    "--rb-line-height",
    "--rb-pad-top",
    "--rb-pad-right",
    "--rb-pad-bottom",
    "--rb-pad-left",
    "--rb-page-pad",
    "--rb-header-pad",
    "--rb-header-gap",
    "--rb-section-gap",
    "--rb-col1-gap",
    "--rb-col2-gap",
    "--rb-col-gap",
    "--rb-heading-gap",
    "--rb-item-gap",
    "--rb-bullet-gap",
    "--resume-font-size",
    "--resume-margin",
    "--resume-gap",
  ];
  for (const prop of props) {
    el.style.removeProperty(prop);
  }
}

interface RawMeasurement {
  height: number;
  width: number;
  scrollWidth: number;
  clipped: boolean;
  leftHeight: number;
  leftSections: number;
  rightHeight: number;
  rightSections: number;
  renderedSectionCount: number;
}

function measureDomState(el: HTMLElement): RawMeasurement {
  const prevMinH = el.style.minHeight;
  el.style.minHeight = "0px";
  const height = el.scrollHeight;
  const width = typeof el.clientWidth === "number" ? el.clientWidth : A4_WIDTH_PX;
  const scrollWidth = typeof el.scrollWidth === "number" ? el.scrollWidth : width;

  const leftCol = el.querySelector?.<HTMLElement>('[data-rb-col="left"]') ?? null;
  const rightCol = el.querySelector?.<HTMLElement>('[data-rb-col="right"]') ?? null;
  const leftHeight = leftCol ? Math.round(leftCol.scrollHeight || leftCol.offsetHeight || 0) : 0;
  const rightHeight = rightCol ? Math.round(rightCol.scrollHeight || rightCol.offsetHeight || 0) : 0;
  const leftSections = leftCol ? leftCol.querySelectorAll("section").length : 0;
  const rightSections = rightCol ? rightCol.querySelectorAll("section").length : 0;
  const renderedSectionCount =
    typeof el.querySelectorAll === "function" ? el.querySelectorAll("section").length : 0;

  el.style.minHeight = prevMinH;

  return {
    height,
    width,
    scrollWidth,
    clipped: width > 0 && scrollWidth > width + 2,
    leftHeight,
    leftSections,
    rightHeight,
    rightSections,
    renderedSectionCount,
  };
}

/**
 * Temporarily removes the 297mm minimum page height to read true natural
 * content height before restoring the visual sheet height prior to paint.
 */
export function measureNaturalContainerHeight(el: HTMLElement): number {
  return measureDomState(el).height;
}

function tokensFromManualLayout(
  spacingMode: SpacingMode,
  layout?: ResumeLayout
): FitTokens {
  const base = layout ?? DEFAULT_RESUME_LAYOUT;
  const isRelaxedPreset =
    spacingMode === "relaxed" && layout === undefined;
  const extra = spacingMode === "relaxed" ? 2 : 0;
  const sectionGapPx = Math.min(32, Math.max(6, base.section_gap + extra));
  const margin = Math.max(8, Math.min(25, base.margin_mm + (isRelaxedPreset ? 2 : 0)));
  const entryGapPx = Math.max(
    4,
    Math.min(24, base.entry_gap ?? Math.round(sectionGapPx * 0.7))
  );
  const paragraphGapPx = Math.max(
    1,
    Math.min(14, base.paragraph_gap ?? Math.max(2, Math.round(entryGapPx * 0.4)))
  );
  const bodyFontPt = Math.max(
    9,
    Math.min(14, base.font_size + (isRelaxedPreset ? 0.5 : 0))
  );
  return {
    bodyFontPt,
    headingScale: Math.max(0.9, Math.min(1.3, base.heading_scale ?? DEFAULT_RESUME_LAYOUT.heading_scale ?? 1.06)),
    lineHeight: Math.max(
      1.15,
      Math.min(1.75, base.line_height ?? (isRelaxedPreset ? 1.52 : DEFAULT_RESUME_LAYOUT.line_height ?? 1.42))
    ),
    marginTopMm: margin,
    marginRightMm: margin,
    marginBottomMm: margin,
    marginSideMm: margin,
    headerGapPx: Math.max(8, Math.min(28, Math.round(sectionGapPx * 0.95))),
    sectionGapPx,
    headingGapPx: Math.max(4, Math.min(12, Math.round(entryGapPx * 0.6))),
    entryGapPx,
    paragraphGapPx,
    colLeftGapPx: sectionGapPx,
    colRightGapPx: sectionGapPx,
    colGapPx: 24,
  };
}

function balanceTwoColumns(
  el: HTMLElement,
  tokens: FitTokens,
  maxPageHeightPx: number
): { tokens: FitTokens; measured: RawMeasurement } {
  applyAutoFitTokens(el, tokens);
  const initial = measureDomState(el);
  if (
    initial.leftHeight <= 0 ||
    initial.rightHeight <= 0 ||
    initial.height > maxPageHeightPx
  ) {
    return { tokens, measured: initial };
  }

  const diff = Math.abs(initial.leftHeight - initial.rightHeight);
  if (diff < 24) {
    return { tokens, measured: initial };
  }

  const boostLeft = initial.leftHeight < initial.rightHeight;
  const targetSections = boostLeft ? initial.leftSections : initial.rightSections;
  const gaps = targetSections - 1;
  if (gaps < 1) {
    return { tokens, measured: initial };
  }

  const idealExtraPerGap = Math.round(diff / gaps);
  const nextGap = Math.min(MAX_COL_BALANCE_GAP_PX, tokens.sectionGapPx + idealExtraPerGap);
  const candidate: FitTokens = boostLeft
    ? { ...tokens, colLeftGapPx: nextGap }
    : { ...tokens, colRightGapPx: nextGap };

  applyAutoFitTokens(el, candidate);
  const after = measureDomState(el);
  if (after.height <= maxPageHeightPx) {
    return { tokens: candidate, measured: after };
  }

  applyAutoFitTokens(el, tokens);
  return { tokens, measured: initial };
}

function binarySearchThreshold(
  el: HTMLElement,
  from: FitTokens,
  to: FitTokens,
  predicate: (height: number) => boolean,
  steps = 7
): { tokens: FitTokens; height: number } {
  let lo = 0;
  let hi = 1;
  let bestTokens = from;
  applyAutoFitTokens(el, from);
  let bestHeight = measureNaturalContainerHeight(el);

  for (let i = 0; i < steps; i++) {
    const mid = (lo + hi) / 2;
    const candidate = interpolateTokens(from, to, mid);
    applyAutoFitTokens(el, candidate);
    const h = measureNaturalContainerHeight(el);
    if (predicate(h)) {
      bestTokens = candidate;
      bestHeight = h;
      lo = mid;
    } else {
      hi = mid;
    }
  }

  applyAutoFitTokens(el, bestTokens);
  return { tokens: bestTokens, height: bestHeight };
}

function classifyFitStatus(
  mode: FitMode,
  tokens: FitTokens,
  measured: RawMeasurement,
  expectedSectionCount?: number
): Omit<FitMetricsReport, keyof FitTokens | "mode" | "isA4Width"> {
  const padTopPx = tokens.marginTopMm * MM_TO_PX;
  const padBottomPx = tokens.marginBottomMm * MM_TO_PX;
  const innerContentPx = Math.max(0, Math.round(measured.height - padTopPx - padBottomPx));
  const fitsSingle = measured.height <= A4_SAFE_SINGLE_MAX_PX;
  const pageCount = fitsSingle
    ? 1
    : Math.max(2, Math.ceil((innerContentPx - 4) / PRINT_PAGE_BODY_PX));

  const utilizationPct = fitsSingle
    ? Math.min(100, Math.round((measured.height / A4_HEIGHT_PX) * 100))
    : Math.min(
        100,
        Math.round(((innerContentPx - (pageCount - 1) * PRINT_PAGE_BODY_PX) / PRINT_PAGE_BODY_PX) * 100)
      );

  const heightMm = Math.round((measured.height * 25.4) / 96);
  const missingContent =
    typeof expectedSectionCount === "number" &&
    expectedSectionCount > 0 &&
    measured.renderedSectionCount < expectedSectionCount;

  // Guard against minor unintended spillover (< ~14mm) or horizontal clipping
  const smallManualOrCompactSpill =
    !fitsSingle && measured.height <= A4_SAFE_SINGLE_MAX_PX + 54;

  let statusKind: FitStatusKind;
  if (measured.clipped || missingContent) {
    statusKind = "overflow";
  } else if (fitsSingle) {
    statusKind =
      measured.height < A4_UNDERFILL_FLOOR_PX ? "underfilled" : "optimized-single";
  } else if (smallManualOrCompactSpill || (mode === "manual" && pageCount === 2 && innerContentPx < PRINT_PAGE_BODY_PX + 110)) {
    statusKind = "overflow";
  } else if (pageCount === 2) {
    statusKind = "fits-two-pages";
  } else {
    statusKind = "fits-multi-pages";
  }

  return {
    naturalHeightPx: measured.height,
    innerContentPx,
    heightMm,
    pageCount,
    utilizationPct,
    clipped: measured.clipped,
    missingContent,
    overflows: !fitsSingle || measured.clipped || missingContent,
    statusKind,
    statusLabel: formatFitStatusLabel(statusKind, pageCount),
  };
}

/**
 * Unified deterministic Smart A4 Auto Fit layout engine across all 8 templates.
 * Optimizes typography, line-height, spacing, margins, and 2-column balance
 * cleanly within readable A4 bounds without CSS scaling distortion.
 */
export function solveSmartAutoFit(
  el: HTMLElement,
  options: SolveAutoFitOptions = {}
): FitMetricsReport {
  const mode = resolveFitMode(options.spacingMode);

  if (el.clientWidth <= 0) {
    const tokens =
      mode === "manual"
        ? tokensFromManualLayout(options.spacingMode ?? "standard", options.layout)
        : SMART_BASELINE;
    applyAutoFitTokens(el, tokens);
    const measured = measureDomState(el);
    return {
      mode,
      ...tokens,
      isA4Width: true,
      ...classifyFitStatus(mode, tokens, measured, options.expectedSectionCount),
    };
  }

  // 1. Manual Mode: honor explicit per-resume sliders cleanly
  if (mode === "manual") {
    const manualTokens = tokensFromManualLayout(
      options.spacingMode ?? "standard",
      options.layout
    );
    applyAutoFitTokens(el, manualTokens);
    const measured = measureDomState(el);
    return {
      mode,
      ...manualTokens,
      isA4Width: true,
      ...classifyFitStatus(mode, manualTokens, measured, options.expectedSectionCount),
    };
  }

  // 2. Compact Fit: prioritize fitting onto minimal pages cleanly
  if (mode === "compact") {
    const compactStart = interpolateTokens(SMART_BASELINE, COMPACT_FLOOR, 0.45);
    applyAutoFitTokens(el, compactStart);
    let current = measureDomState(el);
    let chosenTokens = compactStart;

    if (current.height > A4_SAFE_SINGLE_MAX_PX) {
      applyAutoFitTokens(el, COMPACT_FLOOR);
      const floorState = measureDomState(el);
      if (floorState.height <= A4_SAFE_SINGLE_MAX_PX) {
        // Find minimum extra compression above compactStart that still fits on 1 page
        const solved = binarySearchThreshold(
          el,
          compactStart,
          COMPACT_FLOOR,
          (h) => h <= A4_SAFE_SINGLE_MAX_PX
        );
        // Binary search with lo=minimal compression -> flip direction cleanly:
        // we actually want SMALLEST k in [0..1] where height <= A4_SAFE_SINGLE_MAX_PX!
        let lo = 0;
        let hi = 1;
        let minCompressed = COMPACT_FLOOR;
        for (let i = 0; i < 7; i++) {
          const mid = (lo + hi) / 2;
          const candidate = interpolateTokens(compactStart, COMPACT_FLOOR, mid);
          applyAutoFitTokens(el, candidate);
          if (measureNaturalContainerHeight(el) <= A4_SAFE_SINGLE_MAX_PX) {
            minCompressed = candidate;
            hi = mid;
          } else {
            lo = mid;
          }
        }
        void solved;
        chosenTokens = minCompressed;
        applyAutoFitTokens(el, chosenTokens);
        current = measureDomState(el);
      } else {
        // Genuine multi-page resume in Compact Fit: fit inside 2 pages cleanly if slightly over 2 pages
        const padPx = (COMPACT_FLOOR.marginTopMm + COMPACT_FLOOR.marginBottomMm) * MM_TO_PX;
        const floorInner = floorState.height - padPx;
        if (floorInner <= PRINT_PAGE_BODY_PX * 2) {
          chosenTokens = COMPACT_FLOOR;
          current = floorState;
        } else {
          chosenTokens = compactStart;
          applyAutoFitTokens(el, chosenTokens);
          current = measureDomState(el);
        }
      }
    }

    const balanced = balanceTwoColumns(el, chosenTokens, A4_SAFE_SINGLE_MAX_PX);
    return {
      mode,
      ...balanced.tokens,
      isA4Width: true,
      ...classifyFitStatus(mode, balanced.tokens, balanced.measured, options.expectedSectionCount),
    };
  }

  // 3. Smart Auto Fit: measure balanced anchor first
  let chosenTokens: FitTokens = { ...SMART_BASELINE };
  applyAutoFitTokens(el, chosenTokens);
  const anchorState = measureDomState(el);

  if (anchorState.height < A4_TARGET_IDEAL_PX) {
    // Underfilled: progressively expand readable typography, line-height, margins & rhythm
    // up to SMART_EXPAND_MAX (strictly within 10-12pt, 12-20mm margins, <=1.54 line-height).
    applyAutoFitTokens(el, SMART_EXPAND_MAX);
    const maxExpandedHeight = measureNaturalContainerHeight(el);
    if (maxExpandedHeight <= A4_SAFE_SINGLE_MAX_PX) {
      chosenTokens = SMART_EXPAND_MAX;
    } else {
      const searched = binarySearchThreshold(
        el,
        SMART_BASELINE,
        SMART_EXPAND_MAX,
        (h) => h <= A4_TARGET_IDEAL_PX,
        7
      );
      chosenTokens = searched.tokens;

      // Micro-tune up toward A4_TARGET_IDEAL_PX if binary search ended slightly short
      if (searched.height < A4_TARGET_MIN_FILL_PX) {
        const micro = binarySearchThreshold(
          el,
          chosenTokens,
          SMART_EXPAND_MAX,
          (h) => h <= A4_SAFE_SINGLE_MAX_PX - 6,
          4
        );
        chosenTokens = micro.tokens;
      }
    }

    const balanced = balanceTwoColumns(el, chosenTokens, A4_SAFE_SINGLE_MAX_PX);
    return {
      mode,
      ...balanced.tokens,
      isA4Width: true,
      ...classifyFitStatus(mode, balanced.tokens, balanced.measured, options.expectedSectionCount),
    };
  }

  if (anchorState.height <= A4_SAFE_SINGLE_MAX_PX) {
    // Already sits comfortably near 97-99% of 1 A4 sheet
    const balanced = balanceTwoColumns(el, chosenTokens, A4_SAFE_SINGLE_MAX_PX);
    return {
      mode,
      ...balanced.tokens,
      isA4Width: true,
      ...classifyFitStatus(mode, balanced.tokens, balanced.measured, options.expectedSectionCount),
    };
  }

  // Overflows 1 page at SMART_BASELINE: check if safe readable compression restores clean 1-page fit
  applyAutoFitTokens(el, SMART_COMPRESS_FLOOR);
  const compressedState = measureDomState(el);
  if (compressedState.height <= A4_SAFE_SINGLE_MAX_PX) {
    // Find MINIMUM compression fraction k in [0..1] that keeps height <= A4_SAFE_SINGLE_MAX_PX
    let lo = 0;
    let hi = 1;
    let bestTight = SMART_COMPRESS_FLOOR;
    for (let i = 0; i < 7; i++) {
      const mid = (lo + hi) / 2;
      const candidate = interpolateTokens(SMART_BASELINE, SMART_COMPRESS_FLOOR, mid);
      applyAutoFitTokens(el, candidate);
      if (measureNaturalContainerHeight(el) <= A4_SAFE_SINGLE_MAX_PX) {
        bestTight = candidate;
        hi = mid;
      } else {
        lo = mid;
      }
    }
    const balanced = balanceTwoColumns(el, bestTight, A4_SAFE_SINGLE_MAX_PX);
    return {
      mode,
      ...balanced.tokens,
      isA4Width: true,
      ...classifyFitStatus(mode, balanced.tokens, balanced.measured, options.expectedSectionCount),
    };
  }

  // Genuine multi-page resume: restore comfortable multi-page reading proportions instead of cramping
  const multiPageComfortable: FitTokens = {
    ...SMART_BASELINE,
    marginTopMm: 13,
    marginBottomMm: 13,
    marginSideMm: 14,
    marginRightMm: 14,
  };
  applyAutoFitTokens(el, multiPageComfortable);
  let multiMeasured = measureDomState(el);
  const padPx = (multiPageComfortable.marginTopMm + multiPageComfortable.marginBottomMm) * MM_TO_PX;
  const inner = multiMeasured.height - padPx;

  // If a 2-page resume spills slightly onto Page 3 (~1-4 lines), nudge cleanly into 2 pages
  if (inner > PRINT_PAGE_BODY_PX * 2 && inner <= PRINT_PAGE_BODY_PX * 2 + 190) {
    applyAutoFitTokens(el, SMART_COMPRESS_FLOOR);
    const floorState = measureDomState(el);
    const floorInner =
      floorState.height - (SMART_COMPRESS_FLOOR.marginTopMm + SMART_COMPRESS_FLOOR.marginBottomMm) * MM_TO_PX;
    if (floorInner <= PRINT_PAGE_BODY_PX * 2) {
      let lo = 0;
      let hi = 1;
      let best2Page = SMART_COMPRESS_FLOOR;
      for (let i = 0; i < 6; i++) {
        const mid = (lo + hi) / 2;
        const candidate = interpolateTokens(multiPageComfortable, SMART_COMPRESS_FLOOR, mid);
        applyAutoFitTokens(el, candidate);
        const h = measureNaturalContainerHeight(el);
        const curInner = h - (candidate.marginTopMm + candidate.marginBottomMm) * MM_TO_PX;
        if (curInner <= PRINT_PAGE_BODY_PX * 2) {
          best2Page = candidate;
          hi = mid;
        } else {
          lo = mid;
        }
      }
      applyAutoFitTokens(el, best2Page);
      multiMeasured = measureDomState(el);
      return {
        mode,
        ...best2Page,
        isA4Width: true,
        ...classifyFitStatus(mode, best2Page, multiMeasured, options.expectedSectionCount),
      };
    }
    applyAutoFitTokens(el, multiPageComfortable);
    multiMeasured = measureDomState(el);
  }

  return {
    mode,
    ...multiPageComfortable,
    isA4Width: true,
    ...classifyFitStatus(mode, multiPageComfortable, multiMeasured, options.expectedSectionCount),
  };
}

/**
 * Counts how many non-empty visible sections a template must render so the
 * fit engine never reports success if a section fails to render.
 */
export function countExpectedSections(
  content: TailoredResumeContent,
  templateId: ResumeTemplateId,
  dedicatedMarkup: boolean
): number {
  const hidden = new Set(content.layout?.hidden_sections ?? []);
  const hasVisibleEntries = (key: EntrySection) =>
    (content[key] ?? []).some(
      (item) =>
        item.metadata?.visible !== false &&
        (item.title ||
          item.subtitle ||
          item.bullets.some(Boolean) ||
          item.tags.some(Boolean))
    );

  if (dedicatedMarkup && templateId === "portfolio-v1") {
    let count = 0;
    if (!hidden.has("summary") && content.summary) count++;
    if (!hidden.has("experience") && content.experience.some((i) => i.metadata?.visible !== false)) count++;
    if (!hidden.has("projects") && content.projects.some((i) => i.metadata?.visible !== false)) count++;
    if (!hidden.has("education") && content.education.some((i) => i.metadata?.visible !== false)) count++;
    if (!hidden.has("skills") && content.skills.some((i) => i.metadata?.visible !== false)) count++;
    if (!hidden.has("certifications") && content.certifications.some((i) => i.metadata?.visible !== false)) count++;
    if (!hidden.has("achievements") && content.achievements.some((i) => i.metadata?.visible !== false)) count++;
    if (!hidden.has("languages") && content.languages.some((l) => l.name)) count++;
    if (content.contact.portfolio_url || content.contact.github_url || content.contact.linkedin_url) count++;
    return count;
  }

  if (dedicatedMarkup && templateId === "classic-ats") {
    let count = 0;
    if (!hidden.has("summary") && content.summary) count++;
    if (!hidden.has("skills") && content.skills.some((i) => i.metadata?.visible !== false)) count++;
    if (!hidden.has("experience") && content.experience.some((i) => i.metadata?.visible !== false)) count++;
    if (!hidden.has("projects") && content.projects.some((i) => i.metadata?.visible !== false)) count++;
    if (!hidden.has("education") && content.education.some((i) => i.metadata?.visible !== false)) count++;
    const hasCombinedCertAch =
      (!hidden.has("certifications") && content.certifications.some((i) => i.metadata?.visible !== false)) ||
      (!hidden.has("achievements") && content.achievements.some((i) => i.metadata?.visible !== false));
    if (hasCombinedCertAch) count++;
    if (!hidden.has("languages") && content.languages.some((l) => l.name)) count++;
    return count;
  }

  let count = 0;
  for (const id of resumeSectionIds(content, templateId)) {
    if (hidden.has(id)) continue;
    if (id === "summary" && content.summary) count++;
    else if (id === "languages" && content.languages.some((l) => l.name)) count++;
    else if (Object.hasOwn(ENTRY_SECTIONS, id) && hasVisibleEntries(id as EntrySection)) count++;
    else {
      const custom = content.custom_sections?.find((s) => s.id === id);
      if (custom && custom.entries.length > 0) count++;
    }
  }
  return count;
}

/** Compatibility wrapper returning final measured natural height in px. */
export function solveAndApplyAutoFit(
  el: HTMLElement,
  options: SolveAutoFitOptions = {}
): number {
  return solveSmartAutoFit(el, options).naturalHeightPx;
}
