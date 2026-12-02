import type { ResumeSourceType } from "@/lib/resume/extract-text";
import type {
  MasterBankItem,
  Profile,
  ResumeTemplateId,
  SpacingMode,
} from "@/types/resume";

export function buildResumeParsingPrompts(
  extractedText: string,
  sourceType: ResumeSourceType = "raw_text"
): {
  systemPrompt: string;
  userPrompt: string;
} {
  const sourceLabel =
    sourceType === "pdf"
      ? "text-selectable PDF resume"
      : sourceType === "docx"
        ? "Microsoft Word (.docx) resume"
        : "pasted resume / career notes / LinkedIn profile text";

  const systemPrompt = [
    "You are a precision resume parser and career-data structurer.",
    `Your task is to transform the provided ${sourceLabel} into clean, normalized JSON matching the exact requested schema.`,
    "STRICT GROUNDING & NORMALIZATION RULES:",
    "1. Extract ONLY facts, roles, dates, institutions, degrees, URLs, skills, and achievements explicitly present in the input text.",
    "2. NEVER invent missing dates, metrics, GPAs, employers, URLs, summaries, or skills.",
    "3. Populate `profile` accurately (`full_name`, `email`, `phone`, `location`, `linkedin_url`, `github_url`, `portfolio_url`, `summary`, `languages`). If a profile summary/about/headline paragraph is present, include it cleanly in `profile.summary` (otherwise `null`).",
    "4. Classify each career entry accurately using `item_type`: `'experience'`, `'project'`, `'education'`, `'skill'`, `'certification'`, or `'achievement'`.",
    "5. Group technical skills into logical categories using `item_type: 'skill'` (e.g., `title: 'Programming Languages'`, `title: 'Frameworks & Libraries'`, `title: 'Cloud & Databases'`) with individual skills in `tags`.",
    "6. Preserve URLs and extra structured details in `metadata` (`live_url`, `github_url`, `gpa_or_score`, `issuer`, `year_label`). Set `is_current: true` when dates indicate `Present` or `Current`.",
    "7. Keep bullets crisp, faithful to the source text, and deduplicated.",
    "8. Output valid JSON only — no markdown fences or commentary.",
  ].join("\n");

  const userPrompt = [
    "Parse the following career input into `{ profile, items }` JSON.",
    "",
    "--- BEGIN CAREER INPUT ---",
    extractedText,
    "--- END CAREER INPUT ---",
  ].join("\n");

  return { systemPrompt, userPrompt };
}

export function buildPdfParsingPrompts(extractedText: string): {
  systemPrompt: string;
  userPrompt: string;
} {
  return buildResumeParsingPrompts(extractedText, "pdf");
}

export interface TailorPromptInput {
  companyName?: string;
  roleTitle?: string;
  jobDescription: string;
  profile: Profile;
  items: MasterBankItem[];
  templateId?: ResumeTemplateId;
  preferredSpacingMode?: SpacingMode;
}

export function buildTailoringPrompts(input: TailorPromptInput): {
  systemPrompt: string;
  userPrompt: string;
} {
  const templateLabel =
    input.templateId === "classic-ats"
      ? "classic-ats, single-column A4 layout"
      : "portfolio-v1, 2-column 63%/37% A4 layout";

  const systemPrompt = [
    "You are an expert technical resume strategist and ATS optimization engine.",
    `Your task is to tailor a candidate's Master Profile career history to a pasted Job Description while fitting cleanly on ONE A4 page (template: ${templateLabel}).`,
    "",
    "NON-NEGOTIABLE ZERO-HALLUCINATION CONSTRAINTS:",
    "1. `constraints.grounding_mode` MUST be `strict_master_bank_only`.",
    "2. `constraints.allow_fabricated_entities` MUST be `false`.",
    "3. `constraints.max_page_budget` MUST be `1`.",
    "4. Extract `detected_role_title` and `detected_company_name` directly from the pasted Job Description (or return empty string `\"\"` if unstated — never guess unrelated organizations).",
    "5. Every ID in `selected_item_ids`, `bullet_diffs[].source_item_id`, and `skill_order[].source_item_id` MUST exactly match an `id` from the provided `master_bank_items` list.",
    "6. NEVER fabricate companies, job titles, employment dates, degrees, projects, certifications, numbers, percentages, or tools not present in the original item.",
    "7. When rewriting a bullet in `bullet_diffs`, preserve truthfulness: rephrase for clarity, action verbs, and JD keyword alignment using ONLY capabilities evident from that source item's original bullets, title, and tags.",
    "8. NEVER insert skills the candidate does not possess into `skill_order` or `bullet_diffs`. Report absent JD skills strictly in `missing_skills`.",
    "9. Respect 1-page A4 space limits: select at most 3 experience items, 3 projects, 3 education items, 6 skill categories, 3 certifications, 2 achievements, and focus `bullet_diffs` on the highest-impact bullets.",
    "10. Return strict JSON matching the schema. Do not include markdown fences.",
  ].join("\n");

  const masterBankPayload = {
    profile_summary: input.profile.summary ?? "",
    languages: input.profile.languages ?? [],
    items: input.items.map((item) => ({
      id: item.id,
      item_type: item.item_type,
      title: item.title,
      subtitle: item.subtitle,
      start_date: item.start_date,
      end_date: item.end_date,
      is_current: item.is_current,
      bullets: item.bullets,
      tags: item.tags,
      metadata: item.metadata,
    })),
  };

  const targetLines: string[] = [];
  if (input.companyName?.trim()) {
    targetLines.push(`Target Company Hint: ${input.companyName.trim()}`);
  }
  if (input.roleTitle?.trim()) {
    targetLines.push(`Target Role Hint: ${input.roleTitle.trim()}`);
  }
  targetLines.push(
    input.preferredSpacingMode
      ? `Preferred Spacing Mode: ${input.preferredSpacingMode}`
      : "Preferred Spacing Mode: auto (choose compact | standard | relaxed to fit 1 A4 page cleanly)"
  );

  const userPrompt = [
    ...targetLines,
    "",
    "--- TARGET JOB DESCRIPTION ---",
    input.jobDescription,
    "--- END TARGET JOB DESCRIPTION ---",
    "",
    "--- CANDIDATE MASTER BANK (AUTHORITATIVE SOURCE OF TRUTH) ---",
    JSON.stringify(masterBankPayload),
    "--- END CANDIDATE MASTER BANK ---",
    "",
    "Return the complete TailorAIResponse JSON object including `detected_company_name` and `detected_role_title`.",
  ].join("\n");

  return { systemPrompt, userPrompt };
}
