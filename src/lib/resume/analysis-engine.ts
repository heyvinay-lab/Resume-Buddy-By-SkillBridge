import { buildCareerEvidencePool } from "@/features/tailoring/services/evidenceBuilder";
import {
  classifyTailoringStrategy,
  matchRequirementsToEvidence,
} from "@/features/tailoring/services/evidenceMatcher";
import { calculateExperienceMetrics } from "@/features/tailoring/services/experienceEngine";
import { analyzeJobDescriptionDeterministic } from "@/features/tailoring/services/jobIntelligence";
import { findTemplateSpec } from "@/components/templates/registry";
import { analyzeResume, terms } from "@/lib/resume/analysis";
import {
  PAPER_DIMENSIONS,
  resolvePaperSize,
  type FitMetricsReport,
} from "@/lib/resume/auto-fit";
import {
  getHiddenSectionSet,
  getVisibleCustomSections,
  getVisibleSectionEntries,
} from "@/lib/resume/sections";
import {
  DEFAULT_RESUME_LAYOUT,
  ENTRY_SECTIONS,
  type EntrySection,
} from "@/lib/resume/document";
import { safeResumeUrl } from "@/lib/resume/links";
import type { PostExportValidationReport } from "@/lib/resume/pdf-validator";
import type {
  AnalysisCriterionStatus,
  AtsCompatibilityReport,
  DocumentHealthReport,
  EligibilityStatusCode,
  EligibilitySummaryReport,
  JobMatchMandatoryGap,
  JobMatchReport,
  MasterBankItem,
  Profile,
  ResumeAnalysis,
  ResumeAnalysisCriterion,
  ResumeListItem,
  ResumeQualityReport,
  ResumeTemplateId,
  SpacingMode,
  TailoredResume,
  TailoredResumeContent,
} from "@/types/resume";

export const ANALYSIS_ENGINE_VERSION = "2.0.0";
export const TEMPLATE_VERSION = "classic-2.0.0";

const ACTION_VERB_RE =
  /^(?:accelerated|architected|automated|built|conducted|created|decreased|delivered|designed|developed|documented|drove|engineered|enhanced|established|evaluated|executed|expanded|implemented|improved|integrated|launched|led|maintained|mentored|migrated|optimized|orchestrated|organized|reduced|refactored|resolved|shipped|standardized|streamlined|tested|trained|verified)\b/i;

const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFD]/;

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function stableHash(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= (code + i) & 0xffff;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0)
    .toString(16)
    .padStart(8, "0")}`;
}

export function normalizeLayoutForAnalysis(content: TailoredResumeContent) {
  const layout = content.layout;
  return {
    section_order: layout?.section_order ?? [],
    hidden_sections: layout?.hidden_sections ?? [],
    font: layout?.font ?? DEFAULT_RESUME_LAYOUT.font,
    font_size: layout?.font_size ?? DEFAULT_RESUME_LAYOUT.font_size,
    margin_mm: layout?.margin_mm ?? DEFAULT_RESUME_LAYOUT.margin_mm,
    section_gap: layout?.section_gap ?? DEFAULT_RESUME_LAYOUT.section_gap,
    line_height: layout?.line_height ?? DEFAULT_RESUME_LAYOUT.line_height ?? 1.42,
    entry_gap: layout?.entry_gap ?? DEFAULT_RESUME_LAYOUT.entry_gap ?? 10,
    paragraph_gap: layout?.paragraph_gap ?? DEFAULT_RESUME_LAYOUT.paragraph_gap ?? 4,
    heading_scale: layout?.heading_scale ?? DEFAULT_RESUME_LAYOUT.heading_scale ?? 1,
    fit_mode: layout?.fit_mode ?? "smart",
    paper_size: resolvePaperSize(layout),
  };
}

export function fingerprintLayout(
  content: TailoredResumeContent,
  templateId: ResumeTemplateId,
  spacingMode: SpacingMode
): string {
  return stableHash(
    JSON.stringify({
      templateId,
      spacingMode,
      layout: normalizeLayoutForAnalysis(content),
    })
  );
}

function canonicalItemForHash(item: MasterBankItem) {
  return {
    id: item.id,
    item_type: item.item_type,
    title: item.title.trim(),
    subtitle: item.subtitle?.trim() ?? "",
    location: item.location?.trim() ?? "",
    start_date: item.start_date?.trim() ?? "",
    end_date: item.end_date?.trim() ?? "",
    is_current: Boolean(item.is_current),
    bullets: item.bullets.map((b) => b.trim()).filter(Boolean),
    tags: item.tags.map((t) => t.trim()).filter(Boolean),
    visible: item.metadata?.visible !== false,
    live_url: item.metadata?.live_url?.trim() ?? "",
    github_url: item.metadata?.github_url?.trim() ?? "",
    secondary_github_url: item.metadata?.secondary_github_url?.trim() ?? "",
    gpa_or_score: item.metadata?.gpa_or_score?.trim() ?? "",
    year_label: item.metadata?.year_label?.trim() ?? "",
  };
}

export function fingerprintContent(
  content: TailoredResumeContent,
  templateId: ResumeTemplateId,
  spacingMode: SpacingMode
): string {
  const payload = {
    templateId,
    spacingMode,
    contact: {
      full_name: content.contact.full_name.trim(),
      email: content.contact.email?.trim() ?? "",
      phone: content.contact.phone?.trim() ?? "",
      location: content.contact.location?.trim() ?? "",
      linkedin_url: content.contact.linkedin_url?.trim() ?? "",
      github_url: content.contact.github_url?.trim() ?? "",
      portfolio_url: content.contact.portfolio_url?.trim() ?? "",
      social_links: (content.contact.social_links ?? []).map((l) => ({
        label: l.label.trim(),
        url: l.url.trim(),
      })),
    },
    qr_target_url: content.qr_target_url?.trim() ?? "",
    summary: content.summary.trim(),
    experience: content.experience.map(canonicalItemForHash),
    projects: content.projects.map(canonicalItemForHash),
    education: content.education.map(canonicalItemForHash),
    skills: content.skills.map(canonicalItemForHash),
    certifications: content.certifications.map(canonicalItemForHash),
    achievements: content.achievements.map(canonicalItemForHash),
    volunteer: (content.volunteer ?? []).map(canonicalItemForHash),
    publications: (content.publications ?? []).map(canonicalItemForHash),
    languages: content.languages.map((l) => ({
      name: l.name.trim(),
      proficiency: l.proficiency.trim(),
    })),
    custom_sections: (content.custom_sections ?? []).map((sec) => ({
      id: sec.id,
      title: sec.title.trim(),
      entries: sec.entries.map((e) => ({
        title: e.title.trim(),
        description: e.description.trim(),
      })),
    })),
    layout: normalizeLayoutForAnalysis(content),
  };

  return stableHash(JSON.stringify(payload));
}

export function fingerprintJobDescription(jobDescription?: string | null): string {
  const normalized = (jobDescription ?? "")
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  if (!normalized) return "none";
  return stableHash(normalized);
}

function collectVisibleData(content: TailoredResumeContent) {
  const hidden = getHiddenSectionSet(content.layout);
  const sections = Object.keys(ENTRY_SECTIONS) as EntrySection[];
  const visibleBySection = {} as Record<EntrySection, MasterBankItem[]>;
  const allVisible: MasterBankItem[] = [];

  for (const key of sections) {
    const filtered = getVisibleSectionEntries(content, key, {
      respectSectionHidden: true,
      requireContent: true,
    });
    visibleBySection[key] = filtered;
    allVisible.push(...filtered);
  }

  const visibleCustom = getVisibleCustomSections(content, {
    requireEntryText: true,
  });

  const summary = hidden.has("summary") ? "" : content.summary.trim();
  const languages = hidden.has("languages")
    ? []
    : content.languages.filter((l) => l.name.trim());

  const bulletTexts = [
    ...allVisible.flatMap((entry) => entry.bullets.map((b) => b.trim()).filter(Boolean)),
    ...visibleCustom.flatMap((s) =>
      s.entries.map((e) => e.description.trim()).filter(Boolean)
    ),
  ];

  const allTextBlocks = [
    summary,
    ...bulletTexts,
    ...allVisible.flatMap((e) => [e.title, e.subtitle ?? "", ...e.tags]),
  ].filter((t) => t.trim().length > 0);

  const hasName = Boolean(content.contact.full_name.trim());
  const hasEmail = Boolean(content.contact.email?.trim());
  const hasPhone = Boolean(content.contact.phone?.trim());
  const hasLocation = Boolean(content.contact.location?.trim());

  const hasMinimumContent =
    Boolean(summary) ||
    allVisible.length > 0 ||
    visibleCustom.length > 0 ||
    languages.length > 0;

  return {
    hidden,
    visibleBySection,
    allVisible,
    visibleCustom,
    summary,
    languages,
    bulletTexts,
    allTextBlocks,
    hasName,
    hasEmail,
    hasPhone,
    hasLocation,
    hasMinimumContent,
  };
}

function collectUrlDiagnostics(content: TailoredResumeContent, items: MasterBankItem[]) {
  const enteredUrls: Array<{ label: string; raw: string; safe: string | undefined }> = [];
  const check = (label: string, raw: string | null | undefined) => {
    const trimmed = raw?.trim();
    if (!trimmed) return;
    enteredUrls.push({ label, raw: trimmed, safe: safeResumeUrl(trimmed) });
  };

  check("LinkedIn URL", content.contact.linkedin_url);
  check("GitHub URL", content.contact.github_url);
  check("Portfolio URL", content.contact.portfolio_url);
  check("QR Target URL", content.qr_target_url);
  for (const link of content.contact.social_links ?? []) {
    check(link.label || "Social link", link.url);
  }
  for (const entry of items) {
    check(`${entry.title} Live URL`, entry.metadata?.live_url);
    check(`${entry.title} GitHub URL`, entry.metadata?.github_url);
    check(`${entry.title} Secondary URL`, entry.metadata?.secondary_github_url);
  }

  const invalidUrls = enteredUrls.filter((u) => !u.safe);
  const validUrls = enteredUrls.filter((u) => Boolean(u.safe));
  const qrRaw = content.qr_target_url?.trim();
  const qrValid = !qrRaw || Boolean(safeResumeUrl(qrRaw));

  return {
    enteredCount: enteredUrls.length,
    validCount: validUrls.length,
    invalidUrls,
    qrValid,
  };
}

function criterionStatus(score: number, max: number): AnalysisCriterionStatus {
  const ratio = max > 0 ? score / max : 0;
  if (ratio >= 0.8) return "pass";
  if (ratio >= 0.5) return "warning";
  return "fail";
}

function buildDocumentHealth(
  content: TailoredResumeContent,
  spacingMode: SpacingMode,
  fitMetrics?: FitMetricsReport | null,
  pdfReport?: PostExportValidationReport | null,
  prevHealth?: DocumentHealthReport | null
): DocumentHealthReport {
  const layout = normalizeLayoutForAnalysis(content);
  const visible = collectVisibleData(content);
  const urlDiag = collectUrlDiagnostics(content, visible.allVisible);
  const paper = PAPER_DIMENSIONS[layout.paper_size];

  const pageCount = fitMetrics
    ? fitMetrics.pageCount
    : prevHealth?.pageCount ?? null;
  const overflowLines = fitMetrics
    ? fitMetrics.overflows && fitMetrics.naturalHeightPx > paper.breakThresholdPx
      ? Math.max(
          1,
          Math.round(
            (fitMetrics.naturalHeightPx - paper.heightPx) /
              Math.max(14, fitMetrics.bodyFontPt * (96 / 72) * fitMetrics.lineHeight)
          )
        )
      : 0
    : prevHealth?.overflowLines ?? 0;
  const overflowMm = fitMetrics
    ? Math.max(0, Math.round(fitMetrics.heightMm - paper.heightMm))
    : prevHealth?.overflowMm ?? 0;
  const utilizationPct = fitMetrics
    ? fitMetrics.utilizationPct
    : prevHealth?.utilizationPct ?? null;

  const clippingRisk = Boolean(
    fitMetrics?.clipped ||
      pdfReport?.issues.some((i) => i.severity === "error" && /clip|truncat|boundary/i.test(i.explanation)) ||
      (!fitMetrics && !pdfReport && prevHealth?.clippingRisk)
  );
  const overlapRisk = Boolean(
    fitMetrics?.clipped ||
      (pdfReport && !pdfReport.readingOrder.passed)
  );
  const blankPageRisk = Boolean(
    fitMetrics &&
      fitMetrics.pageCount >= 2 &&
      fitMetrics.naturalHeightPx <= paper.breakThresholdPx + 24
  );

  let status: DocumentHealthReport["status"] = "unknown";
  if (clippingRisk || overlapRisk) {
    status = "clipping_risk";
  } else if (pageCount !== null && pageCount > 1) {
    status = "healthy";
  } else if (fitMetrics) {
    status = fitMetrics.statusKind === "underfilled" ? "underfilled" : "healthy";
  } else if (prevHealth && prevHealth.status !== "unknown") {
    status = prevHealth.status;
  }

  const pdfVerified = Boolean(pdfReport?.isSelectableText);
  const pdfScore = pdfReport?.estimatedParsingCompatibility ?? prevHealth?.pdfScore ?? null;

  const summary =
    clippingRisk
      ? "Content exceeds page boundaries"
      : overlapRisk ? "Check PDF reading order"
      : pageCount !== null
        ? pageCount > 1 ? `${pageCount} pages · ${paper.label}` : "1 page · Fits"
        : `${paper.label} layout configured (${layout.font_size}pt · ${layout.margin_mm}mm margins).`;

  return {
    paperSize: layout.paper_size,
    spacingMode,
    pageCount,
    overflowLines,
    overflowMm,
    utilizationPct,
    status,
    clippingRisk,
    overlapRisk,
    blankPageRisk,
    bodyFontPt: fitMetrics?.bodyFontPt ?? layout.font_size,
    marginMm: fitMetrics?.marginTopMm ?? layout.margin_mm,
    linkCount: urlDiag.validCount,
    qrValid: urlDiag.qrValid,
    pdfVerified: pdfVerified || Boolean(prevHealth?.pdfVerified),
    pdfScore,
    summary,
  };
}

function buildAtsCompatibility(
  content: TailoredResumeContent,
  templateId: ResumeTemplateId,
  documentHealth: DocumentHealthReport
): AtsCompatibilityReport {
  const spec = findTemplateSpec(templateId);
  const visible = collectVisibleData(content);
  const layout = normalizeLayoutForAnalysis(content);
  const urlDiag = collectUrlDiagnostics(content, visible.allVisible);

  if (!visible.hasMinimumContent) {
    return {
      score: null,
      hasMinimumContent: false,
      readingOrderLabel: `${spec.name} DOM flow (Left → Right selectable text)`,
      criteria: [],
      explanation: "Add your name, contact details, and resume sections to compute ATS parsing compatibility.",
      suggestions: ["Add contact information and core resume sections in Edit."],
    };
  }

  // 1. Contact & Structure (max 25)
  const populatedCoreSections = [
    visible.summary.length > 0,
    visible.visibleBySection.experience.length > 0,
    visible.visibleBySection.projects.length > 0,
    visible.visibleBySection.education.length > 0,
    visible.visibleBySection.skills.some((s) => s.tags.length > 0),
  ].filter(Boolean).length;

  let contactStructure = 0;
  const contactHints: string[] = [];
  if (visible.hasName) contactStructure += 7;
  else contactHints.push("Add your full name in Personal information.");
  if (visible.hasEmail || visible.hasPhone) contactStructure += 8;
  else contactHints.push("Add an email address or phone number for recruiter contact.");
  if (visible.hasLocation || urlDiag.validCount > 0) contactStructure += 4;
  else contactHints.push("Add your city or portfolio/LinkedIn URL.");
  contactStructure += populatedCoreSections >= 3 ? 6 : populatedCoreSections >= 1 ? 3 : 0;
  if (populatedCoreSections < 3) {
    contactHints.push("Populate summary, experience/projects, education, and skills sections.");
  }

  // 2. Selectable Text & Formatting Integrity (max 20)
  const hasControlChars = visible.allTextBlocks.some((b) => CONTROL_CHARS_RE.test(b));
  const hasSelectableText = visible.allTextBlocks.length > 0;
  let formattingScore = 0;
  const formattingHints: string[] = [];
  if (hasSelectableText) formattingScore += 6;
  else formattingHints.push("Add selectable text entries to your resume sections.");
  if (layout.font_size >= 9.5 && layout.font_size <= 12.5) formattingScore += 6;
  else {
    if (layout.font_size >= 9) formattingScore += 3;
    formattingHints.push("Keep body typography between 9.5 pt and 12 pt for optimal ATS readability.");
  }
  if (layout.font_size >= 10 && layout.line_height >= 1.25) formattingScore += 4;
  else formattingHints.push("Use at least 10 pt body size and 1.25× line height in Design.");
  if (!hasControlChars) formattingScore += 4;
  else formattingHints.push("Remove non-printable control or corrupted glyph characters.");

  // 3. Layout & Pagination Safety (max 15) — deterministic unless real clipping exists
  let layoutScore = 0;
  const layoutHints: string[] = [];
  if (layout.margin_mm >= 10 && layout.margin_mm <= 22) layoutScore += 5;
  else if (layout.margin_mm >= 8 && layout.margin_mm <= 25) {
    layoutScore += 3;
    layoutHints.push("Keep page margins between 10 mm and 22 mm to avoid edge clipping.");
  } else {
    layoutScore += 1;
    layoutHints.push("Adjust page margins cleanly in Design.");
  }
  if (layout.paper_size === "a4" || layout.paper_size === "letter") layoutScore += 3;
  // Deterministic geometry + spacing budget baseline (7 pts)
  const hasBalancedDensity = visible.bulletTexts.length <= 42;
  if (documentHealth.clippingRisk) {
    layoutScore += 0;
    layoutHints.push("Content clipped horizontally on page width; adjust wording or spacing in Design.");
  } else if (layout.line_height >= 1.2 && layout.line_height <= 1.65 && hasBalancedDensity) {
    layoutScore += 7;
  } else {
    layoutScore += 4;
    if (!hasBalancedDensity) {
      layoutHints.push("Tighten total bullet density or review multi-page breaks in Design.");
    }
  }

  // 4. Section & Chronology Clarity (max 10)
  const datedItems = [
    ...visible.visibleBySection.experience,
    ...visible.visibleBySection.education,
    ...visible.visibleBySection.projects,
  ];
  const itemsWithDates = datedItems.filter(
    (item) =>
      Boolean(item.start_date?.trim() || item.end_date?.trim() || item.metadata?.year_label?.trim() || item.is_current)
  );
  let chronologyScore = 0;
  const chronologyHints: string[] = [];
  if (datedItems.length > 0) chronologyScore += 5;
  else chronologyHints.push("Include dated Experience, Projects, or Education entries.");
  if (datedItems.length > 0 && itemsWithDates.length === datedItems.length) {
    chronologyScore += 5;
  } else if (itemsWithDates.length > 0) {
    chronologyScore += 3;
    chronologyHints.push("Add start/end years to undated entries for chronological clarity.");
  } else if (datedItems.length > 0) {
    chronologyHints.push("Add dates/graduation years to Education and Experience entries.");
  }

  // 5. Link & QR Integrity (max 10)
  let linkScore = 0;
  const linkHints: string[] = [];
  if (urlDiag.invalidUrls.length === 0 && urlDiag.qrValid) {
    linkScore += urlDiag.validCount > 0 ? 10 : 8;
    if (urlDiag.validCount === 0) {
      linkHints.push("Optionally add LinkedIn, GitHub, or portfolio links with full HTTPS URLs.");
    }
  } else {
    linkScore += 3;
    linkHints.push(
      `Fix invalid link format for: ${urlDiag.invalidUrls.map((u) => u.label).join(", ")}.`
    );
  }

  // 6. Keyword & Skill Extraction Readability (max 10)
  const skillGroups = visible.visibleBySection.skills;
  const totalSkills = skillGroups.reduce((sum, g) => sum + g.tags.filter(Boolean).length, 0);
  const longestTagLen = Math.max(
    0,
    ...skillGroups.flatMap((g) => g.tags.map((t) => t.trim().length))
  );
  let skillScore = 0;
  const skillHints: string[] = [];
  if (skillGroups.length >= 2 && totalSkills >= 4) skillScore += 6;
  else if (totalSkills > 0) {
    skillScore += 3;
    skillHints.push("Organize skills into clear categories (e.g. Languages, Frameworks, Tools).");
  } else {
    skillHints.push("Add a Technical & Soft Skills section for clean ATS indexing.");
  }
  if (totalSkills > 0 && longestTagLen <= 42) skillScore += 4;
  else if (totalSkills > 0) {
    skillScore += 2;
    skillHints.push("Split long comma-separated skills into concise individual skill tokens.");
  }

  // 7. Content Parseability (max 10)
  const wordCounts = visible.bulletTexts.map((b) => terms(b).length);
  const conciseBullets = wordCounts.filter((c) => c <= 38).length;
  const parseabilityRatio =
    wordCounts.length > 0
      ? conciseBullets / wordCounts.length
      : visible.summary
        ? 1
        : 0;
  let parseScore = Math.round(parseabilityRatio * 10);
  const parseHints: string[] = [];
  if (conciseBullets < wordCounts.length) {
    parseHints.push(
      `Shorten ${wordCounts.length - conciseBullets} long bullet(s) (>38 words) for crisp ATS & recruiter scanning.`
    );
  }
  if (!visible.summary) {
    parseScore = Math.max(0, parseScore - 1);
    parseHints.push("Add a concise 2–3 line professional summary near the top.");
  }

  const criteria: ResumeAnalysisCriterion[] = [
    {
      key: "contact_structure",
      label: "Contact & Structure",
      score: contactStructure,
      max: 25,
      status: criterionStatus(contactStructure, 25),
      summary: `${populatedCoreSections}/5 core sections & verified contact block`,
      actionTab: "edit",
      hints: contactHints,
    },
    {
      key: "selectable_formatting",
      label: "Selectable Text & Typography",
      score: formattingScore,
      max: 20,
      status: criterionStatus(formattingScore, 20),
      summary: `${layout.font_size}pt font · ${layout.line_height}× line height · UTF-8 selectable text`,
      actionTab: "design",
      hints: formattingHints,
    },
    {
      key: "layout_pagination",
      label: "Layout & Pagination Safety",
      score: layoutScore,
      max: 15,
      status: criterionStatus(layoutScore, 15),
      summary: `${layout.paper_size.toUpperCase()} · ${layout.margin_mm}mm margins${documentHealth.clippingRisk ? " · Clipping risk" : ""}`,
      actionTab: "design",
      hints: layoutHints,
    },
    {
      key: "chronology",
      label: "Section & Chronology Clarity",
      score: chronologyScore,
      max: 10,
      status: criterionStatus(chronologyScore, 10),
      summary: `${itemsWithDates.length}/${Math.max(1, datedItems.length)} dated entries clearly formatted`,
      actionTab: "edit",
      hints: chronologyHints,
    },
    {
      key: "links_qr",
      label: "Link & QR Integrity",
      score: linkScore,
      max: 10,
      status: criterionStatus(linkScore, 10),
      summary:
        urlDiag.invalidUrls.length === 0
          ? `${urlDiag.validCount} verified HTTPS link(s)`
          : `${urlDiag.invalidUrls.length} invalid URL(s) detected`,
      actionTab: "edit",
      hints: linkHints,
    },
    {
      key: "skills_extraction",
      label: "Skill Token Readability",
      score: skillScore,
      max: 10,
      status: criterionStatus(skillScore, 10),
      summary: `${totalSkills} skill tags across ${skillGroups.length} group(s)`,
      actionTab: "edit",
      hints: skillHints,
    },
    {
      key: "content_parseability",
      label: "Content Parseability",
      score: parseScore,
      max: 10,
      status: criterionStatus(parseScore, 10),
      summary: `${conciseBullets}/${Math.max(1, wordCounts.length)} statements concise and scannable`,
      actionTab: "edit",
      hints: parseHints,
    },
  ];

  const total = clamp(
    criteria.reduce((sum, item) => sum + item.score, 0),
    0,
    100
  );

  const suggestions = criteria.flatMap((c) => c.hints);

  return {
    score: total,
    hasMinimumContent: true,
    readingOrderLabel: `${spec.name} DOM flow (Left → Right selectable text)`,
    criteria,
    explanation:
      "Evaluates structural ATS parsing readiness (contact block, selectable text, margins, dates, valid links, skill tokens, and scannable phrasing) independently of job requirements.",
    suggestions,
  };
}

function buildResumeQuality(content: TailoredResumeContent): ResumeQualityReport {
  const visible = collectVisibleData(content);
  if (!visible.hasMinimumContent) {
    return {
      score: null,
      hasMinimumContent: false,
      criteria: [],
      explanation: "Populate your resume sections to receive a quality score.",
      suggestions: ["Start by filling Personal details, Education, and Projects or Experience."],
    };
  }

  // 1. Contact & Presentation (max 15)
  const contactScore =
    (visible.hasName ? 5 : 0) +
    (visible.hasEmail ? 5 : 0) +
    (visible.hasPhone || visible.hasLocation ? 3 : 0) +
    (content.contact.linkedin_url || content.contact.github_url || content.contact.portfolio_url ? 2 : 0);

  // 2. Summary Focus (max 15)
  const summaryWords = terms(visible.summary).length;
  let summaryScore = 0;
  const summaryHints: string[] = [];
  if (visible.summary) {
    summaryScore += 7;
    if (summaryWords >= 14 && summaryWords <= 85) summaryScore += 8;
    else {
      summaryScore += 4;
      summaryHints.push(
        summaryWords < 14
          ? "Expand your summary slightly (2–3 sentences covering role focus and core stack)."
          : "Tighten your summary to <= 65 words for crisp above-the-fold impact."
      );
    }
  } else {
    summaryHints.push("Write a concise summary highlighting your target direction and strengths.");
  }

  // 3. Experience, Projects & Impact Specificity (max 30 — fresher & student fair!)
  const substantiveEntries = [
    ...visible.visibleBySection.experience,
    ...visible.visibleBySection.projects,
    ...visible.visibleBySection.volunteer,
  ];
  const actionOrMetricCount = visible.bulletTexts.filter(
    (b) => ACTION_VERB_RE.test(b.trim()) || /\d+%|\d+x|\d+\+/.test(b)
  ).length;
  let impactScore = 0;
  const impactHints: string[] = [];
  if (substantiveEntries.length >= 2) impactScore += 12;
  else if (substantiveEntries.length === 1) {
    impactScore += 7;
    impactHints.push("Add another internship, academic project, or open-source project.");
  } else {
    impactHints.push("Add Work Experience, Internships, Academic Projects, or Volunteering.");
  }
  if (visible.bulletTexts.length >= 4) impactScore += 9;
  else if (visible.bulletTexts.length >= 1) {
    impactScore += 4;
    impactHints.push("Include 2–3 concrete bullets per project or role describing what you built.");
  }
  if (visible.bulletTexts.length > 0) {
    const specificityRatio = actionOrMetricCount / visible.bulletTexts.length;
    impactScore += Math.round(clamp(specificityRatio / 0.55, 0, 1) * 9);
    if (specificityRatio < 0.45) {
      impactHints.push("Start bullets with strong action verbs (Engineered, Built, Reduced) and real tools used.");
    }
  }

  // 4. Education & Credentials (max 15)
  const eduCount = visible.visibleBySection.education.length;
  const certAchCount =
    visible.visibleBySection.certifications.length +
    visible.visibleBySection.achievements.length;
  let eduScore = 0;
  const eduHints: string[] = [];
  if (eduCount >= 1) {
    eduScore += 11;
    const hasEduDetails = visible.visibleBySection.education.some(
      (e) => Boolean(e.subtitle?.trim() && (e.end_date?.trim() || e.metadata?.year_label?.trim()))
    );
    if (hasEduDetails) eduScore += 4;
    else if (certAchCount > 0) eduScore += 3;
    else eduHints.push("Include institution name and graduation year in Education.");
  } else if (certAchCount > 0) {
    eduScore += 8;
    eduHints.push("Add your formal Education entry.");
  } else {
    eduHints.push("Add your Education and any relevant certifications.");
  }

  // 5. Skills Organization (max 15)
  const skillGroups = visible.visibleBySection.skills;
  const totalTags = skillGroups.reduce((sum, g) => sum + g.tags.filter(Boolean).length, 0);
  let skillsScore = 0;
  const skillsHints: string[] = [];
  if (totalTags >= 6 && skillGroups.length >= 2) skillsScore = 15;
  else if (totalTags >= 4) {
    skillsScore = 11;
    skillsHints.push("Group skills cleanly into 2+ categories (Languages, Frameworks, Tools).");
  } else if (totalTags >= 1) {
    skillsScore = 6;
    skillsHints.push("List all verified technical or role skills accurately.");
  } else {
    skillsHints.push("Add a Technical & Soft Skills section.");
  }

  // 6. Conciseness & Scannability (max 10)
  const overlongBullets = visible.bulletTexts.filter((b) => terms(b).length > 34).length;
  const concisenessScore =
    visible.bulletTexts.length === 0
      ? visible.summary
        ? 6
        : 2
      : Math.max(
          2,
          Math.round(
            10 * (1 - clamp(overlongBullets / Math.max(1, visible.bulletTexts.length), 0, 0.8))
          )
        );
  const concisenessHints =
    overlongBullets > 0
      ? [`Keep bullets concise (~12–28 words each) for fast recruiter skimming.`]
      : [];

  const criteria: ResumeAnalysisCriterion[] = [
    {
      key: "quality_contact",
      label: "Header & Contact Completeness",
      score: contactScore,
      max: 15,
      status: criterionStatus(contactScore, 15),
      summary: `${visible.hasName ? "Name" : "Missing name"} · ${visible.hasEmail ? "Email" : "Missing email"}`,
      actionTab: "edit",
      hints: !visible.hasEmail || !visible.hasName ? ["Complete your contact header details."] : [],
    },
    {
      key: "quality_summary",
      label: "Summary Clarity",
      score: summaryScore,
      max: 15,
      status: criterionStatus(summaryScore, 15),
      summary: visible.summary ? `${summaryWords} words` : "No summary yet",
      actionTab: "edit",
      hints: summaryHints,
    },
    {
      key: "quality_impact",
      label: "Experience & Project Evidence",
      score: impactScore,
      max: 30,
      status: criterionStatus(impactScore, 30),
      summary: `${substantiveEntries.length} entries · ${actionOrMetricCount}/${Math.max(1, visible.bulletTexts.length)} action-oriented bullets`,
      actionTab: "edit",
      hints: impactHints,
    },
    {
      key: "quality_education",
      label: "Education & Credentials",
      score: eduScore,
      max: 15,
      status: criterionStatus(eduScore, 15),
      summary: `${eduCount} education · ${certAchCount} certs/awards`,
      actionTab: "edit",
      hints: eduHints,
    },
    {
      key: "quality_skills",
      label: "Skills Organization",
      score: skillsScore,
      max: 15,
      status: criterionStatus(skillsScore, 15),
      summary: `${totalTags} skills across ${skillGroups.length} categories`,
      actionTab: "edit",
      hints: skillsHints,
    },
    {
      key: "quality_conciseness",
      label: "Brevity & Readability",
      score: concisenessScore,
      max: 10,
      status: criterionStatus(concisenessScore, 10),
      summary:
        overlongBullets === 0
          ? "Crisp scannable bullet length"
          : `${overlongBullets} bullet(s) over 34 words`,
      actionTab: "edit",
      hints: concisenessHints,
    },
  ];

  const total = clamp(
    criteria.reduce((sum, item) => sum + item.score, 0),
    0,
    100
  );

  return {
    score: total,
    hasMinimumContent: true,
    criteria,
    explanation:
      "Measures overall resume clarity, structure, and evidence depth fairly across students, freshers, and experienced candidates (never requires a job description).",
    suggestions: criteria.flatMap((c) => c.hints),
  };
}

function ratioFromMatches(
  items: Array<{ status: string }>
): number {
  if (items.length === 0) return 0;
  let totalWeight = 0;
  for (const item of items) {
    if (item.status === "DIRECT_MATCH") totalWeight += 1;
    else if (item.status === "PARTIAL_MATCH") totalWeight += 0.55;
    else if (item.status === "TRANSFERABLE") totalWeight += 0.4;
  }
  return totalWeight / items.length;
}

function buildSyntheticProfileForEvidence(content: TailoredResumeContent): Profile {
  return {
    id: "analysis-profile",
    email: content.contact.email,
    full_name: content.contact.full_name,
    phone: content.contact.phone,
    location: content.contact.location,
    linkedin_url: content.contact.linkedin_url,
    github_url: content.contact.github_url,
    portfolio_url: content.contact.portfolio_url,
    social_links: content.contact.social_links,
    summary: content.summary,
    languages: content.languages,
    is_guest: false,
    created_at: "",
    updated_at: "",
  };
}

function computeJobAndEligibility(
  content: TailoredResumeContent,
  templateId: ResumeTemplateId,
  jobDescription: string,
  baselineContent?: TailoredResumeContent | null,
  includeBaseline = true
): { jobMatch: JobMatchReport | null; eligibility: EligibilitySummaryReport } {
  const trimmedJd = jobDescription.trim();
  if (!trimmedJd) {
    return {
      jobMatch: null,
      eligibility: {
        status: "not_evaluated",
        label: "Not evaluated",
        summary: "Add a job description to check job match and mandatory eligibility requirements.",
        candidateDomain: "General",
        targetDomain: "Not specified",
        verifiedYears: 0,
        requiredMinYears: null,
        missingMandatoryCount: 0,
        transferableCount: 0,
      },
    };
  }

  const jobAnalysis = analyzeJobDescriptionDeterministic(trimmedJd);
  const { evidence } = buildCareerEvidencePool({
    profile: buildSyntheticProfileForEvidence(content),
    careerProfileItems: [],
    baseContent: content,
  });
  const experienceReport = calculateExperienceMetrics(evidence, {
    targetDomain: jobAnalysis.department ?? jobAnalysis.jobFamily ?? jobAnalysis.industry ?? undefined,
    summary: content.summary,
  });
  const evidenceMatches = matchRequirementsToEvidence({
    jobAnalysis,
    evidencePool: evidence,
    experienceReport,
  });
  const { strategy } = classifyTailoringStrategy({
    jobAnalysis,
    matches: evidenceMatches,
    experienceReport,
    evidencePool: evidence,
  });

  const keywordAnalysis = analyzeResume(
    content,
    templateId,
    jobAnalysis.normalizedText || trimmedJd
  );

  const mandatoryAll = evidenceMatches.filter(
    (m) => m.priority === "mandatory" && m.status !== "NOT_APPLICABLE"
  );
  const mandatoryMet = mandatoryAll.filter((m) => m.status === "DIRECT_MATCH").length;
  const mandatoryPartial = mandatoryAll.filter(
    (m) => m.status === "PARTIAL_MATCH" || m.status === "TRANSFERABLE"
  ).length;
  const mandatoryMissingList = mandatoryAll.filter(
    (m) =>
      m.status === "UNVERIFIED" ||
      m.status === "CONFIRMED_MISSING" ||
      m.status === "CONFLICTING"
  );

  const preferredAll = evidenceMatches.filter(
    (m) => (m.priority === "preferred" || m.priority === "optional") && m.status !== "NOT_APPLICABLE"
  );
  const preferredMet = preferredAll.filter((m) => m.status === "DIRECT_MATCH").length;

  // Weighted 100-pt Job Match rubric:
  // 1. Mandatory Requirements Match: 30
  const mandatoryRatio =
    mandatoryAll.length > 0
      ? ratioFromMatches(mandatoryAll)
      : keywordAnalysis.requirements > 0
        ? keywordAnalysis.relevant / keywordAnalysis.requirements
        : 0;
  const mandatoryScore = Math.round(clamp(mandatoryRatio, 0, 1) * 30);

  // 2. Preferred Skills & Tools Coverage: 25
  const keywordMatchRatio =
    keywordAnalysis.matched.length /
    Math.max(1, keywordAnalysis.matched.length + keywordAnalysis.missing.length);
  const preferredRatio =
    preferredAll.length > 0
      ? ratioFromMatches(preferredAll)
      : keywordMatchRatio;
  const preferredScore = Math.round(clamp(preferredRatio * 0.7 + keywordMatchRatio * 0.3, 0, 1) * 25);

  // 3. Domain & Role Relevance: 15
  const domainScore =
    strategy === "direct"
      ? 15
      : strategy === "transferable"
        ? 9
        : strategy === "unknown"
          ? 8
          : 2;

  // 4. Experience & Seniority Fit: 15
  const verifiedDomainYears =
    Math.round((experienceReport.domainSpecificMonths / 12) * 10) / 10;
  const totalYears =
    Math.round((experienceReport.totalElapsedMonths / 12) * 10) / 10;
  let experienceScore = 0;
  if (jobAnalysis.minimumYears === null) {
    experienceScore =
      strategy === "mismatch"
        ? 4
        : experienceReport.totalElapsedMonths > 0 || evidence.length >= 2
          ? 13
          : 7;
  } else if (verifiedDomainYears >= jobAnalysis.minimumYears) {
    experienceScore = 15;
  } else if (verifiedDomainYears > 0) {
    experienceScore = Math.round(clamp(verifiedDomainYears / jobAnalysis.minimumYears, 0.15, 0.9) * 13);
  } else if (totalYears > 0 && strategy !== "mismatch") {
    experienceScore = 5;
  } else {
    experienceScore = 1;
  }

  // 5. Keyword Coverage: 10
  const keywordScore = Math.round(clamp(keywordMatchRatio, 0, 1) * 10);

  // 6. Education & Credibility Signals: 5
  const eduItems = content.education.filter((e) => e.metadata?.visible !== false && e.title.trim());
  const certItems = content.certifications.filter((e) => e.metadata?.visible !== false && e.title.trim());
  const eduScore = eduItems.length > 0 ? 5 : certItems.length > 0 ? 3 : 1;

  const rawTotal =
    mandatoryScore +
    preferredScore +
    domainScore +
    experienceScore +
    keywordScore +
    eduScore;

  // Honest mandatory gap cap so missing mandatory qualifications never masquerade as 85–100% match
  const missingRatio =
    mandatoryAll.length > 0 ? mandatoryMissingList.length / mandatoryAll.length : 0;
  const severeMissingMandatory =
    strategy === "mismatch" ||
    mandatoryMissingList.length >= 2 && missingRatio >= 0.5 ||
    missingRatio >= 0.67;
  const cappedByMandatoryGaps =
    mandatoryAll.length > 0 &&
    mandatoryMissingList.length > 0 &&
    (severeMissingMandatory || missingRatio >= 0.34);

  const capLimit =
    severeMissingMandatory
      ? 48
      : missingRatio > 0
        ? 72
        : 100;
  const score = clamp(
    cappedByMandatoryGaps ? Math.min(rawTotal, capLimit) : rawTotal,
    0,
    100
  );

  // Determine 1 of 5 explicit Eligibility statuses
  const transferableCount = evidenceMatches.filter((m) => m.status === "TRANSFERABLE").length;
  const missingMandatoryCount = mandatoryMissingList.length;

  let status: EligibilityStatusCode = "needs_confirmation";
  let label = "Needs confirmation";
  let summary = "";

  const targetDomain =
    jobAnalysis.department ?? jobAnalysis.jobFamily ?? jobAnalysis.industry ?? "Target role";
  const candidateDomain = experienceReport.detectedCandidateDomain;

  if (strategy === "mismatch" || (mandatoryAll.length > 0 && severeMissingMandatory)) {
    status = "low_fit";
    label = "Low fit — missing mandatory requirements";
    summary = `${missingMandatoryCount} of ${mandatoryAll.length || 1} mandatory requirements are unverified in your current resume (${candidateDomain} vs ${targetDomain}).`;
  } else if (strategy === "transferable" || (transferableCount > 0 && missingMandatoryCount > 0)) {
    status = "potentially_eligible";
    label = "Potentially eligible — transferable strengths";
    summary = `Shows ${transferableCount} transferable strengths alongside ${missingMandatoryCount} unverified mandatory requirement(s).`;
  } else if (missingMandatoryCount > 0 || experienceReport.hasIncompleteDates) {
    status = "needs_confirmation";
    label = "Needs confirmation";
    summary = `${missingMandatoryCount} requirement(s) need clearer supporting evidence or dates in your resume.`;
  } else if (score >= 65 && strategy === "direct") {
    status = "likely_eligible";
    label = "Likely eligible";
    summary = `Strong direct alignment with mandatory skills and verified evidence for ${targetDomain}.`;
  } else {
    status = "potentially_eligible";
    label = "Potentially eligible — transferable strengths";
    summary = `Partial role alignment detected (${keywordAnalysis.matched.length} matched terms).`;
  }

  let baselineScore: number | null = null;
  if (includeBaseline && baselineContent) {
    const baseEval = computeJobAndEligibility(
      baselineContent,
      templateId,
      trimmedJd,
      null,
      false
    );
    baselineScore = baseEval.jobMatch?.score ?? null;
  }

  const mandatoryGaps: JobMatchMandatoryGap[] = mandatoryMissingList.slice(0, 8).map((m) => ({
    requirement: m.requirement,
    category: m.category,
    status: m.status as JobMatchMandatoryGap["status"],
    explanation: m.explanation,
  }));

  return {
    jobMatch: {
      score,
      baselineScore,
      strategy,
      matchedKeywords: keywordAnalysis.matched,
      missingKeywords: keywordAnalysis.missing,
      mandatoryMet,
      mandatoryPartial,
      mandatoryMissing: missingMandatoryCount,
      mandatoryTotal: mandatoryAll.length,
      mandatoryGaps,
      preferredMet,
      preferredTotal: preferredAll.length,
      cappedByMandatoryGaps,
      criteria: [
        {
          key: "mandatory",
          label: "Mandatory requirements",
          score: mandatoryScore,
          max: 30,
          detail:
            mandatoryAll.length > 0
              ? `${mandatoryMet} met, ${mandatoryPartial} partial, ${missingMandatoryCount} missing of ${mandatoryAll.length}`
              : `${keywordAnalysis.relevant}/${keywordAnalysis.requirements} role lines matched`,
        },
        {
          key: "preferred",
          label: "Preferred skills & tools",
          score: preferredScore,
          max: 25,
          detail:
            preferredAll.length > 0
              ? `${preferredMet}/${preferredAll.length} preferred qualifications matched`
              : `${keywordAnalysis.matched.length} matched technical/role terms`,
        },
        {
          key: "domain",
          label: "Domain & role relevance",
          score: domainScore,
          max: 15,
          detail: `${candidateDomain} → ${targetDomain} (${strategy})`,
        },
        {
          key: "experience",
          label: "Experience & seniority fit",
          score: experienceScore,
          max: 15,
          detail:
            jobAnalysis.minimumYears !== null
              ? `${verifiedDomainYears} yrs verified vs ${jobAnalysis.minimumYears}+ yrs requested`
              : `${verifiedDomainYears} yrs domain · ${totalYears} yrs total timeline`,
        },
        {
          key: "keywords",
          label: "Keyword coverage",
          score: keywordScore,
          max: 10,
          detail: `${keywordAnalysis.matched.length}/${keywordAnalysis.matched.length + keywordAnalysis.missing.length} weighted terms present`,
        },
        {
          key: "education",
          label: "Education & credentials",
          score: eduScore,
          max: 5,
          detail: `${eduItems.length} degree(s) · ${certItems.length} credential(s)`,
        },
      ],
      explanation: cappedByMandatoryGaps
        ? `Capped at ${score}/100 because ${missingMandatoryCount} mandatory requirement(s) lack verified resume evidence.`
        : `Weighted across mandatory requirements, preferred skills, domain fit, experience (${verifiedDomainYears} yrs), keywords, and education.`,
    },
    eligibility: {
      status,
      label,
      summary,
      candidateDomain,
      targetDomain,
      verifiedYears: verifiedDomainYears,
      requiredMinYears: jobAnalysis.minimumYears,
      missingMandatoryCount,
      transferableCount,
    },
  };
}

export interface ComputeResumeAnalysisInput {
  resumeId?: string;
  resumeVersion?: number;
  content: TailoredResumeContent;
  templateId: ResumeTemplateId;
  spacingMode: SpacingMode;
  jobDescription?: string | null;
  baselineContent?: TailoredResumeContent | null;
  fitMetrics?: FitMetricsReport | null;
  pdfReport?: PostExportValidationReport | null;
}

export function computeResumeAnalysis(input: ComputeResumeAnalysisInput): ResumeAnalysis {
  const jd = input.jobDescription ?? "";
  const contentFingerprint = fingerprintContent(
    input.content,
    input.templateId,
    input.spacingMode
  );
  const layoutFingerprint = fingerprintLayout(
    input.content,
    input.templateId,
    input.spacingMode
  );
  const jobDescriptionFingerprint = fingerprintJobDescription(jd);

  const existing = extractAnalysisSnapshot(input.content);
  const documentHealth = buildDocumentHealth(
    input.content,
    input.spacingMode,
    input.fitMetrics,
    input.pdfReport,
    existing?.documentHealth
  );

  const atsCompatibility = buildAtsCompatibility(
    input.content,
    input.templateId,
    documentHealth
  );
  const resumeQuality = buildResumeQuality(input.content);
  const { jobMatch, eligibility } = computeJobAndEligibility(
    input.content,
    input.templateId,
    jd,
    input.baselineContent,
    true
  );

  return {
    resumeId: input.resumeId ?? "draft",
    resumeVersion: input.resumeVersion ?? 1,
    contentFingerprint,
    layoutFingerprint,
    jobDescriptionFingerprint,
    analysisEngineVersion: ANALYSIS_ENGINE_VERSION,
    templateVersion: TEMPLATE_VERSION,
    atsCompatibility,
    resumeQuality,
    jobMatch,
    eligibility,
    documentHealth,
    analyzedAt: new Date().toISOString(),
  };
}

export function extractAnalysisSnapshot(
  content?: TailoredResumeContent | null
): ResumeAnalysis | null {
  const raw = content?.analysis_snapshot;
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as Partial<ResumeAnalysis>;
  if (
    candidate.analysisEngineVersion !== ANALYSIS_ENGINE_VERSION ||
    !candidate.atsCompatibility ||
    !candidate.resumeQuality ||
    !candidate.eligibility ||
    !candidate.documentHealth
  ) {
    return null;
  }
  return candidate as ResumeAnalysis;
}

/**
 * Selective invalidation resolver:
 * - Same content + same JD + same engine version -> reuses cached analysis & only overlays fresh runtime documentHealth.
 * - Same content + changed JD -> keeps ATS Compatibility & Resume Quality; recomputes ONLY Job Match + Eligibility.
 * - Content changed -> recomputes full analysis.
 */
export function resolveResumeAnalysis(
  input: ComputeResumeAnalysisInput
): ResumeAnalysis {
  const existing = extractAnalysisSnapshot(input.content);
  if (!existing) {
    return computeResumeAnalysis(input);
  }

  const contentFp = fingerprintContent(
    input.content,
    input.templateId,
    input.spacingMode
  );
  const layoutFp = fingerprintLayout(
    input.content,
    input.templateId,
    input.spacingMode
  );
  const jdFp = fingerprintJobDescription(input.jobDescription);

  const documentHealth = buildDocumentHealth(
    input.content,
    input.spacingMode,
    input.fitMetrics,
    input.pdfReport,
    existing.documentHealth
  );

  if (
    existing.contentFingerprint === contentFp &&
    existing.jobDescriptionFingerprint === jdFp
  ) {
    const clippingChanged =
      documentHealth.clippingRisk !== existing.documentHealth.clippingRisk;
    return {
      ...existing,
      resumeId: input.resumeId ?? existing.resumeId,
      resumeVersion: input.resumeVersion ?? existing.resumeVersion,
      layoutFingerprint: layoutFp,
      atsCompatibility: clippingChanged
        ? buildAtsCompatibility(input.content, input.templateId, documentHealth)
        : existing.atsCompatibility,
      documentHealth,
    };
  }

  if (existing.contentFingerprint === contentFp && existing.jobDescriptionFingerprint !== jdFp) {
    const { jobMatch, eligibility } = computeJobAndEligibility(
      input.content,
      input.templateId,
      input.jobDescription ?? "",
      input.baselineContent,
      true
    );
    return {
      ...existing,
      resumeId: input.resumeId ?? existing.resumeId,
      resumeVersion: input.resumeVersion ?? existing.resumeVersion,
      jobDescriptionFingerprint: jdFp,
      jobMatch,
      eligibility,
      documentHealth,
      analyzedAt: new Date().toISOString(),
    };
  }

  return computeResumeAnalysis(input);
}

export function attachAnalysisSnapshot(
  content: TailoredResumeContent,
  analysis: ResumeAnalysis
): TailoredResumeContent {
  return {
    ...content,
    analysis_snapshot: analysis,
  };
}

/**
 * Computes synchronized DB persistence score + snapshot for save/create/tailor flows.
 */
export function buildSyncedResumePersistencePayload(input: ComputeResumeAnalysisInput) {
  const analysis = resolveResumeAnalysis(input);
  const contentWithSnapshot = attachAnalysisSnapshot(input.content, analysis);
  const persistedAtsScore =
    analysis.jobMatch !== null
      ? analysis.jobMatch.score
      : analysis.atsCompatibility.score;

  return {
    analysis,
    tailoredContent: contentWithSnapshot,
    atsScoreAfter: persistedAtsScore,
  };
}

export interface DashboardCardScoreDisplay {
  kind: "base" | "tailored";
  atsCompatibilityScore: number | null;
  resumeQualityScore: number | null;
  jobMatchScore: number | null;
  missingMandatoryCount: number;
  eligibilityStatus: EligibilityStatusCode;
  statusTag: "analyzed" | "update_needed" | "not_analyzed";
  sortScore: number | null;
}

/**
 * Canonical card metrics used by My Resumes Dashboard — guaranteed identical to Studio.
 * Never returns fabricated 85/98/0 scores for empty or unanalyzed items.
 */
export function resolveDashboardCardScoreDisplay(
  resume: TailoredResume | ResumeListItem
): DashboardCardScoreDisplay {
  const content = resume.tailored_content;
  const fullJobDescription =
    "job_description" in resume && typeof resume.job_description === "string"
      ? resume.job_description
      : "";
  const isTailored = resume.kind === "tailored" || Boolean(resume.job_title?.trim() || fullJobDescription.trim());

  const snapshot =
    ("analysis_snapshot" in resume ? resume.analysis_snapshot : undefined) ??
    extractAnalysisSnapshot(content);
  if (!content && snapshot && (snapshot.analysisEngineVersion!==ANALYSIS_ENGINE_VERSION || snapshot.resumeVersion!==resume.revision)) {
    return {kind:isTailored?'tailored':'base',atsCompatibilityScore:null,resumeQualityScore:null,jobMatchScore:null,missingMandatoryCount:0,eligibilityStatus:'not_evaluated',statusTag:'update_needed',sortScore:null}
  }
  if (snapshot) {
    // Check if snapshot still matches current content & JD (when full content is available)
    const contentCurrent =
      !content ||
      snapshot.contentFingerprint ===
        fingerprintContent(content, resume.template_id, resume.spacing_mode);
    const jdCurrent =
      !fullJobDescription.trim() ||
      snapshot.jobDescriptionFingerprint ===
        fingerprintJobDescription(fullJobDescription);

    if (contentCurrent && jdCurrent) {
      return {
        kind: isTailored ? "tailored" : "base",
        atsCompatibilityScore: snapshot.atsCompatibility.score,
        resumeQualityScore: snapshot.resumeQuality.score,
        jobMatchScore: snapshot.jobMatch?.score ?? null,
        missingMandatoryCount: snapshot.eligibility.missingMandatoryCount,
        eligibilityStatus: snapshot.eligibility.status,
        statusTag:
          isTailored && snapshot.jobMatch === null && !fullJobDescription.trim()
            ? "analyzed"
            : snapshot.atsCompatibility.hasMinimumContent
              ? "analyzed"
              : "not_analyzed",
        sortScore: snapshot.atsCompatibility.score ?? snapshot.jobMatch?.score ?? null,
      };
    }

    // Recompute deterministically if content/JD evolved
    if (content) {
      const fresh = resolveResumeAnalysis({
        resumeId: resume.id,
        resumeVersion: resume.revision,
        content,
        templateId: resume.template_id,
        spacingMode: resume.spacing_mode,
        jobDescription: fullJobDescription,
      });
      return {
        kind: isTailored ? "tailored" : "base",
        atsCompatibilityScore: fresh.atsCompatibility.score,
        resumeQualityScore: fresh.resumeQuality.score,
        jobMatchScore: fresh.jobMatch?.score ?? null,
        missingMandatoryCount: fresh.eligibility.missingMandatoryCount,
        eligibilityStatus: fresh.eligibility.status,
        statusTag: fresh.atsCompatibility.hasMinimumContent ? "analyzed" : "not_analyzed",
        sortScore: fresh.atsCompatibility.score ?? fresh.jobMatch?.score ?? null,
      };
    }
  }

  // Fallback when summary projection only includes `tailored_content` (no snapshot yet)
  if (content) {
    const visible = collectVisibleData(content);
    if (!visible.hasMinimumContent) {
      return {
        kind: isTailored ? "tailored" : "base",
        atsCompatibilityScore: null,
        resumeQualityScore: null,
        jobMatchScore: null,
        missingMandatoryCount: 0,
        eligibilityStatus: "not_evaluated",
        statusTag: "not_analyzed",
        sortScore: null,
      };
    }

    const computed = computeResumeAnalysis({
      resumeId: resume.id,
      resumeVersion: resume.revision,
      content,
      templateId: resume.template_id,
      spacingMode: resume.spacing_mode,
      jobDescription: fullJobDescription,
    });

    const atsScore = computed.atsCompatibility.score;

    const jobMatchScore = computed.jobMatch?.score ?? null;

    return {
      kind: isTailored ? "tailored" : "base",
      atsCompatibilityScore: atsScore,
      resumeQualityScore: computed.resumeQuality.score,
      jobMatchScore,
      missingMandatoryCount: computed.eligibility.missingMandatoryCount,
      eligibilityStatus: computed.eligibility.status,
      statusTag:
        isTailored && !fullJobDescription.trim() && computed.jobMatch === null
          ? "update_needed"
          : "analyzed",
      sortScore: atsScore ?? jobMatchScore ?? null,
    };
  }

  // Never silently surface legacy `ats_score_after` when no current valid snapshot exists.
  // Historical DB column remains untouched for provenance.
  return {
    kind: isTailored ? "tailored" : "base",
    atsCompatibilityScore: null,
    resumeQualityScore: null,
    jobMatchScore: null,
    missingMandatoryCount: 0,
    eligibilityStatus: "not_evaluated",
    statusTag: "not_analyzed",
    sortScore: null,
  };
}
