import { areTextsEffectivelyEqual } from "@/features/onboarding/services/textDiff";
import type {
  JobAnalysis,
  TailoringChange,
} from "@/features/tailoring/schemas";
import type { TailoredResumeContent } from "@/types/resume";

export interface MeaningfulChangeReport {
  hasMeaningfulChange: boolean;
  score: number;
  summaryChanged: boolean;
  bulletRewriteCount: number;
  skillReorderedCount: number;
  skillReclassifiedCount: number;
  sectionReorderedCount: number;
  excludedItemCount: number;
  includedItemCount: number;
  keywordStuffingDetected: boolean;
  noOpReasons: string[];
}

function estimateContentLength(content: TailoredResumeContent): number {
  return [
    content.summary,
    ...content.experience.flatMap((e) => [e.title, ...e.bullets]),
    ...content.projects.flatMap((p) => [p.title, ...p.bullets]),
    ...content.skills.flatMap((s) => [s.title, ...s.tags]),
  ]
    .join(" ")
    .trim().length;
}

function detectKeywordStuffing(
  content: TailoredResumeContent,
  jobAnalysis: JobAnalysis
): boolean {
  const summaryLower = content.summary.toLowerCase();
  const terms = [...jobAnalysis.mandatorySkills, ...jobAnalysis.toolsAndSoftware]
    .map((t) => t.toLowerCase())
    .filter((t) => t.length >= 3);
  for (const term of terms) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const count = (summaryLower.match(new RegExp(`\\b${escaped}\\b`, "gi")) ?? []).length;
    if (count >= 4) return true;
  }

  // Also catch arbitrary repeated non-stopword tokens (e.g., "Python Python Python Python")
  const tokens = summaryLower.match(/[a-z][a-z0-9+#.-]{2,}/g) ?? [];
  const tokenCounts = new Map<string, number>();
  const summaryStopwords = new Set([
    "and",
    "the",
    "for",
    "with",
    "from",
    "that",
    "this",
    "into",
    "over",
    "across",
    "using",
    "built",
    "developed",
    "engineered",
    "software",
    "engineering",
    "experience",
    "web",
    "app",
    "apps",
  ]);
  for (const token of tokens) {
    if (summaryStopwords.has(token)) continue;
    const next = (tokenCounts.get(token) ?? 0) + 1;
    if (next >= 4) return true;
    tokenCounts.set(token, next);
  }
  return false;
}

/**
 * Evaluates whether tailored changes provide genuine relevance, clarity, or
 * structural improvement rather than whitespace tweaks, punctuation edits, or
 * meaningless synonym swaps.
 */
export function evaluateMeaningfulChanges(params: {
  originalContent: TailoredResumeContent;
  proposedContent: TailoredResumeContent;
  changes: TailoringChange[];
  jobAnalysis: JobAnalysis;
}): MeaningfulChangeReport {
  const { originalContent, proposedContent, changes, jobAnalysis } = params;

  const activeChanges = changes.filter((c) => c.status !== "rejected");
  const summaryChanged =
    Boolean(proposedContent.summary.trim()) &&
    !areTextsEffectivelyEqual(originalContent.summary, proposedContent.summary);

  const bulletRewrites = activeChanges.filter(
    (c) =>
      c.action === "rewrite" &&
      c.section !== "summary" &&
      c.originalText &&
      c.proposedText &&
      !areTextsEffectivelyEqual(c.originalText, c.originalText === c.proposedText ? "" : c.proposedText)
  );
  // Check trivial single-punctuation or 1-word synonym flips without substance shift
  const realBulletRewrites = bulletRewrites.filter((c) => {
    const a = (c.originalText ?? "").toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
    const b = (c.proposedText ?? "").toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
    return a !== b && Math.abs(b.length - a.length) + countTokenDelta(a, b) >= 2;
  });

  const skillReorderedCount = activeChanges.filter(
    (c) => c.section === "skill" && c.action === "reorder"
  ).length;
  const skillReclassifiedCount = activeChanges.filter(
    (c) => c.section === "skill" && c.action === "reclassify"
  ).length;
  const sectionReorderedCount = activeChanges.filter(
    (c) => c.section !== "skill" && c.action === "reorder"
  ).length;
  const excludedItemCount = activeChanges.filter((c) => c.action === "exclude").length;
  const includedItemCount = activeChanges.filter((c) => c.action === "include").length;

  const origLen = estimateContentLength(originalContent);
  const propLen = estimateContentLength(proposedContent);
  const bloatedWithoutBenefit =
    propLen > origLen + 450 &&
    realBulletRewrites.length === 0 &&
    skillReorderedCount === 0 &&
    excludedItemCount === 0;

  const keywordStuffingDetected = detectKeywordStuffing(proposedContent, jobAnalysis);
  const noOpReasons: string[] = [];

  if (!summaryChanged) noOpReasons.push("Professional summary matches original wording.");
  if (realBulletRewrites.length === 0) noOpReasons.push("No substantive bullet rewrites.");
  if (
    skillReorderedCount === 0 &&
    skillReclassifiedCount === 0 &&
    sectionReorderedCount === 0 &&
    excludedItemCount === 0 &&
    includedItemCount === 0
  ) {
    noOpReasons.push("No item reordering, skill cleanup, or section refinement occurred.");
  }
  if (bloatedWithoutBenefit) {
    noOpReasons.push("Tailored text expanded length unnecessarily without improving evidence relevance.");
  }
  if (keywordStuffingDetected) {
    noOpReasons.push("Excessive keyword repetition detected in summary.");
  }

  const score =
    (summaryChanged ? 30 : 0) +
    realBulletRewrites.length * 15 +
    skillReorderedCount * 10 +
    skillReclassifiedCount * 15 +
    sectionReorderedCount * 12 +
    excludedItemCount * 12 +
    includedItemCount * 12 -
    (keywordStuffingDetected ? 40 : 0);

  const hasMeaningfulChange =
    !keywordStuffingDetected &&
    !bloatedWithoutBenefit &&
    (summaryChanged ||
      realBulletRewrites.length > 0 ||
      skillReorderedCount > 0 ||
      skillReclassifiedCount > 0 ||
      sectionReorderedCount > 0 ||
      excludedItemCount > 0 ||
      includedItemCount > 0);

  return {
    hasMeaningfulChange,
    score: Math.max(0, score),
    summaryChanged,
    bulletRewriteCount: realBulletRewrites.length,
    skillReorderedCount,
    skillReclassifiedCount,
    sectionReorderedCount,
    excludedItemCount,
    includedItemCount,
    keywordStuffingDetected,
    noOpReasons,
  };
}

function countTokenDelta(a: string, b: string): number {
  const aSet = new Set(a.split(/\s+/).filter(Boolean));
  const bSet = new Set(b.split(/\s+/).filter(Boolean));
  let diff = 0;
  for (const w of aSet) if (!bSet.has(w)) diff += 1;
  for (const w of bSet) if (!aSet.has(w)) diff += 1;
  return diff;
}
