import { supportedWording } from "@/lib/ai/grounding";
import type {
  DiffItem,
  MasterBankItem,
  MasterBankItemType,
  Profile,
  SpacingMode,
  TailorAIResponse,
  TailoredResumeContent,
} from "@/types/resume";

const SECTION_CAPS: Record<MasterBankItemType, number> = {
  experience: 3,
  project: 3,
  education: 3,
  skill: 6,
  certification: 3,
  achievement: 2,
  volunteer: 4,
  publication: 4,
};

function selectGroundedItems(
  requestedIds: string[],
  itemType: MasterBankItemType,
  masterById: Map<string, MasterBankItem>,
  allItems: MasterBankItem[],
  fallbackToExisting: boolean
): MasterBankItem[] {
  const cap = SECTION_CAPS[itemType];
  const seen = new Set<string>();
  const selected: MasterBankItem[] = [];

  for (const id of requestedIds) {
    if (selected.length >= cap || seen.has(id)) continue;
    const item = masterById.get(id);
    if (item && item.item_type === itemType) {
      seen.add(id);
      selected.push(structuredClone(item));
    }
  }

  if (selected.length === 0 && fallbackToExisting) {
    const defaults = allItems
      .filter((item) => item.item_type === itemType)
      .sort((a, b) => a.sort_order - b.sort_order)
      .slice(0, cap);
    return defaults.map((item) => structuredClone(item));
  }

  return selected;
}

export interface GroundedTailoringOutput {
  spacing_mode: SpacingMode;
  tailored_content: TailoredResumeContent;
  diff_items: DiffItem[];
  ats_score_before: number;
  ats_score_after: number;
  missing_skills: TailorAIResponse["missing_skills"];
}

/**
 * Enforces zero-hallucination guarantees on `TailorAIResponse` before storing
 * into `public.tailored_resumes`:
 *  - Drops any IDs not present in the caller's Master Bank
 *  - Rewrites `original_text` from authoritative Master Bank data
 *  - Prevents unverified skills from entering `tags`
 *  - Caps items to fit a single A4 page (`portfolio-v1`)
 */
export function enforceGroundedTailoring(
  ai: TailorAIResponse,
  profile: Profile,
  masterBankItems: MasterBankItem[],
  preferredSpacingMode?: SpacingMode
): GroundedTailoringOutput {
  const masterById = new Map<string, MasterBankItem>();
  for (const item of masterBankItems) {
    masterById.set(item.id, item);
  }

  const experience = selectGroundedItems(
    ai.selected_item_ids.experience,
    "experience",
    masterById,
    masterBankItems,
    false
  );
  const projects = selectGroundedItems(
    ai.selected_item_ids.projects,
    "project",
    masterById,
    masterBankItems,
    false
  );
  const education = selectGroundedItems(
    ai.selected_item_ids.education,
    "education",
    masterById,
    masterBankItems,
    true
  );
  const skills = selectGroundedItems(
    ai.selected_item_ids.skills,
    "skill",
    masterById,
    masterBankItems,
    true
  );
  const certifications = selectGroundedItems(
    ai.selected_item_ids.certifications,
    "certification",
    masterById,
    masterBankItems,
    false
  );
  const achievements = selectGroundedItems(
    ai.selected_item_ids.achievements,
    "achievement",
    masterById,
    masterBankItems,
    false
  );

  // Reorder skill tags strictly using existing tags on each skill item
  const orderBySkillId = new Map<string, string[]>();
  for (const entry of ai.skill_order) {
    orderBySkillId.set(entry.source_item_id, entry.prioritized_tags);
  }

  for (const skillItem of skills) {
    const requestedOrder = orderBySkillId.get(skillItem.id);
    if (!requestedOrder || requestedOrder.length === 0) continue;

    const existingLookup = new Map<string, string>();
    for (const tag of skillItem.tags) {
      existingLookup.set(tag.toLowerCase(), tag);
    }

    const prioritized: string[] = [];
    const used = new Set<string>();

    for (const candidate of requestedOrder) {
      const canonical = existingLookup.get(candidate.toLowerCase());
      if (canonical && !used.has(canonical)) {
        used.add(canonical);
        prioritized.push(canonical);
      }
    }

    // Preserve any remaining original tags at the tail so no real skills are lost
    for (const originalTag of skillItem.tags) {
      if (!used.has(originalTag)) {
        prioritized.push(originalTag);
      }
    }

    skillItem.tags = prioritized;
  }

  const selectedIds = new Set<string>(
    [
      ...experience,
      ...projects,
      ...education,
      ...skills,
      ...certifications,
      ...achievements,
    ].map((item) => item.id)
  );

  // Build diff items with authoritative original_text and status = "pending"
  const summarySource = profile.summary ?? "";
  const diffItems: DiffItem[] = supportedWording(summarySource, ai.tailored_summary.suggested_text) &&
    summarySource.trim() !== ai.tailored_summary.suggested_text.trim() ? [
    {
      id: "diff-summary",
      section: "summary",
      source_item_id: null,
      bullet_index: null,
      original_text: profile.summary ?? "",
      suggested_text: ai.tailored_summary.suggested_text,
      edited_text: null,
      matched_keywords: ai.tailored_summary.matched_keywords,
      rationale:
        ai.tailored_summary.rationale?.trim() ||
        "Sharpens summary focus and alignment while preserving original facts.",
      status: "pending",
    },
  ] : [];

  const seenBullets = new Set<string>();
  for (const diff of ai.bullet_diffs) {
    if (!selectedIds.has(diff.source_item_id)) continue;
    const sourceItem = masterById.get(diff.source_item_id);
    if (!sourceItem || sourceItem.item_type !== diff.section) continue;
    if (diff.bullet_index < 0 || diff.bullet_index >= sourceItem.bullets.length) {
      continue;
    }

    const bulletKey = `${diff.source_item_id}:${diff.bullet_index}`;
    if (seenBullets.has(bulletKey)) continue;
    if (diffItems.some((item) => item.id === diff.diff_id)) continue;

    if (!supportedWording(sourceItem.bullets[diff.bullet_index], diff.suggested_text) ||
      sourceItem.bullets[diff.bullet_index].trim() === diff.suggested_text.trim()) continue;

    seenBullets.add(bulletKey);
    diffItems.push({
      id: diff.diff_id,
      section: diff.section,
      source_item_id: diff.source_item_id,
      bullet_index: diff.bullet_index,
      original_text: sourceItem.bullets[diff.bullet_index],
      suggested_text: diff.suggested_text,
      edited_text: null,
      matched_keywords: diff.matched_keywords,
      rationale:
        diff.rationale?.trim() ||
        "Strengthens active ATS phrasing while keeping original facts intact.",
      status: "pending",
    });
  }

  const tailoredContent: TailoredResumeContent = {
    contact: {
      full_name: profile.full_name,
      email: profile.email,
      phone: profile.phone,
      location: profile.location,
      linkedin_url: profile.linkedin_url,
      github_url: profile.github_url,
      portfolio_url: profile.portfolio_url,
    },
    qr_target_url: profile.portfolio_url ?? profile.linkedin_url ?? null,
    summary: profile.summary ?? "",
    experience,
    projects,
    education,
    skills,
    certifications,
    achievements,
    languages: profile.languages ?? [],
  };

  return {
    spacing_mode: preferredSpacingMode ?? "auto",
    tailored_content: tailoredContent,
    diff_items: diffItems,
    ats_score_before: ai.ats_score_before,
    ats_score_after: ai.ats_score_after,
    missing_skills: ai.missing_skills,
  };
}

/**
 * Deterministically synchronizes `TailoredResumeContent` from the user's
 * current `diff_items` decisions (`pending` / `rejected` -> `original_text`,
 * `accepted` -> `suggested_text`, `edited` -> `edited_text ?? suggested_text`).
 */
export function applyDiffDecisionsToContent(
  content: TailoredResumeContent,
  diffItems: DiffItem[]
): TailoredResumeContent {
  const next = structuredClone(content);

  const buckets: MasterBankItem[] = [
    ...next.experience,
    ...next.projects,
    ...next.education,
    ...next.skills,
    ...next.certifications,
    ...next.achievements,
    ...(next.volunteer ?? []),
    ...(next.publications ?? []),
  ];
  const itemById = new Map<string, MasterBankItem>();
  for (const item of buckets) {
    itemById.set(item.id, item);
  }

  for (const diff of diffItems) {
    const resolvedText =
      diff.status === "accepted"
        ? diff.suggested_text
        : diff.status === "edited"
          ? (diff.edited_text ?? diff.suggested_text)
          : diff.original_text;

    if (diff.section === "summary") {
      next.summary = resolvedText;
      continue;
    }

    if (diff.source_item_id && diff.bullet_index !== null) {
      const target = itemById.get(diff.source_item_id);
      if (
        target &&
        diff.bullet_index >= 0 &&
        diff.bullet_index < target.bullets.length
      ) {
        target.bullets[diff.bullet_index] = resolvedText;
      }
    }
  }

  return next;
}
