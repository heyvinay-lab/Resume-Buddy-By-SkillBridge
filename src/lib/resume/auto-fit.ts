import {
  DEFAULT_RESUME_LAYOUT,
  ENTRY_SECTIONS,
  resumeSectionIds,
  type EntrySection,
} from "@/lib/resume/document";
import type {
  PaperSize,
  ResumeLayout,
  ResumeTemplateId,
  SpacingMode,
  TailoredResumeContent,
} from "@/types/resume";

/** Exact A4 geometry at 96 CSS DPI (210mm x 297mm). */
export const MM_TO_PX = 96 / 25.4;
export const A4_WIDTH_PX = 794;
export const A4_HEIGHT_PX = 1122;
export const LETTER_WIDTH_PX = 816;
export const LETTER_HEIGHT_PX = 1056;
/** Hard 1-page ceiling so auto-fitted resumes never spill onto a trailing page 2. */
export const A4_SAFE_SINGLE_MAX_PX = 1118;
/** True multi-page spill threshold (> 1126px) to avoid false Page 2 lines on 1-page sheets. */
export const A4_PAGE_BREAK_THRESHOLD_PX = 1126;
/** Threshold below which Auto Fit expands typography & rhythm toward full-page fill. */
export const A4_TRIGGER_EXPAND_PX = 1045;
/** Target editorial fill window (~94%–98.5% of A4). */
export const A4_TARGET_MIN_PX = 1055;
export const A4_TARGET_MAX_PX = 1105;
export const A4_TARGET_IDEAL_PX = 1086;
/** Below ~78% utilization on sparse stubs, report "Underfilled page" honestly. */
export const A4_UNDERFILL_FLOOR_PX = 875;

/** Printable body budget per page during multi-page export (`297mm - 2 * 12mm` margins). */
export const PRINT_MULTI_MARGIN_MM = 12;
export const PRINT_PAGE_BODY_PX = Math.round(
  (297 - PRINT_MULTI_MARGIN_MM * 2) * MM_TO_PX
);

export interface PaperGeometry {
  paperSize: PaperSize;
  label: string;
  widthPx: number;
  heightPx: number;
  widthMm: number;
  heightMm: number;
  safeSingleMaxPx: number;
  breakThresholdPx: number;
  triggerExpandPx: number;
  targetMinPx: number;
  targetMaxPx: number;
  targetIdealPx: number;
  underfillFloorPx: number;
  printPageBodyPx: number;
}

export const PAPER_DIMENSIONS: Record<PaperSize, PaperGeometry> = {
  a4: {
    paperSize: "a4",
    label: "A4",
    widthPx: A4_WIDTH_PX,
    heightPx: A4_HEIGHT_PX,
    widthMm: 210,
    heightMm: 297,
    safeSingleMaxPx: A4_SAFE_SINGLE_MAX_PX,
    breakThresholdPx: A4_PAGE_BREAK_THRESHOLD_PX,
    triggerExpandPx: A4_TRIGGER_EXPAND_PX,
    targetMinPx: A4_TARGET_MIN_PX,
    targetMaxPx: A4_TARGET_MAX_PX,
    targetIdealPx: A4_TARGET_IDEAL_PX,
    underfillFloorPx: A4_UNDERFILL_FLOOR_PX,
    printPageBodyPx: PRINT_PAGE_BODY_PX,
  },
  letter: {
    paperSize: "letter",
    label: "US Letter",
    widthPx: LETTER_WIDTH_PX,
    heightPx: LETTER_HEIGHT_PX,
    widthMm: 215.9,
    heightMm: 279.4,
    safeSingleMaxPx: 1052,
    breakThresholdPx: 1060,
    triggerExpandPx: 985,
    targetMinPx: 995,
    targetMaxPx: 1040,
    targetIdealPx: 1022,
    underfillFloorPx: 825,
    printPageBodyPx: Math.round((279.4 - PRINT_MULTI_MARGIN_MM * 2) * MM_TO_PX),
  },
};

export function resolvePaperSize(layout?: Pick<ResumeLayout, "paper_size"> | null): PaperSize {
  return layout?.paper_size === "letter" ? "letter" : "a4";
}

export const BASE_FONT_PT = 10.5;
export const FONT_SCALE_FLOOR = 0.81;
export const FONT_SCALE_MAX = 1.12;

const MAX_SOLVER_PASSES = 10;
const MAX_BALANCED_SECTION_GAP_PX = 62;
const MAX_BALANCED_PAD_Y_PX = 52;
const MAX_BALANCED_HEADER_GAP_PX = 34;
const MAX_BALANCED_ENTRY_GAP_PX = 26;

export type FitMode = "smart" | "compact" | "manual";

export type FitStatusKind =
  | "optimizing"
  | "optimized-single"
  | "underfilled"
  | "fits-two-pages"
  | "fits-multi-pages"
  | "overflow";

export interface FitTokens {
  t: number;
  fontScale: number;
  baseFontPt: number;
  bodyFontPt: number;
  headingScale: number;
  lineHeight: number;
  pagePadYPx: number;
  pagePadXPx: number;
  marginTopMm: number;
  marginRightMm: number;
  marginBottomMm: number;
  marginSideMm: number;
  headerGapPx: number;
  sectionGapPx: number;
  headingGapPx: number;
  entryGapPx: number;
  paragraphGapPx: number;
  skillGapPx: number;
  colLeftGapPx: number;
  colRightGapPx: number;
  colGapPx: number;
}

export interface FitMetricsReport extends FitTokens {
  mode: FitMode;
  paperSize: PaperSize;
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

function lerp(a: number, b: number, k: number): number {
  return a + (b - a) * k;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Generates cohesive editorial layout tokens for normalized fill parameter
 * `t in [-1.0, +1.0]`:
 * - `t = 0`: balanced baseline (`--rb-font-scale: 1`, `--rb-line-height: 1.42`,
 *   `--rb-page-pad-y: 32px`, `--rb-page-pad-x: 34px`, `--rb-header-gap: 16px`,
 *   `--rb-section-gap: 16px`, `--rb-item-gap: 10px`, `--rb-bullet-gap: 4px`,
 *   `--rb-skill-gap: 6px`).
 * - `t in (0, +1.0]`: tasteful expansion up to max readability ceilings so
 *   shorter/medium resumes fill 94%–98.5% of A4 cleanly.
 * - `t in [-1.0, 0)`: staged shrink tightening vertical gaps and padding first,
 *   then gradually lowering `--rb-font-scale` down to the `0.84` readable floor.
 */
export function tokensForT(rawT: number): FitTokens {
  const t = clamp(rawT, -1, 1);

  if (t >= 0) {
    const fontScale = roundTo(lerp(1.0, FONT_SCALE_MAX, t), 4);
    const bodyFontPt = roundTo(BASE_FONT_PT * fontScale, 2);
    const headingScale = roundTo(lerp(1.06, 1.14, t), 3);
    const lineHeight = roundTo(lerp(1.42, 1.64, t), 3);
    const pagePadYPx = Math.round(lerp(32, 46, t));
    const pagePadXPx = Math.round(lerp(34, 38, t));
    const marginTopMm = roundTo(pagePadYPx / MM_TO_PX, 1);
    const marginSideMm = roundTo(pagePadXPx / MM_TO_PX, 1);
    const sectionGapPx = Math.round(lerp(16, 36, t));

    return {
      t: roundTo(t, 4),
      fontScale,
      baseFontPt: BASE_FONT_PT,
      bodyFontPt,
      headingScale,
      lineHeight,
      pagePadYPx,
      pagePadXPx,
      marginTopMm,
      marginRightMm: marginSideMm,
      marginBottomMm: marginTopMm,
      marginSideMm,
      headerGapPx: Math.round(lerp(16, 28, t)),
      sectionGapPx,
      headingGapPx: Math.round(lerp(6, 10, t)),
      entryGapPx: Math.round(lerp(10, 22, t)),
      paragraphGapPx: roundTo(lerp(4, 10, t), 1),
      skillGapPx: roundTo(lerp(6, 10, t), 1),
      colLeftGapPx: sectionGapPx,
      colRightGapPx: sectionGapPx,
      colGapPx: Math.round(lerp(24, 28, t)),
    };
  }

  // Negative t in [-1, 0): tighten gaps/padding first, then scale down font cleanly to 0.81 (~8.5pt)
  const s = -t;
  const gapK = Math.min(1, s / 0.58);
  const tightK = Math.max(0, (s - 0.58) / 0.42);
  const fontK = Math.max(0, (s - 0.2) / 0.8);

  const fontScale = roundTo(lerp(1.0, FONT_SCALE_FLOOR, fontK), 4);
  const bodyFontPt = roundTo(BASE_FONT_PT * fontScale, 2);
  const headingScale = roundTo(lerp(1.06, 0.96, fontK), 3);
  const lineHeight = roundTo(
    lerp(1.42, 1.28, gapK) - tightK * 0.04,
    3
  );
  const pagePadYPx = Math.round(lerp(32, 22, gapK) - tightK * 4);
  const pagePadXPx = Math.round(lerp(34, 28, gapK) - tightK * 2);
  const marginTopMm = roundTo(pagePadYPx / MM_TO_PX, 1);
  const marginSideMm = roundTo(pagePadXPx / MM_TO_PX, 1);
  const sectionGapPx = Math.round(lerp(16, 10, gapK) - tightK * 2);

  return {
    t: roundTo(t, 4),
    fontScale,
    baseFontPt: BASE_FONT_PT,
    bodyFontPt,
    headingScale,
    lineHeight,
    pagePadYPx,
    pagePadXPx,
    marginTopMm,
    marginRightMm: marginSideMm,
    marginBottomMm: marginTopMm,
    marginSideMm,
    headerGapPx: Math.round(lerp(16, 10, gapK) - tightK * 2),
    sectionGapPx,
    headingGapPx: Math.round(lerp(6, 4, gapK)),
    entryGapPx: Math.round(lerp(10, 6, gapK) - tightK * 1),
    paragraphGapPx: roundTo(lerp(4, 2, gapK), 1),
    skillGapPx: roundTo(lerp(6, 4, gapK), 1),
    colLeftGapPx: sectionGapPx,
    colRightGapPx: sectionGapPx,
    colGapPx: Math.round(lerp(24, 20, gapK)),
  };
}

export function resolveFitMode(spacingMode?: SpacingMode): FitMode {
  if (spacingMode === "compact") return "compact";
  if (spacingMode === "standard" || spacingMode === "relaxed") return "manual";
  return "smart";
}

export function formatFitStatusLabel(
  kind: FitStatusKind,
  pageCount = 1,
  paperSize: PaperSize = "a4"
): string {
  const unit = PAPER_DIMENSIONS[paperSize].label;
  switch (kind) {
    case "optimizing":
      return "Optimizing layout";
    case "optimized-single":
      return `Optimized for one ${unit} page`;
    case "underfilled":
      return "Underfilled page";
    case "fits-two-pages":
      return `Fits two ${unit} pages`;
    case "fits-multi-pages":
      return `Fits ${pageCount} ${unit} pages`;
    case "overflow":
      return "Content overflow";
  }
}

export function applyAutoFitTokens(el: HTMLElement, tokens: FitTokens): void {
  el.style.setProperty("--rb-base-font", `${tokens.baseFontPt}pt`);
  el.style.setProperty("--rb-font-scale", String(tokens.fontScale));
  el.style.setProperty("--rb-body-size", `${tokens.bodyFontPt}pt`);
  el.style.setProperty("--rb-heading-scale", String(tokens.headingScale));
  el.style.setProperty("--rb-line-height", String(tokens.lineHeight));

  el.style.setProperty("--rb-page-pad-y", `${tokens.pagePadYPx}px`);
  el.style.setProperty("--rb-page-pad-x", `${tokens.pagePadXPx}px`);
  el.style.setProperty("--rb-pad-top", `${tokens.marginTopMm}mm`);
  el.style.setProperty("--rb-pad-right", `${tokens.marginRightMm}mm`);
  el.style.setProperty("--rb-pad-bottom", `${tokens.marginBottomMm}mm`);
  el.style.setProperty("--rb-pad-left", `${tokens.marginSideMm}mm`);
  el.style.setProperty(
    "--rb-page-pad",
    `${tokens.pagePadYPx}px ${tokens.pagePadXPx}px`
  );

  el.style.setProperty("--rb-header-gap", `${tokens.headerGapPx}px`);
  el.style.setProperty("--rb-header-pad", `${tokens.headerGapPx}px`);
  el.style.setProperty("--rb-section-gap", `${tokens.sectionGapPx}px`);
  el.style.setProperty("--rb-heading-gap", `${tokens.headingGapPx}px`);
  el.style.setProperty("--rb-item-gap", `${tokens.entryGapPx}px`);
  el.style.setProperty("--rb-bullet-gap", `${tokens.paragraphGapPx}px`);
  el.style.setProperty("--rb-skill-gap", `${tokens.skillGapPx}px`);

  el.style.setProperty("--rb-col1-gap", `${tokens.colLeftGapPx}px`);
  el.style.setProperty("--rb-col2-gap", `${tokens.colRightGapPx}px`);
  el.style.setProperty("--rb-col-gap", `${tokens.colGapPx}px`);

  el.style.setProperty("--resume-font-size", `${tokens.bodyFontPt}pt`);
  el.style.setProperty(
    "--resume-margin",
    `${tokens.pagePadYPx}px ${tokens.pagePadXPx}px`
  );
  el.style.setProperty("--resume-gap", `${tokens.sectionGapPx}px`);
}

export function clearAutoFitVars(el: HTMLElement): void {
  const props = [
    "--rb-base-font",
    "--rb-font-scale",
    "--rb-body-size",
    "--rb-heading-scale",
    "--rb-line-height",
    "--rb-page-pad-y",
    "--rb-page-pad-x",
    "--rb-pad-top",
    "--rb-pad-right",
    "--rb-pad-bottom",
    "--rb-pad-left",
    "--rb-page-pad",
    "--rb-header-gap",
    "--rb-header-pad",
    "--rb-section-gap",
    "--rb-heading-gap",
    "--rb-item-gap",
    "--rb-bullet-gap",
    "--rb-skill-gap",
    "--rb-col1-gap",
    "--rb-col2-gap",
    "--rb-col-gap",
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

function measureColumnHeight(col: HTMLElement | null, activeScale: number): number {
  if (!col) return 0;
  const scrollH = Math.round(col.scrollHeight || col.offsetHeight || 0);
  if (typeof col.getBoundingClientRect === "function" && activeScale > 0.01) {
    const rectH = col.getBoundingClientRect().height;
    if (rectH > 0) {
      return Math.max(scrollH, Math.ceil(rectH / activeScale));
    }
  }
  return scrollH;
}

function measureDomState(el: HTMLElement): RawMeasurement {
  const measureEl =
    el.querySelector?.<HTMLElement>(".resume-content-measure") ?? null;
  const rootForChildren = measureEl ?? el;

  const clientW = typeof el.clientWidth === "number" ? el.clientWidth : A4_WIDTH_PX;
  const rectWidth =
    typeof el.getBoundingClientRect === "function"
      ? el.getBoundingClientRect().width
      : 0;
  const activeScale =
    clientW > 0 && rectWidth > 0 ? rectWidth / clientW : 1;

  let height = 0;
  if (measureEl) {
    const scrollH = measureEl.scrollHeight;
    const rectH =
      typeof measureEl.getBoundingClientRect === "function"
        ? measureEl.getBoundingClientRect().height
        : 0;
    const scaledRectH =
      activeScale > 0.01 && rectH > 0 ? Math.ceil(rectH / activeScale) : 0;
    height = Math.max(scrollH, scaledRectH);
  } else {
    const prevMinH = el.style.minHeight;
    el.style.minHeight = "0px";
    height = el.scrollHeight;
    el.style.minHeight = prevMinH;
  }

  const leftCol =
    rootForChildren.querySelector?.<HTMLElement>('[data-rb-col="left"]') ?? null;
  const rightCol =
    rootForChildren.querySelector?.<HTMLElement>('[data-rb-col="right"]') ?? null;

  const leftHeight = measureColumnHeight(leftCol, activeScale);
  const rightHeight = measureColumnHeight(rightCol, activeScale);
  const leftSections = leftCol ? leftCol.querySelectorAll("section").length : 0;
  const rightSections = rightCol ? rightCol.querySelectorAll("section").length : 0;

  if (measureEl && (leftCol || rightCol)) {
    const headerEl =
      measureEl.querySelector?.<HTMLElement>("header") ?? null;
    if (
      headerEl &&
      typeof measureEl.getBoundingClientRect === "function" &&
      typeof headerEl.getBoundingClientRect === "function" &&
      activeScale > 0.01
    ) {
      const mRect = measureEl.getBoundingClientRect();
      const tallerColEl =
        leftHeight >= rightHeight ? leftCol ?? rightCol : rightCol ?? leftCol;
      if (tallerColEl && mRect.height > 0) {
        const colRect = tallerColEl.getBoundingClientRect();
        const padBottomRaw =
          typeof getComputedStyle === "function"
            ? Number.parseFloat(getComputedStyle(measureEl).paddingBottom || "0")
            : 0;
        const topOffsetPx = (colRect.top - mRect.top) / activeScale;
        const twoColComposite = Math.ceil(
          topOffsetPx + Math.max(leftHeight, rightHeight) + padBottomRaw
        );
        if (twoColComposite > height) {
          height = twoColComposite;
        }
      }
    }
  }

  const scrollWidth =
    typeof el.scrollWidth === "number" ? el.scrollWidth : clientW;
  const renderedSectionCount =
    typeof rootForChildren.querySelectorAll === "function"
      ? rootForChildren.querySelectorAll("section").length
      : 0;

  return {
    height,
    width: clientW,
    scrollWidth,
    clipped: clientW > 0 && scrollWidth > clientW + 2,
    leftHeight,
    leftSections,
    rightHeight,
    rightSections,
    renderedSectionCount,
  };
}

/**
 * Reads true natural inner content height of `.resume-content-measure`
 * (never inflated by the outer `.resume-page-sheet` `min-height: 1122px`).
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
  const sectionGapPx = clamp(base.section_gap + extra, 6, 36);
  const marginMm = clamp(base.margin_mm + (isRelaxedPreset ? 2 : 0), 6, 25);
  const padPx = Math.round(marginMm * MM_TO_PX);
  const entryGapPx = clamp(
    base.entry_gap ?? Math.round(sectionGapPx * 0.7),
    3,
    24
  );
  const paragraphGapPx = clamp(
    base.paragraph_gap ?? Math.max(2, Math.round(entryGapPx * 0.4)),
    1,
    14
  );
  const bodyFontPt = clamp(
    base.font_size + (isRelaxedPreset ? 0.5 : 0),
    8.5,
    14
  );
  return {
    t: 0,
    fontScale: 1,
    baseFontPt: bodyFontPt,
    bodyFontPt,
    headingScale: clamp(
      base.heading_scale ?? DEFAULT_RESUME_LAYOUT.heading_scale ?? 1.06,
      0.9,
      1.3
    ),
    lineHeight: clamp(
      base.line_height ??
        (isRelaxedPreset ? 1.52 : DEFAULT_RESUME_LAYOUT.line_height ?? 1.42),
      1.15,
      1.75
    ),
    pagePadYPx: padPx,
    pagePadXPx: padPx,
    marginTopMm: marginMm,
    marginRightMm: marginMm,
    marginBottomMm: marginMm,
    marginSideMm: marginMm,
    headerGapPx: clamp(Math.round(sectionGapPx * 0.95), 8, 28),
    sectionGapPx,
    headingGapPx: clamp(Math.round(entryGapPx * 0.6), 4, 12),
    entryGapPx,
    paragraphGapPx,
    skillGapPx: clamp(Math.round(paragraphGapPx + 2), 4, 10),
    colLeftGapPx: sectionGapPx,
    colRightGapPx: sectionGapPx,
    colGapPx: 24,
  };
}

/**
 * Distributes remaining vertical breathing room inside `.resume-content-measure`
 * evenly across columns / sections (within tasteful editorial caps so sparse
 * stubs are never artificially stretched) and aligns 2-column heights cleanly.
 */
function balanceAndFillSinglePage(
  el: HTMLElement,
  tokens: FitTokens,
  initial: RawMeasurement,
  paper: PaperGeometry = PAPER_DIMENSIONS.a4
): { tokens: FitTokens; measured: RawMeasurement } {
  if (initial.height > paper.safeSingleMaxPx) {
    return { tokens, measured: initial };
  }

  const hasTwoCols = initial.leftHeight > 0 && initial.rightHeight > 0;
  const maxColHeight = Math.max(initial.leftHeight, initial.rightHeight);
  const hasRealResumeContent =
    initial.renderedSectionCount >= 4 ||
    maxColHeight >= 460 ||
    initial.height >= 640;

  let candidate: FitTokens = { ...tokens };
  let changed = false;

  if (
    tokens.t >= 0 &&
    initial.height < paper.targetMinPx &&
    hasRealResumeContent
  ) {
    const remainingToTarget = Math.max(0, paper.targetIdealPx - initial.height);

    if (hasTwoCols) {
      const leftGaps = Math.max(0, initial.leftSections - 1);
      const rightGaps = Math.max(0, initial.rightSections - 1);
      const leftDeficit =
        Math.max(0, maxColHeight - initial.leftHeight) + remainingToTarget;
      const rightDeficit =
        Math.max(0, maxColHeight - initial.rightHeight) + remainingToTarget;

      if (leftGaps >= 1) {
        const nextLeftGap = clamp(
          Math.round(tokens.colLeftGapPx + leftDeficit / leftGaps),
          tokens.colLeftGapPx,
          MAX_BALANCED_SECTION_GAP_PX
        );
        if (nextLeftGap !== candidate.colLeftGapPx) {
          candidate.colLeftGapPx = nextLeftGap;
          changed = true;
        }
      }
      if (rightGaps >= 1) {
        const nextRightGap = clamp(
          Math.round(tokens.colRightGapPx + rightDeficit / rightGaps),
          tokens.colRightGapPx,
          MAX_BALANCED_SECTION_GAP_PX
        );
        if (nextRightGap !== candidate.colRightGapPx) {
          candidate.colRightGapPx = nextRightGap;
          changed = true;
        }
      }

      // Estimate remaining shortfall after bounded col gap boost; absorb smoothly
      // into vertical page padding, header gap, and entry gap if still needed
      const tallerGaps =
        initial.leftHeight >= initial.rightHeight ? leftGaps : rightGaps;
      const tallerGain =
        tallerGaps >= 1
          ? (initial.leftHeight >= initial.rightHeight
              ? candidate.colLeftGapPx - tokens.colLeftGapPx
              : candidate.colRightGapPx - tokens.colRightGapPx) * tallerGaps
          : 0;
      const residual = Math.max(0, remainingToTarget - tallerGain);
      if (residual > 16) {
        const extraPadY = Math.min(6, Math.round(residual * 0.14));
        const extraHeader = Math.min(6, Math.round(residual * 0.12));
        const extraEntry = Math.min(4, Math.round(residual * 0.1));
        candidate.pagePadYPx = clamp(
          candidate.pagePadYPx + extraPadY,
          tokens.pagePadYPx,
          MAX_BALANCED_PAD_Y_PX
        );
        candidate.marginTopMm = roundTo(candidate.pagePadYPx / MM_TO_PX, 1);
        candidate.marginBottomMm = candidate.marginTopMm;
        candidate.headerGapPx = clamp(
          candidate.headerGapPx + extraHeader,
          tokens.headerGapPx,
          MAX_BALANCED_HEADER_GAP_PX
        );
        candidate.entryGapPx = clamp(
          candidate.entryGapPx + extraEntry,
          tokens.entryGapPx,
          MAX_BALANCED_ENTRY_GAP_PX
        );
        changed = true;
      }
    } else if (initial.renderedSectionCount >= 3) {
      const gaps = initial.renderedSectionCount - 1;
      const nextSectionGap = clamp(
        Math.round(tokens.sectionGapPx + remainingToTarget / gaps),
        tokens.sectionGapPx,
        MAX_BALANCED_SECTION_GAP_PX - 6
      );
      if (nextSectionGap !== candidate.sectionGapPx) {
        candidate.sectionGapPx = nextSectionGap;
        candidate.colLeftGapPx = nextSectionGap;
        candidate.colRightGapPx = nextSectionGap;
        changed = true;
      }
      const residual = Math.max(
        0,
        remainingToTarget - (nextSectionGap - tokens.sectionGapPx) * gaps
      );
      if (residual > 16) {
        candidate.pagePadYPx = clamp(
          candidate.pagePadYPx + Math.min(6, Math.round(residual * 0.12)),
          tokens.pagePadYPx,
          MAX_BALANCED_PAD_Y_PX
        );
        candidate.marginTopMm = roundTo(candidate.pagePadYPx / MM_TO_PX, 1);
        candidate.marginBottomMm = candidate.marginTopMm;
        candidate.headerGapPx = clamp(
          candidate.headerGapPx + Math.min(6, Math.round(residual * 0.1)),
          tokens.headerGapPx,
          MAX_BALANCED_HEADER_GAP_PX
        );
        candidate.entryGapPx = clamp(
          candidate.entryGapPx + Math.min(4, Math.round(residual * 0.1)),
          tokens.entryGapPx,
          MAX_BALANCED_ENTRY_GAP_PX
        );
        changed = true;
      }
    }
  } else if (hasTwoCols) {
    // Columns already near full target; still balance shorter column against taller column
    const diff = Math.abs(initial.leftHeight - initial.rightHeight);
    if (diff >= 24) {
      const boostLeft = initial.leftHeight < initial.rightHeight;
      const targetSections = boostLeft
        ? initial.leftSections
        : initial.rightSections;
      const gaps = targetSections - 1;
      if (gaps >= 1) {
        const extra = Math.round(diff / gaps);
        const nextGap = clamp(
          tokens.sectionGapPx + extra,
          tokens.sectionGapPx,
          MAX_BALANCED_SECTION_GAP_PX
        );
        candidate = boostLeft
          ? { ...tokens, colLeftGapPx: nextGap }
          : { ...tokens, colRightGapPx: nextGap };
        changed = true;
      }
    }
  }

  if (!changed) {
    return { tokens, measured: initial };
  }

  applyAutoFitTokens(el, candidate);
  const after = measureDomState(el);
  if (after.height <= paper.safeSingleMaxPx) {
    return { tokens: candidate, measured: after };
  }

  // Fallback: scale extra deltas back proportionally so we never exceed single page ceiling
  const overshoot = after.height - paper.targetMaxPx;
  const totalGain = Math.max(1, after.height - initial.height);
  const keepRatio = clamp((totalGain - overshoot) / totalGain, 0, 0.85);
  const tonedDown: FitTokens = {
    ...tokens,
    pagePadYPx: Math.round(lerp(tokens.pagePadYPx, candidate.pagePadYPx, keepRatio)),
    marginTopMm: roundTo(
      lerp(tokens.pagePadYPx, candidate.pagePadYPx, keepRatio) / MM_TO_PX,
      1
    ),
    marginBottomMm: roundTo(
      lerp(tokens.pagePadYPx, candidate.pagePadYPx, keepRatio) / MM_TO_PX,
      1
    ),
    headerGapPx: Math.round(lerp(tokens.headerGapPx, candidate.headerGapPx, keepRatio)),
    sectionGapPx: Math.round(lerp(tokens.sectionGapPx, candidate.sectionGapPx, keepRatio)),
    entryGapPx: Math.round(lerp(tokens.entryGapPx, candidate.entryGapPx, keepRatio)),
    colLeftGapPx: Math.round(lerp(tokens.colLeftGapPx, candidate.colLeftGapPx, keepRatio)),
    colRightGapPx: Math.round(lerp(tokens.colRightGapPx, candidate.colRightGapPx, keepRatio)),
  };

  applyAutoFitTokens(el, tonedDown);
  const tonedMeasured = measureDomState(el);
  if (tonedMeasured.height <= paper.safeSingleMaxPx) {
    return { tokens: tonedDown, measured: tonedMeasured };
  }

  applyAutoFitTokens(el, tokens);
  return { tokens, measured: initial };
}

function classifyFitStatus(
  mode: FitMode,
  tokens: FitTokens,
  measured: RawMeasurement,
  expectedSectionCount?: number,
  paper: PaperGeometry = PAPER_DIMENSIONS.a4
): Omit<FitMetricsReport, keyof FitTokens | "mode" | "paperSize" | "isA4Width"> {
  const padPx = tokens.pagePadYPx * 2;
  const innerContentPx = Math.max(0, Math.round(measured.height - padPx));
  // Strict Section 4 rule: only enter multi-page when true inner content exceeds threshold
  const pageCount =
    measured.height > paper.breakThresholdPx
      ? Math.max(2, Math.ceil(measured.height / paper.heightPx))
      : 1;
  const fitsSingle = pageCount === 1;

  const utilizationPct = fitsSingle
    ? Math.min(100, Math.round((measured.height / paper.heightPx) * 100))
    : Math.min(
        100,
        Math.round(
          ((measured.height - (pageCount - 1) * paper.heightPx) / paper.heightPx) *
            100
        )
      );

  const heightMm = Math.round((measured.height * 25.4) / 96);
  const missingContent =
    typeof expectedSectionCount === "number" &&
    expectedSectionCount > 0 &&
    measured.renderedSectionCount < expectedSectionCount;

  const smallManualSpill =
    !fitsSingle && measured.height <= paper.breakThresholdPx + 48;

  let statusKind: FitStatusKind;
  if (measured.clipped || missingContent) {
    statusKind = "overflow";
  } else if (fitsSingle) {
    statusKind =
      measured.height < paper.underfillFloorPx
        ? "underfilled"
        : "optimized-single";
  } else if (smallManualSpill) {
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
    statusLabel: formatFitStatusLabel(statusKind, pageCount, paper.paperSize),
  };
}

/**
 * Deterministic bounded Auto-Fit solver across all 8 templates (`<= 10` passes)
 * supporting both A4 (210x297mm) and US Letter (8.5x11in).
 */
export function solveSmartAutoFit(
  el: HTMLElement,
  options: SolveAutoFitOptions = {}
): FitMetricsReport {
  const mode = resolveFitMode(options.spacingMode);
  const paperSize = resolvePaperSize(options.layout);
  const paper = PAPER_DIMENSIONS[paperSize];

  if (el.clientWidth <= 0) {
    const tokens =
      mode === "manual"
        ? tokensFromManualLayout(
            options.spacingMode ?? "standard",
            options.layout
          )
        : tokensForT(0);
    applyAutoFitTokens(el, tokens);
    const measured = measureDomState(el);
    return {
      mode,
      paperSize,
      ...tokens,
      isA4Width: true,
      ...classifyFitStatus(mode, tokens, measured, options.expectedSectionCount, paper),
    };
  }

  // 1. Manual Mode: honor explicit sliders cleanly without auto-override
  if (mode === "manual") {
    const manualTokens = tokensFromManualLayout(
      options.spacingMode ?? "standard",
      options.layout
    );
    applyAutoFitTokens(el, manualTokens);
    const measured = measureDomState(el);
    return {
      mode,
      paperSize,
      ...manualTokens,
      isA4Width: true,
      ...classifyFitStatus(
        mode,
        manualTokens,
        measured,
        options.expectedSectionCount,
        paper
      ),
    };
  }

  // 2. Compact Fit: prioritize fitting onto minimal pages cleanly without expanding sparse content
  if (mode === "compact") {
    let passes = 0;
    const compactStart = tokensForT(-0.35);
    applyAutoFitTokens(el, compactStart);
    passes++;
    let chosen = compactStart;
    let measured = measureDomState(el);

    if (measured.height > paper.safeSingleMaxPx) {
      const floorTokens = tokensForT(-1);
      applyAutoFitTokens(el, floorTokens);
      passes++;
      const floorState = measureDomState(el);

      if (floorState.height <= paper.safeSingleMaxPx) {
        let lo = -1;
        let hi = -0.35;
        let best = floorTokens;
        let bestMeasured = floorState;
        const maxSteps = Math.min(7, MAX_SOLVER_PASSES - passes - 1);
        for (let i = 0; i < maxSteps; i++) {
          const mid = (lo + hi) / 2;
          const candidate = tokensForT(mid);
          applyAutoFitTokens(el, candidate);
          passes++;
          const m = measureDomState(el);
          if (m.height <= paper.safeSingleMaxPx) {
            best = candidate;
            bestMeasured = m;
            lo = mid;
          } else {
            hi = mid;
          }
        }
        chosen = best;
        applyAutoFitTokens(el, chosen);
        measured = bestMeasured;
      } else {
        const twoPageBudget = paper.heightPx * 2 - 40;
        if (floorState.height <= twoPageBudget) {
          chosen = floorTokens;
          measured = floorState;
        } else {
          applyAutoFitTokens(el, compactStart);
          measured = measureDomState(el);
        }
      }
    }

    const balanced = balanceAndFillSinglePage(el, chosen, measured, paper);
    return {
      mode,
      paperSize,
      ...balanced.tokens,
      isA4Width: true,
      ...classifyFitStatus(
        mode,
        balanced.tokens,
        balanced.measured,
        options.expectedSectionCount,
        paper
      ),
    };
  }

  // 3. Smart Auto Fit: deterministic binary search over normalized t in [-1.0, +1.0] (<= 10 passes)
  let passes = 0;
  const baseline = tokensForT(0);
  applyAutoFitTokens(el, baseline);
  passes++;
  const baselineState = measureDomState(el);

  // Case A: Shorter / medium resume (< triggerExpandPx at t = 0) -> expand t in [0, +1.0]
  if (baselineState.height < paper.triggerExpandPx) {
    const maxTokens = tokensForT(1);
    applyAutoFitTokens(el, maxTokens);
    passes++;
    const maxState = measureDomState(el);

    let chosen = maxTokens;
    let chosenState = maxState;

    if (maxState.height > paper.targetMaxPx) {
      let lo = 0;
      let hi = 1;
      let bestUnderMax = baseline;
      let bestUnderMaxState = baselineState;
      let bestWithinCeiling = baseline;
      let bestCeilingState = baselineState;

      const maxSteps = Math.min(7, MAX_SOLVER_PASSES - passes - 1);
      for (let i = 0; i < maxSteps; i++) {
        const mid = (lo + hi) / 2;
        const candidate = tokensForT(mid);
        applyAutoFitTokens(el, candidate);
        passes++;
        const m = measureDomState(el);
        if (m.height <= paper.targetMaxPx) {
          bestUnderMax = candidate;
          bestUnderMaxState = m;
          lo = mid;
        } else {
          if (m.height <= paper.safeSingleMaxPx) {
            bestWithinCeiling = candidate;
            bestCeilingState = m;
          }
          hi = mid;
        }
      }

      if (bestUnderMaxState.height >= paper.targetMinPx || bestCeilingState.height <= baselineState.height) {
        chosen = bestUnderMax;
        chosenState = bestUnderMaxState;
      } else if (bestWithinCeiling.t > bestUnderMax.t) {
        chosen = bestWithinCeiling;
        chosenState = bestCeilingState;
      } else {
        chosen = bestUnderMax;
        chosenState = bestUnderMaxState;
      }
      applyAutoFitTokens(el, chosen);
    }

    const balanced = balanceAndFillSinglePage(el, chosen, chosenState, paper);
    return {
      mode,
      paperSize,
      ...balanced.tokens,
      isA4Width: true,
      ...classifyFitStatus(
        mode,
        balanced.tokens,
        balanced.measured,
        options.expectedSectionCount,
        paper
      ),
    };
  }

  // Case B: Already sits comfortably inside single page target at baseline
  if (baselineState.height <= paper.safeSingleMaxPx) {
    const balanced = balanceAndFillSinglePage(el, baseline, baselineState, paper);
    return {
      mode,
      paperSize,
      ...balanced.tokens,
      isA4Width: true,
      ...classifyFitStatus(
        mode,
        balanced.tokens,
        balanced.measured,
        options.expectedSectionCount,
        paper
      ),
    };
  }

  // Case C: Overflowing (> safeSingleMaxPx) at baseline -> probe t = -1.0 shrink floor (fontScale = 0.84)
  const compressFloor = tokensForT(-1);
  applyAutoFitTokens(el, compressFloor);
  passes++;
  const floorState = measureDomState(el);

  if (floorState.height <= paper.safeSingleMaxPx) {
    let lo = -1;
    let hi = 0;
    let bestTight = compressFloor;
    let bestMeasured = floorState;
    const maxSteps = Math.min(7, MAX_SOLVER_PASSES - passes - 1);

    for (let i = 0; i < maxSteps; i++) {
      const mid = (lo + hi) / 2;
      const candidate = tokensForT(mid);
      applyAutoFitTokens(el, candidate);
      passes++;
      const m = measureDomState(el);
      if (m.height <= paper.safeSingleMaxPx - 2) {
        bestTight = candidate;
        bestMeasured = m;
        lo = mid;
      } else {
        hi = mid;
      }
    }

    applyAutoFitTokens(el, bestTight);
    const balanced = balanceAndFillSinglePage(el, bestTight, bestMeasured, paper);
    return {
      mode,
      paperSize,
      ...balanced.tokens,
      isA4Width: true,
      ...classifyFitStatus(
        mode,
        balanced.tokens,
        balanced.measured,
        options.expectedSectionCount,
        paper
      ),
    };
  }

  // Case D: Genuine Multi-Page CV -> reset to clean baseline t = 0
  applyAutoFitTokens(el, baseline);
  return {
    mode,
    paperSize,
    ...baseline,
    isA4Width: true,
    ...classifyFitStatus(
      mode,
      baseline,
      baselineState,
      options.expectedSectionCount,
      paper
    ),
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
    if (
      !hidden.has("experience") &&
      content.experience.some((i) => i.metadata?.visible !== false)
    )
      count++;
    if (
      !hidden.has("projects") &&
      content.projects.some((i) => i.metadata?.visible !== false)
    )
      count++;
    if (
      !hidden.has("education") &&
      content.education.some((i) => i.metadata?.visible !== false)
    )
      count++;
    if (
      !hidden.has("skills") &&
      content.skills.some((i) => i.metadata?.visible !== false)
    )
      count++;
    if (
      !hidden.has("certifications") &&
      content.certifications.some((i) => i.metadata?.visible !== false)
    )
      count++;
    if (
      !hidden.has("achievements") &&
      content.achievements.some((i) => i.metadata?.visible !== false)
    )
      count++;
    if (!hidden.has("languages") && content.languages.some((l) => l.name))
      count++;
    if (
      content.contact.portfolio_url ||
      content.contact.github_url ||
      content.contact.linkedin_url
    )
      count++;
    return count;
  }

  if (dedicatedMarkup && templateId === "classic-ats") {
    let count = 0;
    if (!hidden.has("summary") && content.summary) count++;
    if (
      !hidden.has("skills") &&
      content.skills.some((i) => i.metadata?.visible !== false)
    )
      count++;
    if (
      !hidden.has("experience") &&
      content.experience.some((i) => i.metadata?.visible !== false)
    )
      count++;
    if (
      !hidden.has("projects") &&
      content.projects.some((i) => i.metadata?.visible !== false)
    )
      count++;
    if (
      !hidden.has("education") &&
      content.education.some((i) => i.metadata?.visible !== false)
    )
      count++;
    if (!hidden.has("certifications") && hasVisibleEntries("certifications")) count++;
    if (!hidden.has("achievements") && hasVisibleEntries("achievements")) count++;
    if (!hidden.has("languages") && content.languages.some((l) => l.name))
      count++;
    return count;
  }

  let count = 0;
  for (const id of resumeSectionIds(content, templateId)) {
    if (hidden.has(id)) continue;
    if (id === "summary" && content.summary) count++;
    else if (id === "languages" && content.languages.some((l) => l.name))
      count++;
    else if (
      Object.hasOwn(ENTRY_SECTIONS, id) &&
      hasVisibleEntries(id as EntrySection)
    )
      count++;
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
