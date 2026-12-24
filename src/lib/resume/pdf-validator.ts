import {
  collectSafeResumeLinks,
  formatProjectHeading,
  formatResumeDateRange,
} from "@/components/templates/formatters";
import {
  DEFAULT_RESUME_TEMPLATE_ID,
  findTemplateSpec,
} from "@/components/templates/registry";
import type { PdfInspectionResult } from "@/lib/pdf/inspect-pdf";
import { resolvePaperSize } from "@/lib/resume/auto-fit";
import {
  ENTRY_SECTIONS,
  resumeSectionIds,
  resumeSectionName,
  type EntrySection,
} from "@/lib/resume/document";
import { safeResumeUrl } from "@/lib/resume/links";
import type {
  PaperSize,
  ResumeTemplateId,
  TailoredResumeContent,
} from "@/types/resume";

export type ValidationSeverity = "error" | "warning" | "info";

export interface ValidationIssue {
  severity: ValidationSeverity;
  section: string;
  expected: string;
  extracted: string;
  explanation: string;
  recommendedFix: string;
}

export interface ValidationFieldCheck {
  category: string;
  label: string;
  expected: string;
  matched: boolean;
  foundInAnnotations?: boolean;
  status: "pass" | "warning" | "fail";
}

export interface PostExportValidationReport {
  estimatedParsingCompatibility: number;
  label: "Estimated parsing compatibility";
  isSelectableText: boolean;
  breakdown: {
    fieldRecovery: number;
    readingOrder: number;
    hyperlinkIntegrity: number;
    formattingIntegrity: number;
  };
  paperDetected: {
    totalPages: number;
    widthMm: number;
    heightMm: number;
    matchedPaper: PaperSize | "other";
  };
  readingOrder: {
    expectedSections: string[];
    extractedOrder: string[];
    invertedPairs: number;
    hasParallelColumns: boolean;
    passed: boolean;
  };
  fieldChecks: ValidationFieldCheck[];
  issues: ValidationIssue[];
  limitations: string[];
}

export function normalizeExtractedForMatch(raw: string): string {
  return raw
    .normalize("NFKC")
    .replace(/\u00AD/g, "")
    .replace(/ﬁ/g, "fi")
    .replace(/ﬂ/g, "fl")
    .replace(/[–—−]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function normalizeAlnum(raw: string): string {
  return normalizeExtractedForMatch(raw)
    .replace(/[^a-z0-9\u00c0-\u024f\u0400-\u04ff\u4e00-\u9fff\u0900-\u097f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function textContainsNormalized(
  normalizedStream: string,
  alnumStream: string,
  needle: string
): boolean {
  const clean = normalizeExtractedForMatch(needle);
  if (!clean) return true;
  if (normalizedStream.includes(clean)) return true;

  const cleanAlnum = normalizeAlnum(needle);
  if (cleanAlnum.length >= 2 && alnumStream.includes(cleanAlnum)) return true;

  // Tolerate PDF line wraps inside long phrases by matching token subsequence
  const words = cleanAlnum.split(" ").filter((w) => w.length >= 3);
  if (words.length >= 3) {
    let cursor = 0;
    let hits = 0;
    for (const w of words) {
      const idx = alnumStream.indexOf(w, cursor);
      if (idx !== -1) {
        hits += 1;
        cursor = idx + w.length;
      }
    }
    return hits / words.length >= 0.85;
  }

  return false;
}

function normalizeUrlCompare(url: string): string {
  return url
    .trim()
    .toLowerCase()
    .replace(/\/$/, "");
}

function headingVariants(id: string, label: string): string[] {
  const clean = normalizeExtractedForMatch(label);
  const variants = [clean];
  if (id === "summary" || clean.includes("summary")) {
    variants.push("summary", "professional summary", "profile", "executive summary");
  } else if (id === "skills" || clean.includes("skills")) {
    variants.push("skills", "technical skills", "technical and soft skills", "core competencies");
  } else if (id === "experience" || clean.includes("experience")) {
    variants.push("experience", "professional experience", "work experience");
  } else if (id === "projects" || clean.includes("projects")) {
    variants.push("projects", "selected projects", "key projects");
  } else if (id === "education" || clean.includes("education")) {
    variants.push("education", "academic background");
  } else if (id === "certifications" || clean.includes("certif")) {
    variants.push("certifications", "licenses & certifications", "credentials");
  } else if (id === "achievements" || clean.includes("achieve")) {
    variants.push("achievements", "honors & awards", "awards");
  } else if (id === "volunteer" || clean.includes("volunteer")) {
    variants.push("volunteer", "volunteering");
  } else if (id === "publications" || clean.includes("publicat")) {
    variants.push("publications", "research publications");
  }
  return [...new Set(variants)];
}

/**
 * Validates extracted PDF output against the structured candidate resume schema
 * and produces a transparent, evidence-based compatibility report.
 */
export function validateExtractedResumePdf(
  content: TailoredResumeContent,
  inspection: PdfInspectionResult,
  options?: {
    templateId?: ResumeTemplateId;
    expectedPaperSize?: PaperSize;
  }
): PostExportValidationReport {
  const templateId = options?.templateId ?? DEFAULT_RESUME_TEMPLATE_ID;
  const expectedPaperSize =
    options?.expectedPaperSize ?? resolvePaperSize(content.layout);
  const templateSpec = findTemplateSpec(templateId);

  const normalizedStream = normalizeExtractedForMatch(inspection.streamText);
  const alnumStream = normalizeAlnum(inspection.streamText);
  const normalizedAnnots = new Set(
    inspection.annotationUrls.map(normalizeUrlCompare)
  );

  const fieldChecks: ValidationFieldCheck[] = [];
  const issues: ValidationIssue[] = [];

  const isSelectableText =
    inspection.totalVisibleChars >= 80 &&
    !(inspection.maxImageCoverage > 0.85 && inspection.totalVisibleChars < 120);

  if (!isSelectableText) {
    issues.push({
      severity: "error",
      section: "Document",
      expected: "Selectable text stream (>= 80 visible characters)",
      extracted: `${inspection.totalVisibleChars} visible characters (image coverage ${Math.round(inspection.maxImageCoverage * 100)}%)`,
      explanation:
        "This PDF appears to be an image-only scan or nearly empty export without extractable text.",
      recommendedFix:
        "Re-export directly from Resume Buddy using Save as PDF (Print to PDF) rather than saving a screenshot or scanned image.",
    });
  }

  if (inspection.totalInvisibleChars > 0) {
    issues.push({
      severity: "warning",
      section: "Formatting",
      expected: "0 invisible/hidden text characters",
      extracted: `${inspection.totalInvisibleChars} hidden/invisible characters`,
      explanation:
        "PDF contains non-painting text layers which some ATS filters flag as hidden keyword stuffing.",
      recommendedFix:
        "Avoid hidden OCR text overlays; use Resume Buddy's native Print-to-PDF export.",
    });
  }

  if (inspection.replacementCharCount > 0) {
    issues.push({
      severity: "error",
      section: "Typography & Encoding",
      expected: "Clean Unicode character mapping",
      extracted: `${inspection.replacementCharCount} corrupted replacement glyph(s) ()`,
      explanation:
        "At least one font glyph failed to map to Unicode during PDF generation.",
      recommendedFix:
        "Switch Typeface to Template default or Serif and re-export via Chromium Print-to-PDF.",
    });
  }

  // Collect authored multi-entry duplicate lines so source repetition is not misreported as print header duplication.
  const sourceLineCounts = new Map<string, number>();
  for (const sectionKey of Object.keys(ENTRY_SECTIONS) as EntrySection[]) {
    if (content.layout?.hidden_sections?.includes(sectionKey)) continue;
    for (const item of content[sectionKey] ?? []) {
      if (item.metadata.visible === false) continue;
      for (const bullet of item.bullets) {
        const prefix = normalizeExtractedForMatch(bullet).slice(0, 48);
        if (prefix.length >= 24) {
          sourceLineCounts.set(prefix, (sourceLineCounts.get(prefix) ?? 0) + 1);
        }
      }
    }
  }
  const unexpectedDuplicates = inspection.duplicateLines.filter((line) => {
    const norm = normalizeExtractedForMatch(line).slice(0, 48);
    if (!norm) return true;
    const expectedCount = sourceLineCounts.get(norm) ?? 0;
    return expectedCount <= 1;
  });

  if (unexpectedDuplicates.length > 0) {
    issues.push({
      severity: "warning",
      section: "Content",
      expected: "No unintentionally repeated text lines",
      extracted: unexpectedDuplicates[0] ?? "",
      explanation:
        "Long text lines appear multiple times in the extracted stream, which can occur from duplicated print headers/footers.",
      recommendedFix:
        "Disable browser print headers/footers when saving PDF and verify entries are not duplicated.",
    });
  }

  const firstPage = inspection.pages[0] ?? {
    widthMm: 0,
    heightMm: 0,
    matchedPaper: "other" as const,
  };
  if (
    expectedPaperSize &&
    firstPage.matchedPaper !== "other" &&
    firstPage.matchedPaper !== expectedPaperSize
  ) {
    issues.push({
      severity: "info",
      section: "Page Geometry",
      expected: expectedPaperSize === "letter" ? "US Letter (215.9 × 279.4 mm)" : "A4 (210 × 297 mm)",
      extracted: `${firstPage.widthMm} × ${firstPage.heightMm} mm (${firstPage.matchedPaper.toUpperCase()})`,
      explanation:
        "Browser print dialog overrode the selected paper size during export.",
      recommendedFix: `Select ${expectedPaperSize === "letter" ? "Letter" : "A4"} in your Print / Save as PDF dialog to match the live preview.`,
    });
  }

  // Required candidate contact checks
  const { contact } = content;
  if (contact.full_name.trim()) {
    const matched = textContainsNormalized(
      normalizedStream,
      alnumStream,
      contact.full_name
    );
    fieldChecks.push({
      category: "Contact",
      label: "Candidate name",
      expected: contact.full_name.trim(),
      matched,
      status: matched ? "pass" : "fail",
    });
    if (!matched) {
      issues.push({
        severity: "error",
        section: "Header / Contact",
        expected: contact.full_name.trim(),
        extracted: "Not found in extracted PDF text",
        explanation: "Candidate name was not detected by independent PDF text extraction.",
        recommendedFix: "Verify candidate full name is non-empty and not rendered inside an image.",
      });
    }
  }

  if (contact.email?.trim()) {
    const cleanEmail = contact.email.trim();
    const matchedText = normalizedStream.includes(cleanEmail.toLowerCase());
    const matchedAnnot = normalizedAnnots.has(`mailto:${cleanEmail.toLowerCase()}`);
    const matched = matchedText || matchedAnnot;
    fieldChecks.push({
      category: "Contact",
      label: "Email address",
      expected: cleanEmail,
      matched,
      foundInAnnotations: matchedAnnot,
      status: matched ? "pass" : "fail",
    });
    if (!matched) {
      issues.push({
        severity: "error",
        section: "Header / Contact",
        expected: cleanEmail,
        extracted: "Missing from PDF text",
        explanation: "ATS parsers rely on extractable email text to associate candidate profiles.",
        recommendedFix: "Verify email is enabled in share/resume settings and re-export PDF.",
      });
    }
  }

  if (contact.phone?.trim()) {
    const digitsExpected = contact.phone.replace(/\D/g, "");
    const digitsExtracted = inspection.streamText.replace(/\D/g, "");
    const matched =
      textContainsNormalized(normalizedStream, alnumStream, contact.phone) ||
      (digitsExpected.length >= 7 && digitsExtracted.includes(digitsExpected));
    fieldChecks.push({
      category: "Contact",
      label: "Phone number",
      expected: contact.phone.trim(),
      matched,
      status: matched ? "pass" : "fail",
    });
    if (!matched) {
      issues.push({
        severity: "warning",
        section: "Header / Contact",
        expected: contact.phone.trim(),
        extracted: "Missing phone digits",
        explanation: "Phone digits did not match cleanly in extracted PDF text.",
        recommendedFix: "Check that phone field is visible and uses plain ASCII digits.",
      });
    }
  }

  // Links & clickable URI annotations
  const expectedUrls = [
    ...collectSafeResumeLinks(contact).map((l) => ({
      label: l.label || l.display,
      url: l.url,
      display: l.display,
    })),
    ...(content.projects ?? [])
      .filter((p) => p.metadata.visible !== false)
      .flatMap((p) => {
        const safe = safeResumeUrl(p.metadata.live_url);
        return safe
          ? [{ label: `Project link (${p.title})`, url: safe, display: safe }]
          : [];
      }),
  ];

  let annotHits = 0;
  for (const link of expectedUrls) {
    const normUrl = normalizeUrlCompare(link.url);
    const inAnnot = normalizedAnnots.has(normUrl);
    if (inAnnot) annotHits += 1;
    const inText =
      textContainsNormalized(normalizedStream, alnumStream, link.display) ||
      normalizedStream.includes(
        normalizeExtractedForMatch(link.display.replace(/^https?:\/\/(www\.)?/i, ""))
      );
    const matched = inAnnot || inText;
    fieldChecks.push({
      category: "Hyperlinks",
      label: link.label,
      expected: link.url,
      matched,
      foundInAnnotations: inAnnot,
      status: inAnnot ? "pass" : inText ? "warning" : "fail",
    });
    if (!inAnnot) {
      issues.push({
        severity: inText ? "info" : "warning",
        section: "Links & Hyperlinks",
        expected: link.url,
        extracted: inText
          ? "Visible text present, clickable URI annotation missing"
          : "Missing URL from PDF text & annotations",
        explanation: inText
          ? "Link appears as text but lacks a clickable PDF URI annotation."
          : "Expected URL could not be extracted from the PDF.",
        recommendedFix:
          "Use Print-to-PDF directly from Chrome/Edge instead of flattening or printing via screenshot.",
      });
    }
  }

  // Section headings & reading order
  const hidden = new Set(content.layout?.hidden_sections ?? []);
  const orderedIds = resumeSectionIds(content, templateId).filter(
    (id) => !hidden.has(id)
  );
  const rightSet = new Set(["skills", "certifications", "achievements", "languages"]);
  const isTwoCol = templateSpec?.columns === 2;
  const expectedFlowIds = isTwoCol
    ? [
        ...orderedIds.filter((id) => !rightSet.has(id)),
        ...orderedIds.filter((id) => rightSet.has(id)),
      ]
    : orderedIds;

  const expectedSectionLabels: string[] = [];
  const extractedOrderPositions: Array<{ id: string; label: string; pos: number }> = [];

  // Precompute normalized line entries with character offsets so standalone
  // section heading lines (`LANGUAGES`, `EXPERIENCE`, `PROJECTS`) are preferred
  // over false substring matches in prose or skill category titles (`Languages & Frameworks`).
  const rawLines = inspection.streamText.split(/\r?\n/);
  const indexedLines: Array<{ norm: string; offset: number }> = [];
  let runningOffset = 0;
  for (const rawLine of rawLines) {
    const norm = normalizeExtractedForMatch(rawLine);
    const offset = norm ? normalizedStream.indexOf(norm, runningOffset) : -1;
    if (norm && offset !== -1) {
      indexedLines.push({ norm, offset });
      runningOffset = offset + norm.length;
    }
  }

  for (const id of expectedFlowIds) {
    let hasContent = false;
    if (id === "summary") hasContent = Boolean(content.summary.trim());
    else if (id === "languages")
      hasContent = content.languages.some((l) => Boolean(l.name.trim()));
    else if (Object.hasOwn(ENTRY_SECTIONS, id)) {
      hasContent = (content[id as EntrySection] ?? []).some(
        (item) =>
          item.metadata.visible !== false &&
          Boolean(
            item.title ||
              item.subtitle ||
              item.bullets.some(Boolean) ||
              item.tags.some(Boolean)
          )
      );
    } else {
      hasContent = Boolean(
        content.custom_sections?.find((s) => s.id === id)?.entries.length
      );
    }
    if (!hasContent) continue;

    const label = resumeSectionName(content, id);
    expectedSectionLabels.push(label);
    const variants = headingVariants(id, label);
    let foundIdx = -1;

    // 1. Prefer exact standalone heading lines (`l.norm === v`)
    for (const v of variants) {
      const exactLine = indexedLines.find((l) => l.norm === v);
      if (exactLine && (foundIdx === -1 || exactLine.offset < foundIdx)) {
        foundIdx = exactLine.offset;
      }
    }

    // 2. Fall back to full-stream match if PDF merged headings inline
    if (foundIdx === -1) {
      for (const v of variants) {
        const idx = normalizedStream.indexOf(v);
        if (idx !== -1 && (foundIdx === -1 || idx < foundIdx)) {
          foundIdx = idx;
        }
      }
    }

    const matched = foundIdx !== -1;
    fieldChecks.push({
      category: "Section Headings",
      label,
      expected: label,
      matched,
      status: matched ? "pass" : "fail",
    });
    if (matched) {
      extractedOrderPositions.push({ id, label, pos: foundIdx });
    } else {
      issues.push({
        severity: "warning",
        section: "Sections",
        expected: label,
        extracted: "Heading not matched in extracted text",
        explanation: "Standard ATS parsers group experience and education using section headers.",
        recommendedFix: "Ensure the section is visible and avoid decorative image headings.",
      });
    }
  }

  let invertedPairs = 0;
  // On multi-page two-column exports, Page 1 right-column sections appear before Page 2 left-column sections
  // in linear stream order; verify ordering strictly within each column unless it's a single-page sheet.
  const comparePerColumnOnly = isTwoCol && inspection.totalPages > 1;
  for (let i = 0; i < extractedOrderPositions.length; i += 1) {
    for (let j = i + 1; j < extractedOrderPositions.length; j += 1) {
      const aRight = rightSet.has(extractedOrderPositions[i].id);
      const bRight = rightSet.has(extractedOrderPositions[j].id);
      if (comparePerColumnOnly && aRight !== bRight) continue;
      if (extractedOrderPositions[i].pos > extractedOrderPositions[j].pos) {
        invertedPairs += 1;
      }
    }
  }

  const extractedOrder = [...extractedOrderPositions]
    .sort((a, b) => a.pos - b.pos)
    .map((entry) => entry.label);

  if (invertedPairs > 0) {
    issues.push({
      severity: "warning",
      section: "Reading Order",
      expected: expectedSectionLabels.join(" -> "),
      extracted: extractedOrder.join(" -> "),
      explanation: `PDF text stream extracted sections out of configured order (${invertedPairs} inversion(s)).`,
      recommendedFix:
        isTwoCol || inspection.hasParallelColumns
          ? "Right-column sections appear after left-column content in raw two-column streams; verify the extracted section order above."
          : "Re-check section order settings and re-export PDF.",
    });
  } else if (inspection.hasParallelColumns) {
    issues.push({
      severity: "info",
      section: "Reading Order",
      expected: "Single-column top-to-bottom flow",
      extracted: "Two parallel side-by-side content columns detected",
      explanation:
        "Modern column-aware parsers read Left -> Right columns cleanly, though older Y-sorted ATS parsers can interleave two-column lines.",
      recommendedFix:
        "Inspect the extracted text preview above if submitting to legacy portals to confirm every heading and bullet appears intact.",
    });
  }

  // Entry-level & special-character checks across sections
  for (const sectionKey of Object.keys(ENTRY_SECTIONS) as EntrySection[]) {
    if (hidden.has(sectionKey)) continue;
    const items = (content[sectionKey] ?? []).filter(
      (item) =>
        item.metadata.visible !== false &&
        Boolean(item.title || item.subtitle || item.bullets.some(Boolean) || item.tags.some(Boolean))
    );
    for (const item of items) {
      if (sectionKey === "skills") {
        for (const tag of item.tags.filter(Boolean).slice(0, 6)) {
          const matched = textContainsNormalized(normalizedStream, alnumStream, tag);
          fieldChecks.push({
            category: "Skills",
            label: tag,
            expected: tag,
            matched,
            status: matched ? "pass" : "fail",
          });
        }
        continue;
      }

      const expectedTitle =
        sectionKey === "projects"
          ? formatProjectHeading(item.title, item.subtitle)
          : item.title.trim();

      if (expectedTitle) {
        const matched = textContainsNormalized(
          normalizedStream,
          alnumStream,
          expectedTitle
        );
        fieldChecks.push({
          category: resumeSectionName(content, sectionKey),
          label: `${expectedTitle} (Title)`,
          expected: expectedTitle,
          matched,
          status: matched ? "pass" : "fail",
        });
        if (!matched) {
          issues.push({
            severity: "error",
            section: resumeSectionName(content, sectionKey),
            expected: expectedTitle,
            extracted: "Title not found in extracted PDF",
            explanation: "Entry heading was omitted or clipped during export.",
            recommendedFix: "Check page overflow indicator and ensure the entry fits inside printable bounds.",
          });
        }
      }

      if (sectionKey !== "projects" && item.subtitle?.trim()) {
        const matched = textContainsNormalized(
          normalizedStream,
          alnumStream,
          item.subtitle
        );
        fieldChecks.push({
          category: resumeSectionName(content, sectionKey),
          label: `${item.title || "Entry"} (Org / Subtitle)`,
          expected: item.subtitle.trim(),
          matched,
          status: matched ? "pass" : "fail",
        });
      }

      const dateStr = formatResumeDateRange(item);
      if (dateStr) {
        const matched = textContainsNormalized(normalizedStream, alnumStream, dateStr);
        fieldChecks.push({
          category: resumeSectionName(content, sectionKey),
          label: `${item.title || "Entry"} (Date)`,
          expected: dateStr,
          matched,
          status: matched ? "pass" : "fail",
        });
        if (!matched) {
          issues.push({
            severity: "warning",
            section: resumeSectionName(content, sectionKey),
            expected: dateStr,
            extracted: "Date string missing in extracted stream",
            explanation: "Missing employment/education dates can cause automated tenure calculations to misread roles.",
            recommendedFix: "Ensure dates use standard formats (e.g. 2022 – Present) without overlapping text.",
          });
        }
      }

      for (const bullet of item.bullets.filter(Boolean).slice(0, 2)) {
        const matched = textContainsNormalized(normalizedStream, alnumStream, bullet);
        fieldChecks.push({
          category: "Bullet Points",
          label: bullet.slice(0, 48),
          expected: bullet,
          matched,
          status: matched ? "pass" : "fail",
        });
      }
    }
  }

  // Non-ASCII / Unicode character check if candidate provided Unicode symbols
  const sourceCombined = [
    contact.full_name,
    contact.location,
    content.summary,
    ...content.experience.map((e) => `${e.title} ${e.subtitle ?? ""} ${e.bullets.join(" ")}`),
  ]
    .filter(Boolean)
    .join(" ");
  const unicodeTokens = sourceCombined.match(/[^\x00-\x7F]+/g);
  if (unicodeTokens && unicodeTokens.length > 0) {
    const sample = unicodeTokens[0].normalize("NFKC");
    const unicodeOk =
      inspection.replacementCharCount === 0 &&
      (sample.length === 0 || inspection.streamText.normalize("NFKC").includes(sample));
    fieldChecks.push({
      category: "Encoding",
      label: "Unicode / accented characters",
      expected: sample,
      matched: unicodeOk,
      status: unicodeOk ? "pass" : "warning",
    });
  }

  const passedFields = fieldChecks.filter((f) => f.matched).length;
  const totalFields = fieldChecks.length;
  const fieldRecovery = totalFields
    ? Math.round((passedFields / totalFields) * 50)
    : isSelectableText
      ? 50
      : 0;
  const readingOrderScore = !isSelectableText
    ? 0
    : invertedPairs === 0
      ? inspection.hasParallelColumns
        ? 17
        : 20
      : Math.max(4, 20 - invertedPairs * 4);
  const hyperlinkScore =
    expectedUrls.length === 0
      ? 15
      : Math.round((annotHits / expectedUrls.length) * 15);
  const formattingScore = !isSelectableText
    ? 0
    : Math.max(
        0,
        15 -
          (inspection.replacementCharCount > 0 ? 6 : 0) -
          (inspection.totalInvisibleChars > 0 ? 5 : 0) -
          (unexpectedDuplicates.length > 0 ? 4 : 0)
      );

  const estimatedParsingCompatibility = isSelectableText
    ? Math.min(
        100,
        fieldRecovery + readingOrderScore + hyperlinkScore + formattingScore
      )
    : 0;

  return {
    estimatedParsingCompatibility,
    label: "Estimated parsing compatibility",
    isSelectableText,
    breakdown: {
      fieldRecovery,
      readingOrder: readingOrderScore,
      hyperlinkIntegrity: hyperlinkScore,
      formattingIntegrity: formattingScore,
    },
    paperDetected: {
      totalPages: inspection.totalPages,
      widthMm: firstPage.widthMm,
      heightMm: firstPage.heightMm,
      matchedPaper: firstPage.matchedPaper,
    },
    readingOrder: {
      expectedSections: expectedSectionLabels,
      extractedOrder,
      invertedPairs,
      hasParallelColumns: inspection.hasParallelColumns,
      passed: invertedPairs === 0,
    },
    fieldChecks,
    issues,
    limitations: [
      "Estimated parsing compatibility is measured via open-source PDF.js linear text and annotation extraction.",
      "Proprietary commercial ATS vendors (Workday, Taleo, Greenhouse, iCims, Lever) use varied heuristic parsers; no single validation guarantees passing every commercial ATS.",
      "Private resume validation runs locally within your Resume Buddy session without transmitting files to third-party ATS APIs.",
    ],
  };
}
