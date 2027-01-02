import { PAPER_DIMENSIONS } from "@/lib/resume/auto-fit";
import type { PaperSize } from "@/types/resume";

export const PRINT_PAGE_SAFETY_HEADROOM_PX = 10;

export interface MeasuredEntry {
  id: string;
  heightPx: number;
  headerHeightPx?: number;
  bulletHeightsPx: number[];
}

export interface MeasuredColumnSection {
  id: string;
  headingHeightPx: number;
  entries: MeasuredEntry[];
}

export interface ResumeEntrySlice {
  entryId: string;
  bulletStart?: number;
  bulletEnd?: number;
  continuation?: boolean;
}

export interface ResumeSectionSlice {
  sectionId: string;
  entrySlices: ResumeEntrySlice[];
  continuation?: boolean;
}

export interface ResumePagePlan {
  pageNumber: number;
  includeHeader: boolean;
  leftSections: ResumeSectionSlice[];
  rightSections: ResumeSectionSlice[];
}

interface PaginateColumnOptions {
  sections: MeasuredColumnSection[];
  page1BudgetPx: number;
  pageNBudgetPx: number;
  sectionGapPx: number;
  entryGapPx: number;
}

/**
 * Splits a single column of measured sections & entries across physical pages:
 * - Keeps section headings attached to their first entry (never orphans `<h2>`).
 * - Keeps short entries atomic (`heightPx <= remaining`) and splits oversized
 *   multi-bullet entries at bullet boundaries instead of leaving half-page blanks.
 */
function paginateColumn(opts: PaginateColumnOptions): ResumeSectionSlice[][] {
  const { sections, page1BudgetPx, pageNBudgetPx, sectionGapPx, entryGapPx } = opts;
  if (sections.length === 0) return [];

  const pages: ResumeSectionSlice[][] = [];
  let currentPageIndex = 0;
  let currentPageSlices: ResumeSectionSlice[] = [];
  let usedHeightPx = 0;

  const pageBudget = (pageIdx: number) =>
    Math.max(120, pageIdx === 0 ? page1BudgetPx : pageNBudgetPx);

  const flushPage = () => {
    if (currentPageSlices.length > 0) {
      pages[currentPageIndex] = currentPageSlices;
    }
    currentPageIndex += 1;
    currentPageSlices = [];
    usedHeightPx = 0;
  };

  for (const section of sections) {
    if (section.entries.length === 0) continue;

    let currentSectionSlice: ResumeSectionSlice | null = null;
    let headingPlacedOnCurrentPage = false;
    let isContinuationSection = false;

    const startSectionSlice = (nextEntryCostPx: number): ResumeSectionSlice => {
      if (currentSectionSlice) return currentSectionSlice;
      const gapAboveSection = currentPageSlices.length > 0 ? sectionGapPx : 0;
      const neededToStart =
        gapAboveSection + section.headingHeightPx + nextEntryCostPx;

      if (
        currentPageSlices.length > 0 &&
        usedHeightPx + neededToStart > pageBudget(currentPageIndex)
      ) {
        flushPage();
      }

      const freshGap = currentPageSlices.length > 0 ? sectionGapPx : 0;
      usedHeightPx += freshGap + section.headingHeightPx;
      headingPlacedOnCurrentPage = true;
      const created: ResumeSectionSlice = {
        sectionId: section.id,
        continuation: isContinuationSection,
        entrySlices: [],
      };
      currentSectionSlice = created;
      currentPageSlices.push(created);
      return created;
    };

    for (let entryIdx = 0; entryIdx < section.entries.length; entryIdx += 1) {
      const entry = section.entries[entryIdx];
      const bulletCount = entry.bulletHeightsPx.length;
      const entryHeaderPx =
        entry.headerHeightPx ??
        Math.max(
          28,
          bulletCount > 0
            ? Math.max(
                24,
                entry.heightPx -
                  entry.bulletHeightsPx.reduce((acc, h) => acc + h, 0)
              )
            : entry.heightPx
        );
      const firstBulletPx = bulletCount > 0 ? entry.bulletHeightsPx[0] ?? 22 : 0;
      const minStartHeight = bulletCount > 0 ? entryHeaderPx + firstBulletPx : entry.heightPx;

      let activeSection = startSectionSlice(minStartHeight);

      const gapAboveEntry = activeSection.entrySlices.length > 0 ? entryGapPx : 0;
      const budget = pageBudget(currentPageIndex);

      if (usedHeightPx + gapAboveEntry + entry.heightPx <= budget) {
        usedHeightPx += gapAboveEntry + entry.heightPx;
        activeSection.entrySlices.push({ entryId: entry.id });
        continue;
      }

      // Check if an entry should split gracefully by bullets instead of leaving large empty space
      const canAttemptSplit =
        bulletCount >= 2 &&
        (entry.heightPx > budget * 0.38 ||
          usedHeightPx + gapAboveEntry + minStartHeight <= budget);

      if (canAttemptSplit) {
        if (usedHeightPx + gapAboveEntry + minStartHeight > budget && usedHeightPx > 0) {
          isContinuationSection = activeSection.entrySlices.length > 0;
          if (activeSection.entrySlices.length === 0) {
            // Undo empty section heading before flushing
            currentPageSlices.pop();
          }
          flushPage();
          currentSectionSlice = null;
          activeSection = startSectionSlice(minStartHeight);
        }

        let bStart = 0;
        let partIdx = 0;
        while (bStart < bulletCount) {
          const activeBudget = pageBudget(currentPageIndex);
          const extraGap = activeSection.entrySlices.length > 0 ? entryGapPx : 0;
          const headerCost = partIdx === 0 ? entryHeaderPx : Math.min(28, entryHeaderPx);
          let runningCost = usedHeightPx + extraGap + headerCost;
          let bEnd = bStart;

          while (bEnd < bulletCount) {
            const bH = entry.bulletHeightsPx[bEnd] ?? 24;
            if (runningCost + bH <= activeBudget || bEnd === bStart) {
              runningCost += bH;
              bEnd += 1;
            } else {
              break;
            }
          }

          if (
            runningCost > activeBudget &&
            bEnd === bStart + 1 &&
            currentPageSlices.length > 0 &&
            activeSection.entrySlices.length > 0
          ) {
            flushPage();
            currentSectionSlice = null;
            isContinuationSection = true;
            activeSection = startSectionSlice(minStartHeight);
            continue;
          }

          usedHeightPx = runningCost;
          activeSection.entrySlices.push({
            entryId: entry.id,
            bulletStart: bStart,
            bulletEnd: bEnd,
            continuation: partIdx > 0,
          });
          bStart = bEnd;
          partIdx += 1;

          if (bStart < bulletCount) {
            isContinuationSection = true;
            flushPage();
            currentSectionSlice = null;
            activeSection = startSectionSlice(
              Math.min(28, entryHeaderPx) + (entry.bulletHeightsPx[bStart] ?? 22)
            );
          }
        }
        continue;
      }

      // Atomic move of whole entry to next page (and pull heading if zero entries were placed yet!)
      if (!headingPlacedOnCurrentPage || activeSection.entrySlices.length === 0) {
        currentPageSlices.pop();
        flushPage();
        currentSectionSlice = null;
        activeSection = startSectionSlice(entry.heightPx);
        usedHeightPx += entry.heightPx;
        activeSection.entrySlices.push({ entryId: entry.id });
      } else {
        isContinuationSection = true;
        flushPage();
        currentSectionSlice = null;
        activeSection = startSectionSlice(entry.heightPx);
        usedHeightPx += entry.heightPx;
        activeSection.entrySlices.push({ entryId: entry.id });
      }
    }
  }

  if (currentPageSlices.length > 0) {
    pages[currentPageIndex] = currentPageSlices;
  }

  return pages.filter((p) => p.length > 0);
}

/**
 * Pure deterministic page assignment from measured section/entry/bullet heights.
 */
export function paginateByMeasuredHeights(opts: {
  paperSize: PaperSize;
  pagePadYPx: number;
  headerHeightPx: number;
  headerGapPx: number;
  sectionGapPx: number;
  entryGapPx: number;
  leftColGapPx?: number;
  rightColGapPx?: number;
  leftSections: MeasuredColumnSection[];
  rightSections: MeasuredColumnSection[];
}): ResumePagePlan[] {
  const paper = PAPER_DIMENSIONS[opts.paperSize];
  const padYTotal = opts.pagePadYPx * 2;
  const pageNBudgetPx = Math.max(
    180,
    paper.heightPx - padYTotal - PRINT_PAGE_SAFETY_HEADROOM_PX
  );
  const page1BudgetPx = Math.max(
    140,
    pageNBudgetPx - opts.headerHeightPx - opts.headerGapPx
  );

  const leftPages = paginateColumn({
    sections: opts.leftSections,
    page1BudgetPx,
    pageNBudgetPx,
    sectionGapPx: opts.leftColGapPx ?? opts.sectionGapPx,
    entryGapPx: opts.entryGapPx,
  });

  const rightPages = paginateColumn({
    sections: opts.rightSections,
    page1BudgetPx,
    pageNBudgetPx,
    sectionGapPx: opts.rightColGapPx ?? opts.sectionGapPx,
    entryGapPx: opts.entryGapPx,
  });

  const totalPages = Math.max(1, leftPages.length, rightPages.length);
  const plans: ResumePagePlan[] = [];
  for (let i = 0; i < totalPages; i += 1) {
    const leftSections = leftPages[i] ?? [];
    const rightSections = rightPages[i] ?? [];
    if (i > 0 && leftSections.length === 0 && rightSections.length === 0) {
      continue;
    }
    plans.push({
      pageNumber: plans.length + 1,
      includeHeader: i === 0,
      leftSections,
      rightSections,
    });
  }

  return plans.length > 0
    ? plans
    : [{ pageNumber: 1, includeHeader: true, leftSections: [], rightSections: [] }];
}

function unscaledRectHeight(el: Element, scale: number): number {
  const hEl = el as HTMLElement;
  const rectH =
    typeof hEl.getBoundingClientRect === "function"
      ? hEl.getBoundingClientRect().height
      : 0;
  const offsetH = typeof hEl.offsetHeight === "number" ? hEl.offsetHeight : 0;
  if (Math.abs(scale - 1) < 0.002) {
    return offsetH > 0 ? Math.max(offsetH, Math.round(rectH)) : Math.ceil(rectH);
  }
  if (rectH > 0 && scale > 0.01) {
    return Math.max(offsetH, Math.ceil(rectH / scale));
  }
  return offsetH;
}

function readMeasuredColumn(
  colEl: HTMLElement | null,
  scale: number,
  headingGapPx: number,
  bulletGapPx: number
): MeasuredColumnSection[] {
  if (!colEl) return [];
  const sectionEls = Array.from(colEl.querySelectorAll<HTMLElement>("[data-rb-section]"));
  const result: MeasuredColumnSection[] = [];

  for (const secEl of sectionEls) {
    const id = secEl.getAttribute("data-rb-section");
    if (!id) continue;
    const h2 = secEl.querySelector("h2");
    const headingHeightPx = h2 ? unscaledRectHeight(h2, scale) + headingGapPx : 24;

    const entryEls = Array.from(secEl.querySelectorAll<HTMLElement>("[data-rb-entry]"));
    const entries: MeasuredEntry[] =
      entryEls.length > 0
        ? entryEls.map((entryEl, idx) => {
            const entryId = entryEl.getAttribute("data-rb-entry") || `${id}-${idx}`;
            const heightPx = Math.max(18, unscaledRectHeight(entryEl, scale));
            const bulletEls = Array.from(
              entryEl.querySelectorAll<HTMLElement>("[data-rb-bullet]")
            );
            const bulletHeightsPx = bulletEls.map((b) =>
              Math.max(14, unscaledRectHeight(b, scale) + bulletGapPx)
            );
            const bulletsSum = bulletHeightsPx.reduce((a, b) => a + b, 0);
            const headerHeightPx =
              bulletEls.length > 0
                ? Math.max(24, heightPx - bulletsSum)
                : undefined;
            return {
              id: entryId,
              heightPx,
              headerHeightPx,
              bulletHeightsPx,
            };
          })
        : [
            {
              id: `${id}-body`,
              heightPx: Math.max(20, unscaledRectHeight(secEl, scale) - headingHeightPx),
              bulletHeightsPx: [],
            },
          ];

    result.push({
      id,
      headingHeightPx,
      entries,
    });
  }

  return result;
}

/**
 * Extracts actual rendered header, section, entry, and bullet heights from the
 * unscaled measurement container so pagination uses real typography & wrapping.
 */
export function paginateFromMeasureDom(opts: {
  containerEl: HTMLElement;
  paperSize: PaperSize;
  pagePadYPx: number;
  headerGapPx: number;
  sectionGapPx: number;
  entryGapPx: number;
  headingGapPx?: number;
  bulletGapPx?: number;
  leftColGapPx?: number;
  rightColGapPx?: number;
  activeScale?: number;
}): ResumePagePlan[] {
  const { containerEl, activeScale = 1, headingGapPx = 4, bulletGapPx = 2 } = opts;
  const measureEl =
    containerEl.querySelector<HTMLElement>(".resume-content-measure") ?? containerEl;
  const headerEl =
    measureEl.querySelector<HTMLElement>("[data-rb-header], header") ?? null;
  const headerHeightPx = headerEl ? unscaledRectHeight(headerEl, activeScale) : 88;
  const leftCol = measureEl.querySelector<HTMLElement>('[data-rb-col="left"]');
  const rightCol = measureEl.querySelector<HTMLElement>('[data-rb-col="right"]');

  const leftSections = readMeasuredColumn(leftCol, activeScale, headingGapPx, bulletGapPx);
  const rightSections = readMeasuredColumn(rightCol, activeScale, headingGapPx, bulletGapPx);

  return paginateByMeasuredHeights({
    paperSize: opts.paperSize,
    pagePadYPx: opts.pagePadYPx,
    headerHeightPx,
    headerGapPx: opts.headerGapPx,
    sectionGapPx: opts.sectionGapPx,
    entryGapPx: opts.entryGapPx,
    leftColGapPx: opts.leftColGapPx,
    rightColGapPx: opts.rightColGapPx,
    leftSections,
    rightSections,
  });
}
