import type {
  JobAnalysis,
  TailoringChange,
  TailoringStrategy,
} from "@/features/tailoring/schemas";
import type { MasterBankItem, TailoredResumeContent } from "@/types/resume";

const METHODOLOGY_SKILLS = new Set([
  "agile",
  "agile methodologies",
  "scrum",
  "kanban",
  "waterfall",
  "sdlc",
  "ci/cd",
  "tdd",
  "bdd",
  "devops",
]);

const TRANSFERABLE_TOOL_HINTS = new Set([
  "sql",
  "excel",
  "ms office",
  "crm",
  "zendesk",
  "salesforce",
  "freshdesk",
  "jira",
  "git",
  "github",
  "linux",
  "automation",
  "documentation",
  "rest apis",
]);

function isProgrammingLanguageGroup(title: string): boolean {
  return /\b(?:programming\s*languages?|coding\s*languages?)\b/i.test(title.trim());
}

function isHeavyMlCategoryOrTag(text: string): boolean {
  return /\b(?:pytorch|tensorflow|cuda|transformers|langchain|deep\s+learning|computer\s+vision|llm|neural|huggingface|onnx|machine\s+learning)\b/i.test(
    text
  );
}

function scoreItemRelevanceForJob(
  item: MasterBankItem,
  jobAnalysis: JobAnalysis,
  strategy: TailoringStrategy
): number {
  const haystack = `${item.title} ${item.subtitle ?? ""} ${item.bullets.join(" ")} ${item.tags.join(" ")}`.toLowerCase();
  const jdTokens = new Set(
    [
      ...jobAnalysis.mandatorySkills,
      ...jobAnalysis.preferredSkills,
      ...jobAnalysis.toolsAndSoftware,
      ...jobAnalysis.responsibilities.flatMap((r) => r.split(/\s+/)),
      ...jobAnalysis.requirements.flatMap((r) => r.requirement.split(/\s+/)),
    ]
      .map((s) => s.toLowerCase().replace(/[^a-z0-9+#.-]/g, ""))
      .filter((s) => s.length >= 3)
  );

  let score = 0;
  for (const tok of jdTokens) {
    if (haystack.includes(tok)) score += 3;
  }

  // Reward transferable operational signals on BPO / PM / Support roles
  if (strategy === "mismatch" || strategy === "transferable") {
    if (/\b(?:us|client|stakeholder|support|troubleshoot|resolved|record|sop|runbook|communication|documentation|automation)\b/i.test(haystack)) {
      score += 8;
    }
    if (
      /voice|bpo|support/i.test(jobAnalysis.department ?? "") &&
      isHeavyMlCategoryOrTag(haystack)
    ) {
      score -= 10;
    }
  }

  return score;
}

/**
 * Deterministically fixes skill misclassifications (e.g. moving "Agile Methodologies"
 * out of "Programming Languages"), prioritizes skills/entries by job relevance,
 * removes duplicate bullets, and computes item-level include/exclude/reorder/reclassify
 * TailoringChanges without mutating the source objects.
 */
export function optimizeSkillsAndEntryOrdering(params: {
  sourceContent: TailoredResumeContent;
  selectedBySection: {
    experience?: MasterBankItem[];
    projects?: MasterBankItem[];
    skills?: MasterBankItem[];
    certifications?: MasterBankItem[];
    achievements?: MasterBankItem[];
  };
  aiSkillOrders: Array<{ source_item_id: string; prioritized_tags: string[] }>;
  jobAnalysis: JobAnalysis;
  strategy: TailoringStrategy;
  excludedIds?: Set<string>;
  userId: string;
  maxBulletsPerItem?: number;
}): {
  content: TailoredResumeContent;
  changes: TailoringChange[];
} {
  const {
    sourceContent,
    selectedBySection,
    aiSkillOrders,
    jobAnalysis,
    strategy,
    excludedIds = new Set<string>(),
    userId,
    maxBulletsPerItem,
  } = params;

  const next = structuredClone(sourceContent);
  const changes: TailoringChange[] = [];
  const jdTermSet = new Set(
    [
      ...jobAnalysis.mandatorySkills,
      ...jobAnalysis.preferredSkills,
      ...jobAnalysis.toolsAndSoftware,
    ].map((s) => s.toLowerCase())
  );

  // 1. Clean & Reclassify Skill Groups (e.g. Agile Methodologies never stays inside Programming Languages)
  const sourceSkills = structuredClone(
    (selectedBySection.skills?.length ? selectedBySection.skills : next.skills).filter(
      (s) => !excludedIds.has(s.id) && s.metadata?.visible !== false
    )
  );
  const extractedMethodologies: string[] = [];
  const orderById = new Map(aiSkillOrders.map((o) => [o.source_item_id, o.prioritized_tags]));

  const cleanedSkills: MasterBankItem[] = [];
  for (const cat of sourceSkills) {
    let tags = cat.tags.map((t) => t.trim()).filter(Boolean);

    if (isProgrammingLanguageGroup(cat.title)) {
      const miscat = tags.filter((t) => METHODOLOGY_SKILLS.has(t.toLowerCase()));
      if (miscat.length > 0) {
        tags = tags.filter((t) => !METHODOLOGY_SKILLS.has(t.toLowerCase()));
        extractedMethodologies.push(...miscat);
        changes.push({
          id: `reclassify-skill-${cat.id}`,
          section: "skill",
          entryId: cat.id,
          bulletIndex: null,
          action: "reclassify",
          originalText: `${cat.title}: ${cat.tags.join(", ")}`,
          proposedText: `${cat.title}: ${tags.join(", ")} (Moved ${miscat.join(", ")} -> Methodologies)`,
          matchedKeywords: [],
          evidenceIds: [`ev-${cat.id}`],
          requirementIds: [],
          reason: `Reclassified non-language skill(s) (${miscat.join(", ")}) out of "${cat.title}" into "Methodologies".`,
          status: "accepted",
        });
      }
    }

    // Apply AI-requested tag order while preserving verified original tags ONLY (no invented tags!)
    const requestedOrder = orderById.get(cat.id);
    const reorderedTags: string[] = [];
    const seenTags = new Set<string>();
    const lookup = new Map(tags.map((t) => [t.toLowerCase(), t]));

    if (requestedOrder?.length) {
      for (const reqTag of requestedOrder) {
        const canonical = lookup.get(reqTag.toLowerCase());
        if (canonical && !seenTags.has(canonical)) {
          seenTags.add(canonical);
          reorderedTags.push(canonical);
        }
      }
    }

    // Also sort remaining tags deterministically by direct JD match / transferable relevance
    const remaining = tags.filter((t) => !seenTags.has(t));
    remaining.sort((a, b) => {
      const aMatch = jdTermSet.has(a.toLowerCase()) ? 2 : TRANSFERABLE_TOOL_HINTS.has(a.toLowerCase()) ? 1 : 0;
      const bMatch = jdTermSet.has(b.toLowerCase()) ? 2 : TRANSFERABLE_TOOL_HINTS.has(b.toLowerCase()) ? 1 : 0;
      return bMatch - aMatch;
    });
    const finalTags = [...reorderedTags, ...remaining];

    if (finalTags.join("|") !== tags.join("|") && finalTags.length > 0) {
      changes.push({
        id: `reorder-skill-tags-${cat.id}`,
        section: "skill",
        entryId: cat.id,
        bulletIndex: null,
        action: "reorder",
        originalText: `${cat.title}: ${tags.join(", ")}`,
        proposedText: `${cat.title}: ${finalTags.join(", ")}`,
        matchedKeywords: finalTags.filter((t) => jdTermSet.has(t.toLowerCase())),
        evidenceIds: [`ev-${cat.id}`],
        requirementIds: [],
        reason: `Prioritized job-relevant skills first within "${cat.title}".`,
        status: "accepted",
      });
    }

    if (finalTags.length > 0 || cat.bullets.length > 0) {
      cleanedSkills.push({ ...cat, tags: finalTags });
    }
  }

  // Attach extracted Methodologies into existing Methodologies group or a new verified group
  if (extractedMethodologies.length > 0) {
    const existingMethod = cleanedSkills.find((s) =>
      /\bmethodolog/i.test(s.title)
    );
    const uniqueMethod = [...new Set(extractedMethodologies)];
    if (existingMethod) {
      const existingLower = new Set(existingMethod.tags.map((t) => t.toLowerCase()));
      for (const m of uniqueMethod) {
        if (!existingLower.has(m.toLowerCase())) {
          existingMethod.tags.push(m);
        }
      }
    } else {
      cleanedSkills.push({
        id: `reclassified-methodologies-${userId.slice(0, 8)}`,
        user_id: userId,
        item_type: "skill",
        title: "Methodologies",
        subtitle: null,
        location: null,
        start_date: null,
        end_date: null,
        is_current: false,
        bullets: [],
        tags: uniqueMethod,
        metadata: {},
        sort_order: cleanedSkills.length,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    }
  }

  // Reorder skill categories themselves by relevance (and de-prioritize / exclude off-domain heavy ML blocks on non-tech domain mismatch)
  const originalSkillCatIds = sourceSkills.map((s) => s.id);
  const scoredSkills = cleanedSkills.map((s) => ({
    item: s,
    score: scoreItemRelevanceForJob(s, jobAnalysis, strategy),
  }));
  scoredSkills.sort((a, b) => b.score - a.score);

  const finalSkills: MasterBankItem[] = [];
  for (const { item, score } of scoredSkills) {
    const isVoiceMismatch =
      strategy === "mismatch" &&
      /voice|bpo|support/i.test(jobAnalysis.department ?? "") &&
      score < 0 &&
      isHeavyMlCategoryOrTag(`${item.title} ${item.tags.join(" ")}`) &&
      cleanedSkills.length > 1;
    if (isVoiceMismatch) {
      changes.push({
        id: `exclude-skill-${item.id}`,
        section: "skill",
        entryId: item.id,
        bulletIndex: null,
        action: "exclude",
        originalText: `${item.title}: ${item.tags.join(", ")}`,
        proposedText: "Excluded off-domain technical framework group from active tailored view",
        matchedKeywords: [],
        evidenceIds: [`ev-${item.id}`],
        requirementIds: [],
        reason: `De-emphasized "${item.title}" because it is unrelated to ${jobAnalysis.department ?? "target role"} and adds visual clutter.`,
        status: "accepted",
      });
      continue;
    }
    finalSkills.push(item);
  }

  if (
    finalSkills.length > 1 &&
    finalSkills.map((s) => s.id).join(",") !== originalSkillCatIds.join(",")
  ) {
    changes.push({
      id: "reorder-skill-categories",
      section: "skill",
      entryId: null,
      bulletIndex: null,
      action: "reorder",
      originalText: sourceSkills.map((s) => s.title).join(" → "),
      proposedText: finalSkills.map((s) => s.title).join(" → "),
      matchedKeywords: [],
      evidenceIds: finalSkills.map((s) => `ev-${s.id}`),
      requirementIds: [],
      reason: "Reordered skill categories so target-relevant competencies appear first.",
      status: "accepted",
    });
  }

  next.skills = (finalSkills.length > 0 ? finalSkills : cleanedSkills).map((s, idx) => ({
    ...s,
    sort_order: idx,
  }));

  // 2. Respect AI selection & rank projects/experience cleanly WITHOUT blindly re-appending excluded noise!
  const applySectionSelection = (
    key: "experience" | "projects" | "certifications" | "achievements",
    selected: MasterBankItem[] | undefined
  ) => {
    const origItems = next[key] ?? [];
    if (selected === undefined) return;
    const cleanedSelected = selected
      .filter((item) => !excludedIds.has(item.id) && item.metadata?.visible !== false)
      .map((item, idx) => {
        // Remove near-duplicate bullets (ignoring case/trailing punctuation) and enforce optional per-item budget
        const seenBullets = new Set<string>();
        const dedupedBullets = item.bullets.filter((b) => {
          const norm = b.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
          if (!norm || seenBullets.has(norm)) return false;
          seenBullets.add(norm);
          return true;
        });
        const finalBullets =
          maxBulletsPerItem && maxBulletsPerItem > 0 && dedupedBullets.length > maxBulletsPerItem
            ? dedupedBullets.slice(0, maxBulletsPerItem)
            : dedupedBullets;
        return { ...item, bullets: finalBullets, sort_order: idx };
      });

    const selectedIdSet = new Set(cleanedSelected.map((i) => i.id));
    const origIdSet = new Set(origItems.map((i) => i.id));
    for (const sel of cleanedSelected) {
      if (!origIdSet.has(sel.id)) {
        const sectionName =
          key === "experience"
            ? "experience"
            : key === "projects"
              ? "project"
              : key.slice(0, -1);
        changes.push({
          id: `include-${key}-${sel.id}`,
          section: sectionName,
          entryId: sel.id,
          bulletIndex: null,
          action: "include",
          originalText: "",
          proposedText: [sel.title, sel.subtitle].filter(Boolean).join(" — "),
          matchedKeywords: [],
          evidenceIds: [`ev-${sel.id}`],
          requirementIds: [],
          reason: `Included relevant entry "${sel.title}" from your Career Profile.`,
          status: "accepted",
        });
      }
    }
    for (const orig of origItems) {
      if (!selectedIdSet.has(orig.id)) {
        const sectionName =
          key === "experience"
            ? "experience"
            : key === "projects"
              ? "project"
              : key.slice(0, -1);
        changes.push({
          id: `exclude-${key}-${orig.id}`,
          section: sectionName,
          entryId: orig.id,
          bulletIndex: null,
          action: "exclude",
          originalText: [orig.title, orig.subtitle].filter(Boolean).join(" — "),
          proposedText: "Excluded lower-relevance entry from tailored snapshot",
          matchedKeywords: [],
          evidenceIds: [`ev-${orig.id}`],
          requirementIds: [],
          reason: `Excluded "${orig.title}" to keep focus on role-relevant evidence and avoid unnecessary overflow.`,
          status: "accepted",
        });
      }
    }

    const origIds = origItems.map((i) => i.id);
    const newIds = cleanedSelected.map((i) => i.id);
    if (
      newIds.length > 1 &&
      newIds.length === origIds.length &&
      newIds.join(",") !== origIds.join(",")
    ) {
      const sectionName =
        key === "experience"
          ? "experience"
          : key === "projects"
            ? "project"
            : key.slice(0, -1);
      changes.push({
        id: `reorder-${key}`,
        section: sectionName,
        entryId: null,
        bulletIndex: null,
        action: "reorder",
        originalText: origItems.map((i) => i.title).join(" → "),
        proposedText: cleanedSelected.map((i) => i.title).join(" → "),
        matchedKeywords: [],
        evidenceIds: cleanedSelected.map((i) => `ev-${i.id}`),
        requirementIds: [],
        reason: `Prioritized ${key} entries most aligned with the job description first.`,
        status: "accepted",
      });
    }

    next[key] = cleanedSelected;
  };

  applySectionSelection("experience", selectedBySection.experience);
  applySectionSelection("projects", selectedBySection.projects);
  applySectionSelection("certifications", selectedBySection.certifications);
  applySectionSelection("achievements", selectedBySection.achievements);

  return { content: next, changes };
}
