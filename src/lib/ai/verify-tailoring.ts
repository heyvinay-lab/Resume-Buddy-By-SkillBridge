import type {
  CareerEvidence,
  FollowUpAnswer,
} from "@/features/tailoring/schemas";
import { validateTailoringProposalClaim } from "@/features/tailoring/services/factualValidator";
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
  experience: 4,
  project: 4,
  education: 3,
  skill: 8,
  certification: 4,
  achievement: 3,
  volunteer: 4,
  publication: 4,
};

function selectGroundedItems(
  requestedIds: string[] | undefined,
  itemType: MasterBankItemType,
  masterById: Map<string, MasterBankItem>,
  allItems: MasterBankItem[],
  fallbackToExisting: boolean,
  preserveEntries = false
): MasterBankItem[] {
  const cap = preserveEntries ? allItems.length : SECTION_CAPS[itemType];
  const seen = new Set<string>();
  const selected: MasterBankItem[] = [];

  for (const id of requestedIds ?? []) {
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

export interface RejectedClaimRecord {
  field: string;
  proposedText: string;
  reason: string;
}

export interface GroundedTailoringOptions {
  preserveEntries?:boolean;
  /** When true, verified edits start `"accepted"` and update `tailored_content` immediately while preserving rollback diffs. */
  autoApplyProposals?: boolean;
  /** Full verified Career Profile + Base Resume evidence pool used for cross-entry grounding checks. */
  evidencePool?: CareerEvidence[];
  /** Explicit user answers from follow-up clarifications. */
  followUpAnswers?: FollowUpAnswer[];
  /** Base template/layout to preserve when caller already configured layout settings. */
  baseLayout?: TailoredResumeContent["layout"];
}

export interface GroundedTailoringOutput {
  spacing_mode: SpacingMode;
  tailored_content: TailoredResumeContent;
  diff_items: DiffItem[];
  ats_score_before: number;
  ats_score_after: number;
  missing_skills: TailorAIResponse["missing_skills"];
  rejected_claims: RejectedClaimRecord[];
}

/**
 * Enforces zero-hallucination guarantees on `TailorAIResponse` before storing
 * into `public.tailored_resumes`:
 *  - Drops any IDs not present in the caller's Master Bank
 *  - Rewrites `original_text` from authoritative Master Bank data
 *  - Prevents unverified skills from entering `tags`
 *  - Records rejected hallucinated claims explicitly instead of silent drops
 */
export function enforceGroundedTailoring(
  ai: TailorAIResponse,
  profile: Profile,
  masterBankItems: MasterBankItem[],
  preferredSpacingMode?: SpacingMode,
  options?: GroundedTailoringOptions
): GroundedTailoringOutput {
  const autoApply = Boolean(options?.autoApplyProposals);
  const evidencePool = options?.evidencePool ?? [];
  const followUpAnswers = options?.followUpAnswers ?? [];
  const rejectedClaims: RejectedClaimRecord[] = [];

  const masterById = new Map<string, MasterBankItem>();
  for (const item of masterBankItems) {
    masterById.set(item.id, item);
  }

  const experience = selectGroundedItems(
    ai.selected_item_ids.experience,
    "experience",
    masterById,
    masterBankItems,
    false, options?.preserveEntries
  );
  const projects = selectGroundedItems(
    ai.selected_item_ids.projects,
    "project",
    masterById,
    masterBankItems,
    false, options?.preserveEntries
  );
  const education = selectGroundedItems(
    ai.selected_item_ids.education,
    "education",
    masterById,
    masterBankItems,
    true, options?.preserveEntries
  );
  const skills = selectGroundedItems(
    ai.selected_item_ids.skills,
    "skill",
    masterById,
    masterBankItems,
    true, options?.preserveEntries
  );
  const certifications = selectGroundedItems(
    ai.selected_item_ids.certifications,
    "certification",
    masterById,
    masterBankItems,
    false, options?.preserveEntries
  );
  const achievements = selectGroundedItems(
    ai.selected_item_ids.achievements,
    "achievement",
    masterById,
    masterBankItems,
    false, options?.preserveEntries
  );
  const volunteer = selectGroundedItems(
    ai.selected_item_ids.volunteer,
    "volunteer",
    masterById,
    masterBankItems,
    true, options?.preserveEntries
  );
  const publications = selectGroundedItems(
    ai.selected_item_ids.publications,
    "publication",
    masterById,
    masterBankItems,
    true, options?.preserveEntries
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
      ...volunteer,
      ...publications,
    ].map((item) => item.id)
  );

  const summarySource = profile.summary ?? "";
  const suggestedSummary = ai.tailored_summary.suggested_text.trim();
  const initialDiffStatus = autoApply ? "accepted" : "pending";
  const diffItems: DiffItem[] = [];

  if (suggestedSummary && suggestedSummary !== summarySource.trim()) {
    const summaryValid =
      evidencePool.length > 0
        ? validateTailoringProposalClaim({
            section: "summary",
            originalText: summarySource,
            proposedText: suggestedSummary,
            evidencePool,
            followUpAnswers,
            allowCrossEvidenceSynthesis: true,
          })
        : {
            valid: supportedWording(summarySource, suggestedSummary),
            reason: "Summary rewrite introduced terms absent from original summary.",
          };

    if (summaryValid.valid) {
      diffItems.push({
        id: "diff-summary",
        section: "summary",
        source_item_id: null,
        bullet_index: null,
        original_text: summarySource,
        suggested_text: suggestedSummary,
        edited_text: null,
        matched_keywords: ai.tailored_summary.matched_keywords,
        rationale:
          ai.tailored_summary.rationale?.trim() ||
          "Sharpens summary focus and alignment while preserving original facts.",
        status: initialDiffStatus,
      });
    } else {
      rejectedClaims.push({
        field: "summary",
        proposedText: suggestedSummary,
        reason: summaryValid.reason ?? "Unsupported summary claim removed.",
      });
    }
  }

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

    const origBullet = sourceItem.bullets[diff.bullet_index];
    const propBullet = diff.suggested_text.trim();
    if (!propBullet || origBullet.trim() === propBullet) continue;

    const bulletValid =
      evidencePool.length > 0
        ? validateTailoringProposalClaim({
            section: diff.section,
            originalText: origBullet,
            proposedText: propBullet,
            evidencePool,
            followUpAnswers,
            allowCrossEvidenceSynthesis: false,
          })
        : {
            valid: supportedWording(origBullet, propBullet),
            reason: "Bullet rewrite introduced terms absent from source bullet.",
          };

    if (!bulletValid.valid) {
      rejectedClaims.push({
        field: `${diff.section}:${diff.source_item_id}#${diff.bullet_index}`,
        proposedText: propBullet,
        reason: bulletValid.reason ?? "Unsupported bullet claim removed.",
      });
      continue;
    }

    seenBullets.add(bulletKey);
    diffItems.push({
      id: diff.diff_id,
      section: diff.section,
      source_item_id: diff.source_item_id,
      bullet_index: diff.bullet_index,
      original_text: origBullet,
      suggested_text: propBullet,
      edited_text: null,
      matched_keywords: diff.matched_keywords,
      rationale:
        diff.rationale?.trim() ||
        "Strengthens active ATS phrasing while keeping original facts intact.",
      status: initialDiffStatus,
    });
  }

  let tailoredContent: TailoredResumeContent = {
    contact: {
      full_name: profile.full_name,
      email: profile.email,
      phone: profile.phone,
      location: profile.location,
      linkedin_url: profile.linkedin_url,
      github_url: profile.github_url,
      portfolio_url: profile.portfolio_url,
      ...(profile.social_links?.length ? { social_links: profile.social_links } : {}),
    },
    qr_target_url: profile.portfolio_url ?? profile.linkedin_url ?? null,
    summary: summarySource,
    experience,
    projects,
    education,
    skills,
    certifications,
    achievements,
    languages: profile.languages ?? [],
    volunteer,
    publications,
    ...(options?.baseLayout ? { layout: options.baseLayout } : {}),
  };

  if (autoApply && diffItems.length > 0) {
    tailoredContent = applyDiffDecisionsToContent(tailoredContent, diffItems);
  }

  return {
    spacing_mode: preferredSpacingMode ?? "auto",
    tailored_content: tailoredContent,
    diff_items: diffItems,
    ats_score_before: ai.ats_score_before,
    ats_score_after: ai.ats_score_after,
    missing_skills: ai.missing_skills,
    rejected_claims: rejectedClaims,
  };
}

/**
 * Deterministically synchronizes `TailoredResumeContent` from the user's
 * current `diff_items` decisions (`pending` / `rejected` -> `original_text`,
 * `accepted` -> `suggested_text`, `edited` -> `edited_text ?? suggested_text`).
 * Empty `suggested_text` on an entry bullet represents a proposed deletion:
 * accepting omits that bullet cleanly without shifting sibling bullet matches,
 * and rejecting/resetting restores `original_text`.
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

  const pendingRemovals = new Map<MasterBankItem, Set<number>>();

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
      if (!target) continue;

      const idxInRange =
        diff.bullet_index >= 0 && diff.bullet_index < target.bullets.length;
      const candidates = [
        diff.original_text.trim(),
        diff.suggested_text.trim(),
        (diff.edited_text ?? "").trim(),
      ].filter(Boolean);

      let matchedIndex = -1;
      if (
        idxInRange &&
        candidates.includes(target.bullets[diff.bullet_index].trim())
      ) {
        matchedIndex = diff.bullet_index;
      } else {
        matchedIndex = target.bullets.findIndex((b) =>
          candidates.includes(b.trim())
        );
      }

      if (resolvedText.trim() === "") {
        if (matchedIndex !== -1) {
          let markSet = pendingRemovals.get(target);
          if (!markSet) {
            markSet = new Set<number>();
            pendingRemovals.set(target, markSet);
          }
          markSet.add(matchedIndex);
        }
      } else if (matchedIndex !== -1) {
        target.bullets[matchedIndex] = resolvedText;
      } else if (diff.suggested_text.trim() === "") {
        // Re-inserting a previously removed bullet when user resets/rejects deletion
        const insertAt = Math.max(
          0,
          Math.min(diff.bullet_index, target.bullets.length)
        );
        target.bullets.splice(insertAt, 0, resolvedText);
      } else if (idxInRange) {
        target.bullets[diff.bullet_index] = resolvedText;
      }
    }
  }

  for (const [target, removeIndices] of pendingRemovals.entries()) {
    target.bullets = target.bullets.filter((_, idx) => !removeIndices.has(idx));
  }

  return next;
}
