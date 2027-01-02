import { supportedWording } from "@/lib/ai/grounding";
import { ENTRY_SECTIONS, type EntrySection } from "@/lib/resume/document";
import type { DiffItem, DiffSection, TailoredResumeContent } from "@/types/resume";

export type AssistGoal = "impact" | "concise" | "tailor";
export type AssistScope = "all" | "summary" | "projects";

export interface AssistSourceItem {
  section: DiffSection;
  id: string | null;
  bullet: number | null;
  text: string;
  entryTitle: string | null;
  entrySubtitle: string | null;
  bulletCount: number;
  charCount: number;
  wordCount: number;
}

export interface ConciseImpactSummary {
  wordsSaved: number;
  charsSaved: number;
  removedCount: number;
  shortenedCount: number;
}

export function countWords(text: string): number {
  const matches = text.trim().match(/\S+/g);
  return matches ? matches.length : 0;
}

function normalizeForCompare(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * Collects visible resume summary and bullet items formatted for AI review.
 * Under `concise` mode, expands the pool and sorts verbose/dense entries first so
 * lower Projects, Education, and Achievements are included rather than truncated.
 */
export function collectAssistSources(
  content: TailoredResumeContent,
  scope: AssistScope,
  goal: AssistGoal
): { sources: AssistSourceItem[]; totalWords: number } {
  const hidden = new Set(content.layout?.hidden_sections ?? []);
  const collected: AssistSourceItem[] = [];
  let totalWords = 0;

  if (content.summary.trim() && !hidden.has("summary")) {
    totalWords += countWords(content.summary);
  }

  for (const key of Object.keys(ENTRY_SECTIONS) as EntrySection[]) {
    if (hidden.has(key)) continue;
    for (const item of content[key] ?? []) {
      if (item.metadata.visible === false) continue;
      for (const b of item.bullets) {
        if (b.trim()) totalWords += countWords(b);
      }
    }
  }

  if ((scope === "all" || scope === "summary") && !hidden.has("summary") && content.summary.trim()) {
    collected.push({
      section: "summary",
      id: null,
      bullet: null,
      text: content.summary.trim(),
      entryTitle: "Professional Summary",
      entrySubtitle: null,
      bulletCount: 1,
      charCount: content.summary.trim().length,
      wordCount: countWords(content.summary),
    });
  }

  if (scope === "all" || scope === "projects") {
    for (const key of Object.keys(ENTRY_SECTIONS) as EntrySection[]) {
      if (hidden.has(key)) continue;
      if (scope === "projects" && key !== "projects") continue;
      const section = ENTRY_SECTIONS[key][1];
      for (const item of content[key] ?? []) {
        if (item.metadata.visible === false) continue;
        const visibleBullets = item.bullets.filter((b) => b.trim().length > 0);
        item.bullets.forEach((rawText, bullet) => {
          const text = rawText.trim();
          if (!text) return;
          collected.push({
            section,
            id: item.id,
            bullet,
            text,
            entryTitle: item.title || null,
            entrySubtitle: item.subtitle ?? null,
            bulletCount: visibleBullets.length,
            charCount: text.length,
            wordCount: countWords(text),
          });
        });
      }
    }
  }

  const limit = goal === "concise" ? 45 : 30;
  if (goal === "concise" && collected.length > limit) {
    // Keep summary first, then prioritize longest bullets and redundant/tail items
    const summaryItem = collected.find((s) => s.section === "summary");
    const rest = collected
      .filter((s) => s.section !== "summary")
      .sort((a, b) => b.charCount - a.charCount);
    const prioritized = summaryItem ? [summaryItem, ...rest] : rest;
    return { sources: prioritized.slice(0, limit), totalWords };
  }

  return { sources: collected.slice(0, limit), totalWords };
}

/**
 * Rejects cosmetic casing/punctuation edits or non-tightening rewrites under `Cut to 1 page`.
 */
export function isMeaningfulConciseRewrite(
  original: string,
  suggested: string
): boolean {
  const orig = original.trim();
  const next = suggested.trim();
  if (!orig || !next) return false;

  if (normalizeForCompare(orig) === normalizeForCompare(next)) {
    return false;
  }

  const origWords = countWords(orig);
  const nextWords = countWords(next);
  if (nextWords > origWords) {
    return false;
  }

  const charSaved = orig.length - next.length;
  const wordSaved = origWords - nextWords;

  if (orig.length <= 55) {
    return charSaved >= 8 && wordSaved >= 1;
  }

  return (
    (next.length <= Math.floor(orig.length * 0.86) && wordSaved >= 2) ||
    (charSaved >= 16 && wordSaved >= 3)
  );
}

/**
 * Detects Education/Certification/Achievement bullets that simply repeat GPA/cohort/date/title
 * already displayed directly in the entry header/subtitle.
 */
export function detectRedundantHeaderBullet(source: AssistSourceItem): string | null {
  if (source.section !== "education" && source.section !== "achievement" && source.section !== "certification") {
    return null;
  }
  const bulletLower = source.text.toLowerCase();
  const headerText = `${source.entryTitle ?? ""} ${source.entrySubtitle ?? ""}`.trim();
  if (!headerText) return null;

  const headerNorm = normalizeForCompare(headerText);
  const bulletNorm = normalizeForCompare(source.text);
  const headerNums: string[] = headerText.match(/\d+(?:\.\d+)?/g) ?? [];
  const bulletNums: string[] = source.text.match(/\d+(?:\.\d+)?/g) ?? [];

  if (
    source.section === "education" &&
    /\b(?:cgpa|gpa|grade|cohort|percentage|percent)\b/i.test(bulletLower) &&
    headerNums.length > 0 &&
    bulletNums.some((n) => headerNums.includes(n))
  ) {
    // Allow keeping only if it lists genuine distinct coursework beyond the grade prefix
    const withoutCourseworkLabel = source.text
      .replace(/^relevant coursework\s*:\s*/i, "")
      .replace(/\b(?:cgpa|gpa|grade|score)\b\s*:?\s*/gi, "")
      .replace(/\([^)]*\)/g, "")
      .replace(/\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?/g, "")
      .replace(/[^\p{L}]+/gu, " ")
      .trim();
    if (countWords(withoutCourseworkLabel) <= 3 || headerNorm.includes(bulletNorm)) {
      return "Removes Education bullet that duplicates the CGPA/cohort already shown above.";
    }
  }

  return null;
}

const VERBOSE_PREFIX_TRIMS: ReadonlyArray<readonly [RegExp, string]> = [
  [/^responsible for (?:designing|building|developing|implementing|managing|creating)\b/i, ""],
  [/^(?:designed|engineered|architected|created) and (?:developed|built|implemented) (?:an?|the)\s+/i, "Built "],
  [/^worked (?:closely )?on\s+/i, "Built "],
];

/**
 * Deterministic safety-net condensation when the LLM skips bloated filler bullets/summary
 * during a 1-page cut request. Strictly grounded and preserves all technologies and metrics.
 */
export function condenseVerboseFallback(source: AssistSourceItem): string | null {
  const orig = source.text.trim();
  if (orig.length < 115) return null;

  let candidate = orig
    .replace(/\b(?:offline,\s*privacy-first|comprehensive|end-to-end|seamless|scalable|robust)\s+/gi, "")
    .replace(/\s*,?\s*(?:in order to|so that (?:users|teams) can)\b[^.]+$/i, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  for (const [pattern, replacement] of VERBOSE_PREFIX_TRIMS) {
    if (pattern.test(candidate)) {
      const replaced = candidate.replace(pattern, replacement).trim();
      if (replaced.length >= 24) {
        candidate = replaced.charAt(0).toUpperCase() + replaced.slice(1);
        break;
      }
    }
  }

  if (
    isMeaningfulConciseRewrite(orig, candidate) &&
    supportedWording(orig, candidate, "", { mode: "concise" })
  ) {
    return candidate;
  }

  return null;
}

export function summarizeConciseImpact(proposals: readonly DiffItem[]): ConciseImpactSummary {
  let wordsSaved = 0;
  let charsSaved = 0;
  let removedCount = 0;
  let shortenedCount = 0;

  for (const diff of proposals) {
    if (diff.status === "rejected") continue;
    const orig = diff.original_text.trim();
    const target =
      diff.status === "edited"
        ? (diff.edited_text ?? diff.suggested_text).trim()
        : diff.suggested_text.trim();

    if (!orig) continue;
    if (!target) {
      removedCount += 1;
      wordsSaved += countWords(orig);
      charsSaved += orig.length;
    } else if (target.length < orig.length) {
      shortenedCount += 1;
      wordsSaved += Math.max(0, countWords(orig) - countWords(target));
      charsSaved += Math.max(0, orig.length - target.length);
    }
  }

  return { wordsSaved, charsSaved, removedCount, shortenedCount };
}
