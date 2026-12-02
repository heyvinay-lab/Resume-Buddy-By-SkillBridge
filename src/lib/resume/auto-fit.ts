export interface AutoFitTokens {
  fontScale: number;
  padY: number;
  padX: number;
  sectionGap: number;
  itemGap: number;
  lineHeight: number;
}

const A4_TARGET_MAX_PX = 1122;
const A4_UNDERFILL_THRESHOLD_PX = 1040;
const A4_FILL_CEILING_PX = 1114;
const A4_MIN_DESKTOP_WIDTH_PX = 700;

const BASELINE_TOKENS: AutoFitTokens = {
  fontScale: 1,
  padY: 26,
  padX: 34,
  sectionGap: 14,
  itemGap: 10,
  lineHeight: 1.44,
};

function applyAutoFitTokens(el: HTMLElement, tokens: AutoFitTokens): void {
  el.style.setProperty("--rb-font-scale", String(tokens.fontScale));
  el.style.setProperty("--rb-page-pad", `${tokens.padY}px ${tokens.padX}px`);
  el.style.setProperty("--rb-section-gap", `${tokens.sectionGap}px`);
  el.style.setProperty("--rb-item-gap", `${tokens.itemGap}px`);
  el.style.setProperty("--rb-line-height", String(tokens.lineHeight));
}

export function clearAutoFitVars(el: HTMLElement): void {
  el.style.removeProperty("--rb-font-scale");
  el.style.removeProperty("--rb-page-pad");
  el.style.removeProperty("--rb-section-gap");
  el.style.removeProperty("--rb-item-gap");
  el.style.removeProperty("--rb-line-height");
}

/**
 * Temporarily removes the 297mm minimum page height to read true natural
 * content height before restoring the visual sheet height prior to paint.
 */
export function measureNaturalContainerHeight(el: HTMLElement): number {
  const prevMinHeight = el.style.minHeight;
  el.style.minHeight = "0px";
  const measured = el.scrollHeight;
  el.style.minHeight = prevMinHeight;
  return measured;
}

/**
 * Dynamically solves bounded `--rb-*` CSS custom properties on `.resume-container`
 * when `spacingMode === "auto"` so resumes neither overflow 1 A4 page nor look sparse.
 * Returns the final measured natural height in CSS pixels.
 */
export function solveAndApplyAutoFit(el: HTMLElement): number {
  if (el.clientWidth < A4_MIN_DESKTOP_WIDTH_PX) {
    clearAutoFitVars(el);
    return measureNaturalContainerHeight(el);
  }

  let currentTokens: AutoFitTokens = { ...BASELINE_TOKENS };
  applyAutoFitTokens(el, currentTokens);
  let height = measureNaturalContainerHeight(el);

  if (height > A4_TARGET_MAX_PX) {
    // Stage 1: tighten padding, gaps, and line-height first
    const tightenSteps = [0.25, 0.5, 0.75, 1];
    for (const t of tightenSteps) {
      currentTokens = {
        fontScale: 1,
        padY: Math.round(26 - 14 * t),
        padX: Math.round(34 - 12 * t),
        sectionGap: Math.round(14 - 8 * t),
        itemGap: Math.round(10 - 6 * t),
        lineHeight: Number((1.44 - 0.22 * t).toFixed(3)),
      };
      applyAutoFitTokens(el, currentTokens);
      height = measureNaturalContainerHeight(el);
      if (height <= A4_TARGET_MAX_PX) {
        return height;
      }
    }

    // Stage 2: gently scale down typography down to readable floor 0.85
    for (let scale = 0.98; scale >= 0.849; scale -= 0.02) {
      currentTokens = {
        ...currentTokens,
        fontScale: Number(Math.max(0.85, scale).toFixed(2)),
      };
      applyAutoFitTokens(el, currentTokens);
      height = measureNaturalContainerHeight(el);
      if (height <= A4_TARGET_MAX_PX) {
        return height;
      }
    }

    return height;
  }

  if (height < A4_UNDERFILL_THRESHOLD_PX) {
    // Expand gaps, padding, line-height, and scale (max 1.06) without overflowing 1 A4 sheet
    let bestTokens = currentTokens;
    let bestHeight = height;

    const expandSteps = [0.14, 0.28, 0.42, 0.56, 0.7, 0.85, 1];
    for (const u of expandSteps) {
      const candidate: AutoFitTokens = {
        fontScale: Number(Math.min(1.06, 1 + 0.06 * u).toFixed(3)),
        padY: Math.round(26 + 16 * u),
        padX: Math.round(34 + 6 * u),
        sectionGap: Math.round(14 + 18 * u),
        itemGap: Math.round(10 + 12 * u),
        lineHeight: Number((1.44 + 0.22 * u).toFixed(3)),
      };
      applyAutoFitTokens(el, candidate);
      const nextHeight = measureNaturalContainerHeight(el);
      if (nextHeight <= A4_FILL_CEILING_PX) {
        bestTokens = candidate;
        bestHeight = nextHeight;
        if (nextHeight >= A4_UNDERFILL_THRESHOLD_PX) {
          break;
        }
      } else {
        break;
      }
    }

    applyAutoFitTokens(el, bestTokens);
    return bestHeight;
  }

  return height;
}
