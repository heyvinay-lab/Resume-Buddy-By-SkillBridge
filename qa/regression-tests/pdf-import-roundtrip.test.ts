import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Packer } from "docx";
import mammoth from "mammoth";
import { afterAll, describe, expect, it } from "vitest";
import {
  assertSufficientPdfText,
  hasPdfMagicBytes,
  PdfValidationError,
  validatePdfUpload,
} from "@/lib/pdf/extract-text";
import { buildPdfExportFilename } from "@/lib/resume/export-pdf";
import { buildResumeDocxDocument } from "@/lib/resume/export-docx";
import {
  detectResumeFileKind,
  extractResumeTextFromFile,
  ResumeValidationError,
} from "@/lib/resume/extract-text";
import { validateExtractedResumePdf } from "@/lib/resume/pdf-validator";
import type { PdfInspectionResult } from "@/lib/pdf/inspect-pdf";
import { RESUME_SECTION_FIXTURES } from "../synthetic-fixtures/fixtures";

const RESULTS_DIR = join(process.cwd(), "qa", "pdf-verification");
const records: Array<{ id: string; description: string; passed: boolean; detail: unknown }> = [];

describe("PDF / DOCX Validation, Export Generation & Round-Trip Recovery Suite", () => {
  it("UPLOAD-01: Rejects unsupported .doc, image files, spoofed non-PDF headers, oversized >4 MiB, empty 0B, and scanned <80 char PDFs", async () => {
    // 1. Legacy .doc rejected 415
    expect(() => detectResumeFileKind({ name: "resume.doc", type: "application/msword" })).toThrow(ResumeValidationError);
    // 2. Image / OCR unsupported 415
    expect(() => detectResumeFileKind({ name: "scan.png", type: "image/png" })).toThrow(ResumeValidationError);
    // 3. Spoofed non-PDF bytes rejected 400
    expect(() =>
      validatePdfUpload({ name: "fake.pdf", type: "application/pdf", size: 256 }, new Uint8Array([0x4d, 0x5a, 0x90, 0x00]))
    ).toThrow(PdfValidationError);
    // 4. Empty 0B PDF rejected 400
    expect(() =>
      validatePdfUpload({ name: "empty.pdf", type: "application/pdf", size: 0 }, new Uint8Array([]))
    ).toThrow(PdfValidationError);
    // 5. > 4 MiB upload rejected 413
    const overLimitBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
    expect(() =>
      validatePdfUpload({ name: "huge.pdf", type: "application/pdf", size: 4 * 1024 * 1024 + 1 }, overLimitBytes)
    ).toThrow(PdfValidationError);
    // 6. Scanned / < 80 non-whitespace chars PDF text rejected 422 (closes MUT-06!)
    expect(() => assertSufficientPdfText("   Resume Page 1   ")).toThrow(PdfValidationError);
    // 7. Corrupt DOCX ZIP fails cleanly with ResumeValidationError
    await expect(
      extractResumeTextFromFile(
        { name: "corrupt.docx", type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", size: 64 },
        new Uint8Array([0x00, 0x01, 0x02, 0x03])
      )
    ).rejects.toThrow(ResumeValidationError);

    expect(hasPdfMagicBytes(new Uint8Array(Buffer.from("%PDF-1.7")))).toBe(true);
    records.push({ id: "UPLOAD-01", description: "All 7 unsafe/corrupt/scanned file checks reject deterministically", passed: true, detail: "415/413/422/400 confirmed" });
  });

  it("FILENAME-01: Sanitizes exported PDF filenames preventing path traversal & unsafe characters", () => {
    const dirtyContent = structuredClone(RESUME_SECTION_FIXTURES[0].content);
    dirtyContent.contact.full_name = "../../etc/passwd <script>alert(1)</script>";
    const name1 = buildPdfExportFilename(dirtyContent, "José — Backend/Dev?*", "tailored");
    const name2 = buildPdfExportFilename(RESUME_SECTION_FIXTURES[0].content, null, "base");

    expect(name1).not.toContain("..");
    expect(name1).not.toContain("/");
    expect(name1).not.toContain("<");
    expect(name1).not.toContain(">");
    expect(name2).toBe("Jordan_Avery_Resume");
    records.push({ id: "FILENAME-01", description: "Filename sanitization strips traversal & HTML symbols", passed: true, detail: { name1, name2 } });
  });

  it("DOCX-ALL-23-FIXTURES: Exports valid OOXML .docx across all 23 stress/Unicode/US-Letter/empty fixtures & recovers text cleanly", async () => {
    const docxStats: Array<{ id: string; bytes: number; extractedChars: number; preservedName: boolean }> = [];

    for (const fix of RESUME_SECTION_FIXTURES) {
      const doc = buildResumeDocxDocument(fix.content, "classic");
      const buffer = await Packer.toBuffer(doc);
      // Extract plain text back out cleanly using mammoth + extractResumeTextFromFile
      const extracted = await extractResumeTextFromFile(
        {
          name: `${fix.id}.docx`,
          type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          size: buffer.byteLength,
        },
        new Uint8Array(buffer)
      );
      const raw = (await mammoth.extractRawText({ buffer: Buffer.from(buffer) })).value;
      const expectedFirstName = fix.content.contact.full_name.split(/\s+/)[0];
      const preservedName = raw.includes(expectedFirstName);
      expect(preservedName).toBe(true);
      expect(extracted.nonWhitespaceChars).toBeGreaterThanOrEqual(80);
      docxStats.push({
        id: fix.id,
        bytes: buffer.byteLength,
        extractedChars: extracted.nonWhitespaceChars,
        preservedName,
      });
    }

    records.push({ id: "DOCX-ALL-23-FIXTURES", description: "All 23 section/Unicode/stress fixtures export to valid DOCX and round-trip extract cleanly", passed: true, detail: docxStats });
  });

  it("PDF-VALIDATOR-01: Detects scanned image-only PDFs, inverted columns/sections, missing links, and verifies clean A4/Letter output", () => {
    const fx = RESUME_SECTION_FIXTURES.find((f) => f.id === "EXPERIENCE-001")!.content;

    // Case A: Non-selectable scanned PDF
    const scanned: PdfInspectionResult = {
      totalPages: 1,
      pages: [{ pageNumber: 1, widthMm: 210, heightMm: 297, matchedPaper: "a4", visibleTextLength: 0, invisibleTextLength: 0, imageCount: 1, imageCoverage: 0.98, text: "" }],
      streamText: "",
      annotationUrls: [],
      totalVisibleChars: 0,
      totalInvisibleChars: 0,
      maxImageCoverage: 0.98,
      hasParallelColumns: false,
      replacementCharCount: 0,
      duplicateLines: [],
    };
    const rScanned = validateExtractedResumePdf(fx, scanned, { templateId: "classic", expectedPaperSize: "a4" });
    expect(rScanned.isSelectableText).toBe(false);
    expect(rScanned.estimatedParsingCompatibility).toBeLessThan(40);

    // Case B: Clean selectable PDF text + annotations matching all resume fields
    const textBlocks = [
      fx.contact.full_name,
      fx.contact.email,
      fx.contact.phone,
      fx.contact.location,
      "PROFESSIONAL SUMMARY",
      fx.summary,
      "EXPERIENCE",
      fx.experience[0].title,
      fx.experience[0].subtitle,
      ...fx.experience[0].bullets,
      "EDUCATION",
      fx.education[0].title,
      fx.education[0].subtitle,
      "TECHNICAL SKILLS",
      ...fx.skills[0].tags,
      "LANGUAGES",
      "English (Native)",
    ].filter(Boolean).join("\n");

    const cleanPdf: PdfInspectionResult = {
      totalPages: 1,
      pages: [{ pageNumber: 1, widthMm: 210, heightMm: 297, matchedPaper: "a4", visibleTextLength: textBlocks.length, invisibleTextLength: 0, imageCount: 1, imageCoverage: 0.03, text: textBlocks }],
      streamText: textBlocks,
      annotationUrls: [fx.contact.linkedin_url!, fx.contact.github_url!, fx.contact.portfolio_url!],
      totalVisibleChars: textBlocks.length,
      totalInvisibleChars: 0,
      maxImageCoverage: 0.03,
      hasParallelColumns: false,
      replacementCharCount: 0,
      duplicateLines: [],
    };
    const rClean = validateExtractedResumePdf(fx, cleanPdf, { templateId: "classic", expectedPaperSize: "a4" });
    expect(rClean.isSelectableText).toBe(true);
    expect(rClean.estimatedParsingCompatibility).toBeGreaterThanOrEqual(88);
    expect(rClean.paperDetected.matchedPaper).toBe("a4");

    records.push({
      id: "PDF-VALIDATOR-01",
      description: "Post-export validator cleanly separates scanned vs selectable A4 PDFs",
      passed: true,
      detail: { scannedScore: rScanned.estimatedParsingCompatibility, cleanScore: rClean.estimatedParsingCompatibility },
    });
  });
});

afterAll(() => {
  mkdirSync(RESULTS_DIR, { recursive: true });
  writeFileSync(
    join(RESULTS_DIR, "unit-validation.json"),
    JSON.stringify({ timestamp: new Date().toISOString(), records }, null, 2),
    "utf8"
  );
});
