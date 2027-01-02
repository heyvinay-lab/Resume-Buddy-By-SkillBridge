import { describe, expect, it } from "vitest";
import { BASE_FONT_PT, FONT_SCALE_FLOOR, PAPER_DIMENSIONS, tokensForT } from "@/lib/resume/auto-fit";
import { buildPdfExportFilename } from "@/lib/resume/export-pdf";
import {
  paginateByMeasuredHeights,
  type MeasuredColumnSection,
} from "@/lib/resume/pagination";
import { SYNTHETIC_RESUME_FIXTURES } from "./fixtures/resumes";

describe("PDF Pagination, Filename & Readability Regression Suite", () => {
  it("keeps Auto Fit font size >= 9.5pt and tightens spacing before shrinking font size", () => {
    expect(Math.round(BASE_FONT_PT * FONT_SCALE_FLOOR * 10) / 10).toBeGreaterThanOrEqual(9.5);

    const midTight = tokensForT(-0.45);
    expect(midTight.fontScale).toBe(1);
    expect(midTight.sectionGapPx).toBeLessThan(16);
    expect(midTight.entryGapPx).toBeLessThan(10);

    const maxTight = tokensForT(-1);
    expect(maxTight.bodyFontPt).toBeGreaterThanOrEqual(9.45);
  });

  it("never produces a header-only Page 1 or orphan headings when body sections fill page height", () => {
    const leftSections: MeasuredColumnSection[] = [
      {
        id: "summary",
        headingHeightPx: 28,
        entries: [{ id: "summary-body", heightPx: 92, bulletHeightsPx: [] }],
      },
      {
        id: "projects",
        headingHeightPx: 28,
        entries: [
          { id: "p1", heightPx: 180, bulletHeightsPx: [34, 34, 34] },
          { id: "p2", heightPx: 180, bulletHeightsPx: [34, 34, 34] },
          { id: "p3", heightPx: 180, bulletHeightsPx: [34, 34, 34] },
          { id: "p4", heightPx: 180, bulletHeightsPx: [34, 34, 34] },
        ],
      },
      {
        id: "education",
        headingHeightPx: 28,
        entries: [
          { id: "e1", heightPx: 72, bulletHeightsPx: [] },
          { id: "e2", heightPx: 58, bulletHeightsPx: [] },
        ],
      },
    ];

    const rightSections: MeasuredColumnSection[] = [
      {
        id: "skills",
        headingHeightPx: 28,
        entries: [
          { id: "s1", heightPx: 80, bulletHeightsPx: [] },
          { id: "s2", heightPx: 80, bulletHeightsPx: [] },
          { id: "s3", heightPx: 80, bulletHeightsPx: [] },
        ],
      },
      {
        id: "certifications",
        headingHeightPx: 28,
        entries: [{ id: "c1", heightPx: 110, bulletHeightsPx: [24, 24] }],
      },
      {
        id: "languages",
        headingHeightPx: 28,
        entries: [{ id: "lang-row", heightPx: 42, bulletHeightsPx: [] }],
      },
    ];

    const pages = paginateByMeasuredHeights({
      paperSize: "a4",
      pagePadYPx: 32,
      headerHeightPx: 88,
      headerGapPx: 16,
      sectionGapPx: 16,
      entryGapPx: 10,
      leftSections,
      rightSections,
    });

    expect(pages.length).toBeGreaterThanOrEqual(2);
    // Page 1 MUST include header AND main body sections (never header-only Page 1!)
    expect(pages[0]?.includeHeader).toBe(true);
    expect(pages[0]?.leftSections.length).toBeGreaterThanOrEqual(2);
    expect(pages[0]?.rightSections.length).toBeGreaterThanOrEqual(1);

    // Zero empty pages and zero orphan headings without entries
    for (const p of pages) {
      expect(p.leftSections.length + p.rightSections.length).toBeGreaterThan(0);
      for (const s of [...p.leftSections, ...p.rightSections]) {
        expect(s.entrySlices.length).toBeGreaterThan(0);
      }
    }
  });

  it("splits oversized multi-bullet entries gracefully instead of leaving blank half-pages", () => {
    const pages = paginateByMeasuredHeights({
      paperSize: "a4",
      pagePadYPx: 32,
      headerHeightPx: 90,
      headerGapPx: 16,
      sectionGapPx: 16,
      entryGapPx: 10,
      leftSections: [
        {
          id: "summary",
          headingHeightPx: 28,
          entries: [{ id: "summary-body", heightPx: 180, bulletHeightsPx: [] }],
        },
        {
          id: "experience",
          headingHeightPx: 28,
          entries: [
            {
              id: "exp1",
              headerHeightPx: 42,
              heightPx: 420,
              bulletHeightsPx: [70, 70, 70, 70, 70],
            },
            {
              id: "exp2",
              headerHeightPx: 42,
              heightPx: 480,
              bulletHeightsPx: [72, 72, 72, 72, 72, 72],
            },
          ],
        },
      ],
      rightSections: [],
    });

    expect(pages.length).toBe(2);
    // exp2 starts on Page 1 with first bullets and continues cleanly on Page 2!
    const p1Exp = pages[0].leftSections.find((s) => s.sectionId === "experience");
    const p2Exp = pages[1].leftSections.find((s) => s.sectionId === "experience");
    expect(p1Exp?.entrySlices.length).toBeGreaterThanOrEqual(2);
    expect(p2Exp?.entrySlices.length).toBeGreaterThanOrEqual(1);
    const splitSliceP1 = p1Exp?.entrySlices.find((e) => e.entryId === "exp2");
    const splitSliceP2 = p2Exp?.entrySlices.find((e) => e.entryId === "exp2");
    if (splitSliceP1 && splitSliceP2) {
      expect(splitSliceP1.bulletEnd).toBe(splitSliceP2.bulletStart);
    }
  });

  it("produces single clean Page 1 within safe ceiling for A4 and US Letter budgets", () => {
    const pagesA4 = paginateByMeasuredHeights({
      paperSize: "a4",
      pagePadYPx: 32,
      headerHeightPx: 88,
      headerGapPx: 16,
      sectionGapPx: 16,
      entryGapPx: 10,
      leftSections: [
        { id: "summary", headingHeightPx: 28, entries: [{ id: "sum", heightPx: 90, bulletHeightsPx: [] }] },
        { id: "projects", headingHeightPx: 28, entries: [{ id: "p1", heightPx: 200, bulletHeightsPx: [40, 40] }] },
      ],
      rightSections: [
        { id: "skills", headingHeightPx: 28, entries: [{ id: "s1", heightPx: 120, bulletHeightsPx: [] }] },
      ],
    });
    expect(pagesA4).toHaveLength(1);
    expect(PAPER_DIMENSIONS.a4.widthMm).toBe(210);
    expect(PAPER_DIMENSIONS.a4.heightMm).toBe(297);
    expect(PAPER_DIMENSIONS.letter.widthMm).toBe(215.9);
    expect(PAPER_DIMENSIONS.letter.heightMm).toBe(279.4);
  });

  it("sanitizes PDF filenames for base and tailored resumes without leaking unsafe characters", () => {
    expect(
      buildPdfExportFilename(SYNTHETIC_RESUME_FIXTURES.fresher, "Priya Nair — Resume", "base")
    ).toBe("Priya_Nair_Resume");

    expect(
      buildPdfExportFilename(
        {
          ...SYNTHETIC_RESUME_FIXTURES.fresher,
          contact: { ...SYNTHETIC_RESUME_FIXTURES.fresher.contact, full_name: "Vinay Kumar" },
        },
        "Vinay Kumar — Backend Developer",
        "tailored"
      )
    ).toBe("Vinay_Kumar_Backend_Developer_Resume");

    expect(
      buildPdfExportFilename(
        {
          ...SYNTHETIC_RESUME_FIXTURES.minimal,
          contact: { ...SYNTHETIC_RESUME_FIXTURES.minimal.contact, full_name: "../../etc/passwd <script>" },
        },
        "",
        "base"
      )
    ).not.toMatch(/[<>:"/\\|?*]/);
  });
});
