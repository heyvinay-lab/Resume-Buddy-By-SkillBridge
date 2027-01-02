import mammoth from "mammoth";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PortfolioClassicTemplate } from "@/components/templates/PortfolioClassicTemplate";
import { formatResumeDateRange } from "@/components/templates/formatters";
import {
  TEMPLATE_REGISTRY,
  resolveActiveTemplateId,
} from "@/components/templates/registry";
import type { PdfInspectionResult } from "@/lib/pdf/inspect-pdf";
import { analyzeResume } from "@/lib/resume/analysis";
import {
  LETTER_HEIGHT_PX,
  LETTER_WIDTH_PX,
  PAPER_DIMENSIONS,
  resolvePaperSize,
  solveSmartAutoFit,
} from "@/lib/resume/auto-fit";
import { DEFAULT_RESUME_LAYOUT } from "@/lib/resume/document";
import { exportResumeDocxBytes } from "@/lib/resume/export-docx";
import { validateExtractedResumePdf } from "@/lib/resume/pdf-validator";
import {
  ACTIVE_TEMPLATE_IDS,
  DEFAULT_TEMPLATE_ID,
  LEGACY_TEMPLATE_IDS,
  RESUME_TEMPLATE_IDS,
  type PaperSize,
  type ResumeTemplateId,
  type TailoredResumeContent,
} from "@/types/resume";
import { SYNTHETIC_RESUME_FIXTURES } from "./fixtures/resumes";

function renderTemplateHtml(
  templateId: ResumeTemplateId,
  content: TailoredResumeContent,
  interactiveLinks = true
): string {
  void templateId;
  return renderToStaticMarkup(
    createElement(PortfolioClassicTemplate, {
      content,
      spacingMode: "auto",
      interactiveLinks,
    })
  );
}

describe("Single Canonical Portfolio Template × 10 Synthetic Fixtures", () => {
  it("keeps the canonical classic template in TEMPLATE_REGISTRY and maps legacy template IDs safely", () => {
    expect(DEFAULT_TEMPLATE_ID).toBe("classic");
    expect(ACTIVE_TEMPLATE_IDS).toEqual(["classic"]);
    expect(TEMPLATE_REGISTRY).toHaveLength(1);
    const [spec] = TEMPLATE_REGISTRY;
    expect(spec.id).toBe("classic");
    expect(spec.supportedPaperSizes).toEqual(["a4", "letter"]);
    expect(spec.recommendedFor.length).toBeGreaterThan(10);
    expect(spec.limitations.length).toBeGreaterThan(10);
    expect(spec.atsCompatibilityNote.length).toBeGreaterThan(10);
    expect(spec.atsTier).toBe("two-column");
    for (const legacyId of LEGACY_TEMPLATE_IDS) {
      expect(resolveActiveTemplateId(legacyId)).toBe("classic");
    }
  });

  for (const templateId of RESUME_TEMPLATE_IDS) {
    it(`renders every fixture cleanly for ${templateId} with zero mobile breakpoints or dropped end dates`, () => {
      for (const [fixtureName, fixture] of Object.entries(
        SYNTHETIC_RESUME_FIXTURES
      )) {
        const html = renderTemplateHtml(templateId, fixture);
        expect(html, `${templateId} on ${fixtureName}`).toContain(
          fixture.contact.full_name.slice(0, 8)
        );
        // Never allow responsive layout collapse inside A4/Letter sheets
        expect(html, `${templateId} responsive prefix`).not.toMatch(
          /\b(sm|md|lg|xl|2xl):/
        );
        if (fixture.education[0]?.end_date) {
          expect(html).toContain(fixture.education[0].end_date);
        }
        if (fixture.experience[0]?.location) {
          expect(html).toContain(fixture.experience[0].location);
        }
      }

      // Verify project heading dedupe on longUrlsAndText
      const longHtml = renderTemplateHtml(
        templateId,
        SYNTHETIC_RESUME_FIXTURES.longUrlsAndText
      );
      expect(longHtml).not.toContain(
        "Enterprise Telemetry Bus – Enterprise Telemetry Bus"
      );
      expect(longHtml).toContain('data-paper="letter"');
    });
  }

  it("escapes injected script strings and blocks unsafe javascript: URLs in PortfolioClassicTemplate", () => {
    const hostile: TailoredResumeContent = {
      ...SYNTHETIC_RESUME_FIXTURES.minimal,
      contact: {
        ...SYNTHETIC_RESUME_FIXTURES.minimal.contact,
        full_name: "<script>alert(1)</script> Jane Doe",
        portfolio_url: "javascript:alert(document.cookie)",
        linkedin_url: "data:text/html,<script>alert(2)</script>",
      },
      summary: "<img src=x onerror=alert(3)> Summary body",
    };

    for (const templateId of RESUME_TEMPLATE_IDS) {
      const html = renderTemplateHtml(templateId, hostile);
      expect(html).not.toContain("<script>");
      expect(html).not.toContain("href=\"javascript:");
      expect(html).not.toContain("href=\"data:");
      expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    }
  });
});

describe("A4 & US Letter Paper Dimensions + Auto-Fit", () => {
  it("resolves A4 vs US Letter dimensions accurately", () => {
    expect(resolvePaperSize(undefined)).toBe("a4");
    expect(resolvePaperSize({ ...DEFAULT_RESUME_LAYOUT, paper_size: "letter" })).toBe(
      "letter"
    );
    expect(PAPER_DIMENSIONS.a4.widthPx).toBe(794);
    expect(PAPER_DIMENSIONS.a4.heightPx).toBe(1122);
    expect(PAPER_DIMENSIONS.letter.widthPx).toBe(LETTER_WIDTH_PX);
    expect(PAPER_DIMENSIONS.letter.heightPx).toBe(LETTER_HEIGHT_PX);
    expect(
      formatResumeDateRange({
        start_date: "2023",
        end_date: "2023",
        is_current: false,
        metadata: {},
      })
    ).toBe("2023");
    expect(
      formatResumeDateRange({
        start_date: "2023",
        end_date: "2027",
        is_current: false,
        metadata: {},
      })
    ).toBe("2023 – 2027");
  });

  it("optimizes US Letter layout within 1052px safe ceiling when paper_size is letter", () => {
    const vars = new Map<string, string>();
    const mockEl = {
      scrollWidth: LETTER_WIDTH_PX,
      get offsetHeight() {
        return 1056;
      },
      get scrollHeight() {
        const fs = Number.parseFloat(vars.get("--rb-font-scale") ?? "1");
        const gap = Number.parseFloat(vars.get("--rb-section-gap") ?? "16");
        return Math.round(920 * fs + (gap - 16) * 5);
      },
      style: {
        setProperty(name: string, val: string) {
          vars.set(name, val);
        },
        removeProperty(name: string) {
          vars.delete(name);
        },
      },
      querySelector(sel: string) {
        if (sel === ".resume-content-measure") return mockEl;
        return null;
      },
      querySelectorAll() {
        return Array.from({ length: 5 });
      },
      getBoundingClientRect() {
        return { height: mockEl.scrollHeight, width: LETTER_WIDTH_PX };
      },
    } as unknown as HTMLElement;

    const report = solveSmartAutoFit(mockEl, {
      spacingMode: "auto",
      templateId: "classic",
      layout: { ...DEFAULT_RESUME_LAYOUT, paper_size: "letter" },
    });

    expect(report.paperSize).toBe("letter");
    expect(report.pageCount).toBe(1);
    expect(report.naturalHeightPx).toBeLessThanOrEqual(
      PAPER_DIMENSIONS.letter.safeSingleMaxPx
    );
    expect(report.naturalHeightPx).toBeGreaterThanOrEqual(
      PAPER_DIMENSIONS.letter.targetMinPx
    );
  });
});

describe("Semantic DOCX Export (.docx)", () => {
  it("generates valid Word OOXML zip preserving headings, bullets, clickable links, dates, Unicode, and extra sections", async () => {
    const fixturesToExport: Array<{
      key: keyof typeof SYNTHETIC_RESUME_FIXTURES;
      template: ResumeTemplateId;
      paper?: PaperSize;
    }> = [
      { key: "fresher", template: "classic", paper: "a4" },
      { key: "softwareEngineer", template: "technical", paper: "letter" },
      { key: "executive", template: "classic", paper: "a4" },
      { key: "academicResearcher", template: "classic-ats", paper: "letter" },
      { key: "unicodeSpecial", template: "classic", paper: "a4" },
    ];

    for (const { key, template, paper } of fixturesToExport) {
      const base = SYNTHETIC_RESUME_FIXTURES[key];
      const content: TailoredResumeContent = paper
        ? { ...base, layout: { ...DEFAULT_RESUME_LAYOUT, ...(base.layout ?? {}), paper_size: paper } }
        : base;

      const bytes = await exportResumeDocxBytes(content, template);
      // Verify ZIP magic bytes (PK\x03\x04)
      expect(bytes[0]).toBe(0x50);
      expect(bytes[1]).toBe(0x4b);
      expect(bytes[2]).toBe(0x03);
      expect(bytes[3]).toBe(0x04);

      const buf = Buffer.from(bytes);
      const { value: rawText } = await mammoth.extractRawText({ buffer: buf });
      const { value: html } = await mammoth.convertToHtml({ buffer: buf });

      expect(rawText).toContain(content.contact.full_name);
      if (content.contact.email) {
        expect(rawText).toContain(content.contact.email);
        expect(html).toContain(`mailto:${content.contact.email}`);
      }
      if (content.experience[0]) {
        expect(rawText).toContain(content.experience[0].title);
        expect(rawText).toContain(content.experience[0].bullets[0]);
      }
      if (content.education[0]?.end_date) {
        expect(rawText).toContain(content.education[0].end_date);
      }
      // Semantic headings & list elements preserved in Word output
      expect(html).toMatch(/<h1|<h2|<p><strong>/);
      if (content.experience.length > 0) {
        expect(html).toContain("<ul><li>");
      }
      if (content.publications?.[0]) {
        expect(rawText).toContain(content.publications[0].title);
      }
      if (content.volunteer?.[0]) {
        expect(rawText).toContain(content.volunteer[0].title);
      }
    }
  });
});

describe("Post-Export PDF Validation Engine & Transparent ATS Separation", () => {
  it("reports high estimated parsing compatibility on complete single-column PDF extraction", () => {
    const content = SYNTHETIC_RESUME_FIXTURES.softwareEngineer;
    const pageText = [
      "Jordan Chen",
      "Seattle, WA | +1 206 555 0144 | jordan.chen@example.test | jordanchen.example.dev | github.com/jordanchen | linkedin.com/in/jordanchen",
      "Summary",
      content.summary,
      "Experience",
      "Senior Software Engineer | Northstar Systems | 2023 – Present",
      ...content.experience[0].bullets,
      "Software Engineer II | Clearline Commerce | 2020 – 2023",
      ...content.experience[1].bullets,
      "Projects",
      "pg-schema-guard – Open-Source Migration Linter | 2024 – 2025",
      ...content.projects[0].bullets,
      "Education",
      "B.S. Computer Engineering | University of Washington | 2020",
      "Skills",
      "TypeScript, Go, PostgreSQL, Redis, Docker, React, Next.js, Tailwind CSS, Playwright",
    ].join("\n");
    const inspection: PdfInspectionResult = {
      totalPages: 1,
      pages: [
        {
          pageNumber: 1,
          widthMm: 210,
          heightMm: 297,
          matchedPaper: "a4",
          visibleTextLength: 1200,
          invisibleTextLength: 0,
          imageCount: 0,
          imageCoverage: 0,
          text: pageText,
        },
      ],
      streamText: pageText,
      annotationUrls: [
        "mailto:jordan.chen@example.test",
        "https://jordanchen.example.dev",
        "https://linkedin.com/in/jordanchen",
        "https://github.com/jordanchen",
        "https://github.com/jordanchen/pg-schema-guard",
      ],
      totalVisibleChars: 1200,
      totalInvisibleChars: 0,
      maxImageCoverage: 0,
      hasParallelColumns: false,
      replacementCharCount: 0,
      duplicateLines: [],
    };

    const report = validateExtractedResumePdf(content, inspection, {
      templateId: "classic",
      expectedPaperSize: "a4",
    });

    expect(report.isSelectableText).toBe(true);
    expect(report.label).toBe("Estimated parsing compatibility");
    expect(report.readingOrder.passed).toBe(true);
    expect(report.readingOrder.invertedPairs).toBe(0);
    expect(report.estimatedParsingCompatibility).toBeGreaterThanOrEqual(95);
    expect(report.issues).toEqual([]);
  });

  it("detects image-only scans, corrupted glyphs, hidden text, missing links, and out-of-order sections", () => {
    const content = SYNTHETIC_RESUME_FIXTURES.fresher;

    const imageOnly: PdfInspectionResult = {
      totalPages: 1,
      pages: [
        {
          pageNumber: 1,
          widthMm: 210,
          heightMm: 297,
          matchedPaper: "a4",
          visibleTextLength: 0,
          invisibleTextLength: 0,
          imageCount: 1,
          imageCoverage: 0.99,
          text: "",
        },
      ],
      streamText: "",
      annotationUrls: [],
      totalVisibleChars: 0,
      totalInvisibleChars: 0,
      maxImageCoverage: 0.99,
      hasParallelColumns: false,
      replacementCharCount: 0,
      duplicateLines: [],
    };
    const scanReport = validateExtractedResumePdf(content, imageOnly, {
      templateId: "classic",
    });
    expect(scanReport.isSelectableText).toBe(false);
    expect(scanReport.estimatedParsingCompatibility).toBe(0);
    expect(scanReport.issues.some((i) => i.severity === "error")).toBe(true);

    const invertedCorrupt: PdfInspectionResult = {
      totalPages: 1,
      pages: [
        {
          pageNumber: 1,
          widthMm: 215.9,
          heightMm: 279.4,
          matchedPaper: "letter",
          visibleTextLength: 600,
          invisibleTextLength: 40,
          imageCount: 0,
          imageCoverage: 0,
          text: "Education B.Tech 2026\n\uFFFD\nSummary",
        },
      ],
      streamText: "Priya Nair\nEducation B.Tech in Computer Science\nSummary\nExperience",
      annotationUrls: [],
      totalVisibleChars: 600,
      totalInvisibleChars: 40,
      maxImageCoverage: 0,
      hasParallelColumns: true,
      replacementCharCount: 2,
      duplicateLines: ["Repeated header banner across every exported page chunk"],
    };
    const anomalyReport = validateExtractedResumePdf(content, invertedCorrupt, {
      templateId: "classic",
      expectedPaperSize: "a4",
    });
    expect(anomalyReport.readingOrder.invertedPairs).toBeGreaterThan(0);
    expect(anomalyReport.issues.some((i) => i.section === "Reading Order")).toBe(true);
    expect(anomalyReport.issues.some((i) => i.section === "Typography & Encoding")).toBe(true);
    expect(anomalyReport.issues.some((i) => i.section === "Page Geometry")).toBe(true);
    expect(anomalyReport.issues.some((i) => i.section === "Links & Hyperlinks")).toBe(true);
  });

  it("keeps Document Compatibility strictly isolated from missing JD keywords", () => {
    const content = SYNTHETIC_RESUME_FIXTURES.softwareEngineer;
    const withoutJd = analyzeResume(content, "classic", "");
    const unrelatedJd = analyzeResume(
      content,
      "classic",
      "Seeking a Cardiac Surgeon skilled in echocardiography, open-heart bypass procedures, medical board licensing, and clinical surgical rounds."
    );

    expect(
      withoutJd.documentCompatibility.estimatedCompatibility
    ).toBe(unrelatedJd.documentCompatibility.estimatedCompatibility);
    expect(unrelatedJd.jobRelevance.hasJob).toBe(true);
    expect(unrelatedJd.jobRelevance.estimatedRelevance).toBeLessThan(35);
    expect(unrelatedJd.documentCompatibility.estimatedCompatibility).toBeGreaterThanOrEqual(85);
  });

  it("DOC-01: validates multi-page two-column section reading order per column and allows authored bullet repetition", () => {
    const repeatedBullet = "Built high-throughput PostgreSQL APIs across distributed services.";
    const content = {
      ...SYNTHETIC_RESUME_FIXTURES.softwareEngineer,
      experience: [
        {
          ...SYNTHETIC_RESUME_FIXTURES.softwareEngineer.experience[0],
          bullets: [repeatedBullet],
        },
        {
          ...SYNTHETIC_RESUME_FIXTURES.softwareEngineer.experience[0],
          id: "00000000-0000-4000-8000-000000000099",
          title: "Backend Engineer",
          subtitle: "CloudScale Labs",
          bullets: [repeatedBullet],
        },
      ],
    };

    const multiPageTwoCol: PdfInspectionResult = {
      totalPages: 2,
      pages: [
        {
          pageNumber: 1,
          widthMm: 210,
          heightMm: 297,
          matchedPaper: "a4",
          visibleTextLength: 900,
          invisibleTextLength: 0,
          imageCount: 0,
          imageCoverage: 0,
          text: "Priya Nair\nSummary\nExperience\nSkills",
        },
        {
          pageNumber: 2,
          widthMm: 210,
          heightMm: 297,
          matchedPaper: "a4",
          visibleTextLength: 600,
          invisibleTextLength: 0,
          imageCount: 0,
          imageCoverage: 0,
          text: "Projects\nEducation",
        },
      ],
      // Page 1 right column ("Skills") appears before Page 2 left column ("Projects", "Education")
      streamText:
        "Priya Nair\nSummary\nExperience\nSkills\nProjects\nEducation\nBuilt high-throughput PostgreSQL APIs across distributed services.",
      annotationUrls: [],
      totalVisibleChars: 1500,
      totalInvisibleChars: 0,
      maxImageCoverage: 0,
      hasParallelColumns: true,
      replacementCharCount: 0,
      duplicateLines: [repeatedBullet],
    };

    const report = validateExtractedResumePdf(content, multiPageTwoCol, {
      templateId: "classic",
      expectedPaperSize: "a4",
    });
    expect(report.readingOrder.passed).toBe(true);
    expect(report.readingOrder.invertedPairs).toBe(0);
    expect(report.issues.some((i) => i.section === "Content")).toBe(false);
  });
});
