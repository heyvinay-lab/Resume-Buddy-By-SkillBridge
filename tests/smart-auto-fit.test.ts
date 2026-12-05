import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ClassicAtsTemplate } from "@/components/templates/ClassicAtsTemplate";
import { PortfolioV1Template } from "@/components/templates/PortfolioV1Template";
import { StructuredTemplate } from "@/components/templates/StructuredTemplate";
import { ResumeLayoutSchema } from "@/lib/ai/schemas";
import {
  A4_PAGE_BREAK_THRESHOLD_PX,
  A4_SAFE_SINGLE_MAX_PX,
  A4_TARGET_MAX_PX,
  A4_TARGET_MIN_PX,
  FONT_SCALE_FLOOR,
  FONT_SCALE_MAX,
  countExpectedSections,
  solveSmartAutoFit,
} from "@/lib/resume/auto-fit";
import {
  DEFAULT_RESUME_LAYOUT,
  emptyResume,
  newResumeEntry,
  resetFormattingLayout,
} from "@/lib/resume/document";
import {
  buildLayoutCustomizationPatch,
  buildResetFormattingPatch,
  buildSpacingModePatch,
  resolveEffectiveSpacing,
} from "@/lib/resume/spacing-preference";
import { SAMPLE_PORTFOLIO_RESUME } from "@/lib/sample-resume";
import { RESUME_TEMPLATE_IDS, type TailoredResume } from "@/types/resume";

function makeSyntheticResumeEl({
  baseHeightPx,
  slopePerPt = 95,
  slopePerMarginMm = 16,
  slopePerSectionGap = 5,
  scrollWidth = 794,
  leftBase = 0,
  rightBase = 0,
  leftSections = 3,
  rightSections = 4,
  renderedSectionCount = 6,
}: {
  baseHeightPx: number;
  slopePerPt?: number;
  slopePerMarginMm?: number;
  slopePerSectionGap?: number;
  scrollWidth?: number;
  leftBase?: number;
  rightBase?: number;
  leftSections?: number;
  rightSections?: number;
  renderedSectionCount?: number;
}) {
  const vars = new Map<string, string>();
  let measureReads = 0;
  const getVars = () => ({
    bodyPt: Number.parseFloat(vars.get("--rb-body-size") ?? "10.5"),
    fontScale: Number.parseFloat(vars.get("--rb-font-scale") ?? "1"),
    pagePadY: Number.parseFloat(vars.get("--rb-page-pad-y") ?? "32"),
    headerGap: Number.parseFloat(vars.get("--rb-header-gap") ?? "16"),
    sectionGap: Number.parseFloat(vars.get("--rb-section-gap") ?? "16"),
    col1Gap: Number.parseFloat(vars.get("--rb-col1-gap") ?? "16"),
    col2Gap: Number.parseFloat(vars.get("--rb-col2-gap") ?? "16"),
    entryGap: Number.parseFloat(vars.get("--rb-item-gap") ?? "10"),
    bulletGap: Number.parseFloat(vars.get("--rb-bullet-gap") ?? "4"),
    lineHeight: Number.parseFloat(vars.get("--rb-line-height") ?? "1.42"),
  });

  const makeCol = (base: number, isLeft: boolean, sections: number) => ({
    get scrollHeight() {
      const v = getVars();
      const gap = isLeft ? v.col1Gap : v.col2Gap;
      return Math.round(
        base * v.fontScale +
          (gap - 16) * Math.max(0, sections - 1) +
          (v.lineHeight - 1.42) * 140
      );
    },
    get offsetHeight() {
      return this.scrollHeight;
    },
    querySelectorAll: () => Array.from({ length: sections }),
  });

  const leftCol = leftBase > 0 ? makeCol(leftBase, true, leftSections) : null;
  const rightCol = rightBase > 0 ? makeCol(rightBase, false, rightSections) : null;

  const computeNaturalHeight = () => {
    measureReads++;
    const v = getVars();
    if (leftCol && rightCol) {
      const headerPx = 110 + (v.headerGap - 16);
      return (
        headerPx +
        v.pagePadY * 2 +
        Math.max(leftCol.scrollHeight, rightCol.scrollHeight)
      );
    }
    return Math.round(
      baseHeightPx * Math.pow(v.fontScale, 1.05) +
        (v.pagePadY - 32) * 2 +
        (v.headerGap - 16) +
        (v.sectionGap - 16) * slopePerSectionGap +
        (v.entryGap - 10) * 3.5 +
        (v.bulletGap - 4) * 3 +
        (v.lineHeight - 1.42) * 240 +
        ((v.bodyPt - 10.5 * v.fontScale) * slopePerPt)
    );
  };

  const measureEl = {
    get scrollHeight() {
      return computeNaturalHeight();
    },
    querySelector: (selector: string) => {
      if (selector === '[data-rb-col="left"]') return leftCol;
      if (selector === '[data-rb-col="right"]') return rightCol;
      return null;
    },
    querySelectorAll: () => Array.from({ length: renderedSectionCount }),
  };

  const el = {
    clientWidth: 794,
    scrollWidth,
    style: {
      minHeight: "1122px",
      setProperty: (k: string, v: string) => vars.set(k, v),
      removeProperty: (k: string) => vars.delete(k),
    },
    querySelector: (selector: string) => {
      if (selector === ".resume-content-measure") return measureEl;
      if (selector === '[data-rb-col="left"]') return leftCol;
      if (selector === '[data-rb-col="right"]') return rightCol;
      return null;
    },
    querySelectorAll: () => Array.from({ length: renderedSectionCount }),
    // Outer page sheet stays >= 1122px while inner .resume-content-measure returns true height
    get scrollHeight() {
      return Math.max(1122, computeNaturalHeight());
    },
  } as unknown as HTMLElement;

  void slopePerMarginMm;
  return { el, vars, getMeasureReads: () => measureReads };
}

describe("Smart A4 Auto Fit Engine", () => {
  it("reports Underfilled page honestly on ultra-sparse stubs without artificial stretching", () => {
    const { el, getMeasureReads } = makeSyntheticResumeEl({
      baseHeightPx: 410,
      renderedSectionCount: 2,
    });
    const result = solveSmartAutoFit(el, { spacingMode: "auto" });

    expect(result.statusKind).toBe("underfilled");
    expect(result.statusLabel).toBe("Underfilled page");
    expect(result.fontScale).toBeLessThanOrEqual(FONT_SCALE_MAX);
    expect(result.lineHeight).toBeLessThanOrEqual(1.64);
    expect(result.pagePadYPx).toBeLessThanOrEqual(46);
    expect(result.pageCount).toBe(1);
    expect(result.overflows).toBe(false);
    expect(getMeasureReads()).toBeLessThanOrEqual(11);
  });

  it("expands shorter resumes (summary + 1 project + 2 edu ~740px) into 93-98.5% A4 fill with pageCount=1", () => {
    const { el, vars, getMeasureReads } = makeSyntheticResumeEl({
      baseHeightPx: 740,
      renderedSectionCount: 6,
    });
    const result = solveSmartAutoFit(el, { spacingMode: "auto" });

    expect(result.statusKind).toBe("optimized-single");
    expect(result.statusLabel).toBe("Optimized for one A4 page");
    expect(result.t).toBeGreaterThan(0);
    expect(result.fontScale).toBeGreaterThan(1.0);
    expect(result.fontScale).toBeLessThanOrEqual(FONT_SCALE_MAX);
    expect(result.lineHeight).toBeLessThanOrEqual(1.64);
    expect(result.utilizationPct).toBeGreaterThanOrEqual(93);
    expect(result.utilizationPct).toBeLessThanOrEqual(99);
    expect(result.naturalHeightPx).toBeGreaterThanOrEqual(A4_TARGET_MIN_PX);
    expect(result.naturalHeightPx).toBeLessThanOrEqual(A4_SAFE_SINGLE_MAX_PX);
    expect(result.pageCount).toBe(1);
    expect(vars.get("--rb-font-scale")).toBe(String(result.fontScale));
    expect(vars.get("--rb-page-pad-y")).toBe(`${result.pagePadYPx}px`);
    expect(getMeasureReads()).toBeLessThanOrEqual(11);
  });

  it("binary-searches moderate content cleanly inside 1055-1105px in <=10 passes", () => {
    const { el, getMeasureReads } = makeSyntheticResumeEl({
      baseHeightPx: 940,
      renderedSectionCount: 6,
    });
    const result = solveSmartAutoFit(el, { spacingMode: "auto" });

    expect(result.statusKind).toBe("optimized-single");
    expect(result.pageCount).toBe(1);
    expect(result.naturalHeightPx).toBeGreaterThanOrEqual(A4_TARGET_MIN_PX);
    expect(result.naturalHeightPx).toBeLessThanOrEqual(A4_SAFE_SINGLE_MAX_PX);
    expect(result.naturalHeightPx).toBeLessThanOrEqual(A4_TARGET_MAX_PX + 10);
    expect(getMeasureReads()).toBeLessThanOrEqual(11);
  });

  it("compresses slightly overflowing resumes (~1250px) cleanly onto pageCount=1 above 0.84 scale floor", () => {
    const { el, getMeasureReads } = makeSyntheticResumeEl({ baseHeightPx: 1250 });
    const result = solveSmartAutoFit(el, { spacingMode: "auto" });

    expect(result.statusKind).toBe("optimized-single");
    expect(result.pageCount).toBe(1);
    expect(result.t).toBeLessThan(0);
    expect(result.fontScale).toBeGreaterThanOrEqual(FONT_SCALE_FLOOR);
    expect(result.pagePadYPx).toBeGreaterThanOrEqual(22);
    expect(result.naturalHeightPx).toBeLessThanOrEqual(A4_SAFE_SINGLE_MAX_PX);
    expect(getMeasureReads()).toBeLessThanOrEqual(11);
  });

  it("refuses to crush heavy senior CVs (~2000px) below 0.84 and enters pageCount=2 at clean baseline", () => {
    const { el } = makeSyntheticResumeEl({ baseHeightPx: 2000 });
    const result = solveSmartAutoFit(el, { spacingMode: "auto" });

    expect(result.statusKind).toBe("fits-two-pages");
    expect(result.statusLabel).toBe("Fits two A4 pages");
    expect(result.pageCount).toBe(2);
    expect(result.t).toBe(0);
    expect(result.fontScale).toBe(1);
    expect(result.naturalHeightPx).toBeGreaterThan(A4_PAGE_BREAK_THRESHOLD_PX);
  });

  it("balances shorter and taller columns in two-column layouts evenly toward full A4 fill", () => {
    const { el } = makeSyntheticResumeEl({
      baseHeightPx: 980,
      leftBase: 760,
      rightBase: 640,
      leftSections: 3,
      rightSections: 4,
    });
    const result = solveSmartAutoFit(el, {
      spacingMode: "auto",
      templateId: "portfolio-v1",
    });

    expect(result.pageCount).toBe(1);
    expect(result.colRightGapPx).toBeGreaterThan(result.colLeftGapPx);
    expect(result.naturalHeightPx).toBeLessThanOrEqual(A4_SAFE_SINGLE_MAX_PX);
  });

  it("prioritizes page minimization cleanly in Compact Fit mode", () => {
    const { el } = makeSyntheticResumeEl({ baseHeightPx: 1250 });
    const result = solveSmartAutoFit(el, { spacingMode: "compact" });

    expect(result.mode).toBe("compact");
    expect(result.pageCount).toBe(1);
    expect(result.statusKind).toBe("optimized-single");
    expect(result.fontScale).toBeGreaterThanOrEqual(FONT_SCALE_FLOOR);
  });

  it("guards against horizontal clipping and missing expected sections", () => {
    const clipped = makeSyntheticResumeEl({
      baseHeightPx: 960,
      scrollWidth: 850,
    });
    const clippedReport = solveSmartAutoFit(clipped.el, { spacingMode: "standard" });
    expect(clippedReport.clipped).toBe(true);
    expect(clippedReport.statusKind).toBe("overflow");
    expect(clippedReport.statusLabel).toBe("Content overflow");

    const missing = makeSyntheticResumeEl({
      baseHeightPx: 960,
      renderedSectionCount: 2,
    });
    const missingReport = solveSmartAutoFit(missing.el, {
      spacingMode: "auto",
      expectedSectionCount: 4,
    });
    expect(missingReport.missingContent).toBe(true);
    expect(missingReport.statusKind).toBe("overflow");
  });

  it("validates extended ResumeLayout schema fields and preserves section order on reset", () => {
    const parsed = ResumeLayoutSchema.parse({
      ...DEFAULT_RESUME_LAYOUT,
      section_order: ["projects", "experience"],
      hidden_sections: ["certifications"],
      line_height: 1.5,
      entry_gap: 12,
      paragraph_gap: 5,
      heading_scale: 1.12,
    });
    expect(parsed.line_height).toBe(1.5);
    expect(parsed.entry_gap).toBe(12);

    const reset = resetFormattingLayout(parsed);
    expect(reset.font_size).toBe(DEFAULT_RESUME_LAYOUT.font_size);
    expect(reset.margin_mm).toBe(DEFAULT_RESUME_LAYOUT.margin_mm);
    expect(reset.section_order).toEqual(["projects", "experience"]);
    expect(reset.hidden_sections).toEqual(["certifications"]);
  });

  it("renders all 8 templates cleanly with hidden sections and long uninterrupted URLs", () => {
    const customContent = {
      ...emptyResume("Taylor Engineer"),
      contact: {
        ...SAMPLE_PORTFOLIO_RESUME.contact,
        full_name: "Taylor Engineer",
        portfolio_url:
          "https://portfolio.example.test/very-long-unbroken-segment-for-verification-1234567890abcdef",
      },
      summary: SAMPLE_PORTFOLIO_RESUME.summary,
      experience: [
        {
          ...newResumeEntry("u1", "experience", "Senior Systems Engineer", 0),
          bullets: [
            "Led architecture migration across https://docs.example.test/architecture/zero-downtime-migration-v2.",
          ],
        },
      ],
      projects: SAMPLE_PORTFOLIO_RESUME.projects,
      education: SAMPLE_PORTFOLIO_RESUME.education,
      skills: SAMPLE_PORTFOLIO_RESUME.skills,
      certifications: [
        newResumeEntry("u1", "certification", "Hidden Cert Secret Title", 0),
      ],
      languages: [{ name: "English", proficiency: "Native" }],
      layout: {
        ...DEFAULT_RESUME_LAYOUT,
        hidden_sections: ["certifications"],
      },
    };

    expect(countExpectedSections(customContent, "portfolio-v1", true)).toBe(7);

    const portfolioHtml = renderToStaticMarkup(
      createElement(PortfolioV1Template, {
        content: customContent,
        spacingMode: "auto",
      })
    );
    expect(portfolioHtml).toContain("Taylor Engineer");
    expect(portfolioHtml).toContain('data-template="portfolio-v1"');
    expect(portfolioHtml).toContain("resume-page-sheet");
    expect(portfolioHtml).toContain("resume-content-measure");
    expect(portfolioHtml).not.toMatch(/\b(sm|md|lg|xl):/);
    expect(portfolioHtml).not.toContain("Hidden Cert Secret Title");

    const classicHtml = renderToStaticMarkup(
      createElement(ClassicAtsTemplate, {
        content: customContent,
        spacingMode: "auto",
      })
    );
    expect(classicHtml).toContain("Taylor Engineer");
    expect(classicHtml).toContain('data-template="classic-ats"');
    expect(classicHtml).toContain("resume-page-sheet");
    expect(classicHtml).toContain("resume-content-measure");
    expect(classicHtml).not.toMatch(/\b(sm|md|lg|xl):/);
    expect(classicHtml).not.toContain("Hidden Cert Secret Title");

    for (const templateId of RESUME_TEMPLATE_IDS) {
      const flowHtml = renderToStaticMarkup(
        createElement(StructuredTemplate, {
          content: customContent,
          templateId,
          spacingMode: "auto",
          interactiveLinks: false,
        })
      );
      expect(flowHtml).toContain(`data-template="${templateId}"`);
      expect(flowHtml).toContain("resume-page-sheet");
      expect(flowHtml).toContain("resume-content-measure");
      expect(flowHtml).toContain("Taylor Engineer");
      expect(flowHtml).not.toMatch(/\b(sm|md|lg|xl):/);
      expect(flowHtml).not.toContain("Hidden Cert Secret Title");
    }
  });

  it("preserves Smart Auto Fit and Compact modes across Postgres spacing_mode fallback via layout.fit_mode", () => {
    const base: TailoredResume = {
      id: "00000000-0000-4000-8000-000000000099",
      user_id: "user-1",
      title: "Portfolio",
      template_id: "portfolio-v1",
      spacing_mode: "standard",
      revision: 3,
      tailored_content: { ...emptyResume("Vinay Kumar") },
      diff_items: [],
      ats_score_before: null,
      ats_score_after: null,
      missing_skills: [],
      created_at: "2026-12-02T00:00:00.000Z",
      updated_at: "2026-12-02T00:00:00.000Z",
    };

    const resetPatch = buildResetFormattingPatch(base);
    expect(resetPatch.spacing_mode).toBe("auto");
    expect(resetPatch.tailored_content.layout?.fit_mode).toBe("smart");

    // Simulate pre-migration DB fallback storing "standard" alongside JSONB layout.fit_mode="smart"
    const resolvedAfterFallback = resolveEffectiveSpacing({
      ...base,
      spacing_mode: "standard",
      tailored_content: resetPatch.tailored_content,
    });
    expect(resolvedAfterFallback.spacing_mode).toBe("auto");

    const compactPatch = buildSpacingModePatch(base, "compact");
    expect(compactPatch.spacing_mode).toBe("compact");
    expect(compactPatch.tailored_content.layout?.fit_mode).toBe("compact");
    expect(
      resolveEffectiveSpacing({
        ...base,
        spacing_mode: "standard",
        tailored_content: compactPatch.tailored_content,
      }).spacing_mode
    ).toBe("compact");

    const manualPatch = buildLayoutCustomizationPatch(
      { ...base, spacing_mode: "auto", tailored_content: resetPatch.tailored_content },
      { font_size: 11.5 },
      true
    );
    expect(manualPatch.spacing_mode).toBe("standard");
    expect(manualPatch.tailored_content?.layout?.fit_mode).toBe("manual");
    expect(
      resolveEffectiveSpacing({
        ...base,
        spacing_mode: "standard",
        tailored_content: manualPatch.tailored_content ?? base.tailored_content,
      }).spacing_mode
    ).toBe("standard");
  });
});
