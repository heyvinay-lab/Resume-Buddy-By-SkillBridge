import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import { ENTRY_SECTIONS, type EntrySection } from "@/lib/resume/document";
import type { ResumeTemplateId, TailoredResumeContent } from "@/types/resume";

const weights = {
  keywords: 35,
  relevance: 25,
  completeness: 20,
  format: 10,
  readability: 10,
} as const;

const stopWords = new Set((
  "about across after also an and another are basic be been being but by can candidate company could day " +
  "demonstrated description desired development each employer equal excellent exceptional experience experienced " +
  "for from good great have having help how ideal in including into is it its job least level looking make may " +
  "more most must need needed new of on one opportunities opportunity or other our out over preferred provide " +
  "qualified qualifications related relevant required requirements responsibilities role skills someone strong " +
  "support team teams than that the their them these they this those through time to under use using very " +
  "want we well what when which who will with work working would years you your ability able"
).split(" "));

export function terms(text: string): string[] {
  return (text.normalize("NFKC").toLowerCase().match(/[a-z0-9]+(?:[.-][a-z0-9]+)*(?:\+\+|#)?/g) ?? [])
    .filter((term) => /[a-z]/.test(term));
}

function requirementLines(job: string): string[][] {
  return job
    .split(/\n+|;|\.\s+/)
    .map((line) => [
      ...new Set(
        terms(line).filter((term) => term.length >= 2 && !stopWords.has(term))
      ),
    ])
    .filter((line) => line.length >= 2 && line.length <= 45)
    .slice(0, 36);
}

function documentText(content: TailoredResumeContent) {
  const hidden = new Set(content.layout?.hidden_sections ?? []);
  const entries = (Object.keys(ENTRY_SECTIONS) as EntrySection[]).flatMap(
    (key) =>
      hidden.has(key)
        ? []
        : (content[key] ?? []).filter(
            (entry) =>
              entry.metadata.visible !== false &&
              (entry.title ||
                entry.bullets.some(Boolean) ||
                entry.tags.some(Boolean))
          )
  );
  const custom = (content.custom_sections ?? []).filter(
    (section) => !hidden.has(section.id)
  );
  const paragraphs = [
    ...(hidden.has("summary") ? [] : [content.summary]),
    ...entries.flatMap((entry) => entry.bullets),
    ...custom.flatMap((section) =>
      section.entries.map((item) => item.description)
    ),
  ].filter((paragraph) => paragraph.trim());
  const text = [
    ...paragraphs,
    ...entries.flatMap((entry) => [
      entry.title,
      entry.subtitle ?? "",
      ...entry.tags,
    ]),
    ...custom.flatMap((section) => section.entries.map((item) => item.title)),
    ...(hidden.has("languages")
      ? []
      : content.languages.map((entry) => entry.name)),
  ].join("\n");
  return { entries, paragraphs, text, hidden };
}

export function analyzeResume(
  content: TailoredResumeContent,
  template: ResumeTemplateId,
  jobDescription = ""
) {
  const { entries, paragraphs, text, hidden } = documentText(content);
  const documentTerms = new Set(terms(text));
  const requirements = requirementLines(jobDescription);
  const frequencies = new Map<string, number>();
  for (const requirement of requirements) {
    for (const term of requirement) {
      frequencies.set(term, (frequencies.get(term) ?? 0) + 1);
    }
  }

  const keywords = [...frequencies]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 24)
    .map(([term]) => term);
  const matched = keywords.filter((term) => documentTerms.has(term));
  const missing = keywords.filter((term) => !documentTerms.has(term));
  const relevant = requirements.filter(
    (line) =>
      line.filter((term) => documentTerms.has(term)).length >=
      Math.ceil(line.length / 2)
  ).length;

  const templateSpec = TEMPLATE_REGISTRY.find((spec) => spec.id === template);
  const isSingleColumn = templateSpec?.atsTier === "ats-first";

  const checks = [
    [Boolean(content.contact.full_name.trim()), "Add your name."],
    [
      Boolean(content.contact.email?.trim() || content.contact.phone?.trim()),
      "Add a way for recruiters to contact you.",
    ],
    [
      Boolean(!hidden.has("summary") && content.summary.trim()),
      "Add a brief professional summary.",
    ],
    [
      entries.some(
        (entry) =>
          entry.item_type === "experience" ||
          entry.item_type === "project" ||
          entry.item_type === "volunteer"
      ),
      "Add experience, projects, or volunteering.",
    ],
    [
      entries.some(
        (entry) =>
          entry.item_type === "education" || entry.item_type === "certification"
      ),
      "Add education or relevant credentials.",
    ],
    [
      entries.some(
        (entry) => entry.item_type === "skill" && entry.tags.some(Boolean)
      ),
      "List the skills you can substantiate.",
    ],
  ] as const;

  const formatChecks = [
    [
      isSingleColumn,
      "Try a single-column template when an employer specifies ATS-friendly formatting.",
    ],
    [(content.layout?.font_size ?? 10) >= 10, "Use text at least 10 pt for readability."],
    [Boolean(entries.length || paragraphs.length), "Add selectable resume text to the page."],
  ] as const;

  const measures = paragraphs.map((paragraph) => terms(paragraph).length);
  const concise = measures.filter((count) => count <= 38).length;
  const ratio = (passed: number, total: number) => (total ? passed / total : 0);

  const dimensions = {
    keywords: Math.round(
      weights.keywords * ratio(matched.length, keywords.length)
    ),
    relevance: Math.round(
      weights.relevance * ratio(relevant, requirements.length)
    ),
    completeness: Math.round(
      weights.completeness *
        ratio(checks.filter(([value]) => value).length, checks.length)
    ),
    format: Math.round(
      weights.format *
        ratio(formatChecks.filter(([value]) => value).length, formatChecks.length)
    ),
    readability: Math.round(
      weights.readability * ratio(concise, paragraphs.length)
    ),
  };

  const hasJob = Boolean(jobDescription.trim() && requirements.length);
  const max = hasJob ? 100 : 40;
  const score = Math.round(
    (Object.values(dimensions).reduce((sum, value) => sum + value, 0) / max) *
      100
  );

  // Strict separation: Document compatibility never depends on missing JD keywords.
  const docPoints =
    dimensions.completeness + dimensions.format + dimensions.readability;
  const documentScore = Math.round((docPoints / 40) * 100);
  const jobPoints = dimensions.keywords + dimensions.relevance;
  const jobScore = hasJob ? Math.round((jobPoints / 60) * 100) : null;

  const suggestions = [...checks, ...formatChecks]
    .filter(([value]) => !value)
    .map(([, message]) => message as string);
  if (concise !== measures.length) {
    suggestions.push("Break long paragraphs or bullets into shorter statements.");
  }
  if (hasJob && missing.length) {
    suggestions.push("Address missing terms only where your experience supports them.");
  }

  return {
    score,
    hasJob,
    dimensions,
    weights,
    matched,
    missing,
    relevant,
    requirements: requirements.length,
    suggestions,
    documentCompatibility: {
      estimatedCompatibility: documentScore,
      badgeLabel: "Estimated parsing compatibility" as const,
      templateTier: templateSpec?.atsTier ?? "ats-first",
      readingOrderLabel: isSingleColumn
        ? "Single-column linear flow"
        : "Two-column layout (Left -> Right DOM order)",
      completenessScore: dimensions.completeness,
      completenessMax: weights.completeness,
      formatScore: dimensions.format,
      formatMax: weights.format,
      contentQualityScore: dimensions.readability,
      contentQualityMax: weights.readability,
      explanation: isSingleColumn
        ? "Calculated strictly from visible sections, readable typography (>=10pt), concise statements, and single-column linear structure — unaffected by job keywords."
        : "Calculated strictly from visible sections, readable typography, concise statements, and column layout — unaffected by job keywords. Use a single-column template for strict legacy ATS portals.",
      limitations: [
        "Template compatibility checks layout and visible fields only; missing job skills never penalize this metric.",
        "Upload an exported PDF below to verify extracted text, links, and reading order against the actual file.",
      ],
    },
    jobRelevance: {
      hasJob,
      estimatedRelevance: jobScore,
      keywordsScore: dimensions.keywords,
      keywordsMax: weights.keywords,
      relevanceScore: dimensions.relevance,
      relevanceMax: weights.relevance,
      matched,
      missing,
      relevant,
      requirements: requirements.length,
      explanation: hasJob
        ? `Matches ${matched.length}/${keywords.length} weighted terms and ${relevant}/${requirements.length} requirement lines strictly from visible truthful candidate evidence.`
        : "Paste a job description to compare truthful candidate evidence against role requirements.",
    },
  };
}
