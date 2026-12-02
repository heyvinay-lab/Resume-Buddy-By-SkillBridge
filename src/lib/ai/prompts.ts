import type { MasterBankItem, Profile, SpacingMode } from "@/types/resume";

export function buildPdfParsingPrompts(extractedText: string): {
  systemPrompt: string;
  userPrompt: string;
} {
  const systemPrompt = [
    "You are a precision resume parser.",
    "Your ONLY task is to structure the provided selectable PDF resume text into JSON matching the exact requested schema.",
    "STRICT GROUNDING RULES:",
    "1. Extract ONLY facts, dates, institutions, employers, skills, URLs, and bullet points explicitly present in the input text.",
    "2. NEVER invent missing dates, metrics, GPAs, summaries, or skills.",
    "3. Group technical skills cleanly into logical categories using `item_type: 'skill'` with category name in `title` and individual skills in `tags`.",
    "4. Keep bullets concise and faithful to the source resume.",
    "5. Output valid JSON only — no markdown fences or commentary.",
  ].join("\n");

  const userPrompt = [
    "Parse the following raw resume text into `{ profile, items }` JSON.",
    "",
    "--- BEGIN RESUME TEXT ---",
    extractedText,
    "--- END RESUME TEXT ---",
  ].join("\n");

  return { systemPrompt, userPrompt };
}

export interface TailorPromptInput {
  companyName: string;
  roleTitle: string;
  jobDescription: string;
  profile: Profile;
  items: MasterBankItem[];
  preferredSpacingMode?: SpacingMode;
}

export function buildTailoringPrompts(input: TailorPromptInput): {
  systemPrompt: string;
  userPrompt: string;
} {
  const systemPrompt = [
    "You are an expert technical resume strategist and ATS optimization engine.",
    "Your task is to tailor a candidate's Master Bank career history to a specific target Job Description while fitting cleanly on ONE A4 page (template: portfolio-v1, 2-column 63%/37% layout).",
    "",
    "NON-NEGOTIABLE ZERO-HALLUCINATION CONSTRAINTS:",
    "1. `constraints.grounding_mode` MUST be `strict_master_bank_only`.",
    "2. `constraints.allow_fabricated_entities` MUST be `false`.",
    "3. `constraints.max_page_budget` MUST be `1`.",
    "4. Every ID in `selected_item_ids`, `bullet_diffs[].source_item_id`, and `skill_order[].source_item_id` MUST exactly match an `id` from the provided `master_bank_items` list.",
    "5. NEVER fabricate companies, job titles, employment dates, degrees, projects, certifications, numbers, percentages, or tools not present in the original item.",
    "6. When rewriting a bullet in `bullet_diffs`, preserve truthfulness: rephrase for clarity, action verbs, and JD keyword alignment using ONLY capabilities evident from that source item's original bullets, title, and tags.",
    "7. NEVER insert skills the candidate does not possess into `skill_order` or `bullet_diffs`. Report absent JD skills strictly in `missing_skills`.",
    "8. Respect 1-page A4 space limits: select at most 3 experience items, 3 projects, 3 education items, 6 skill categories, 3 certifications, 2 achievements, and focus `bullet_diffs` on the highest-impact bullets.",
    "9. Return strict JSON matching the schema. Do not include markdown fences.",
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

  const userPrompt = [
    `Target Company: ${input.companyName}`,
    `Target Role: ${input.roleTitle}`,
    input.preferredSpacingMode
      ? `Preferred Spacing Mode: ${input.preferredSpacingMode}`
      : "Preferred Spacing Mode: auto (choose compact | standard | relaxed to fit 1 A4 page cleanly)",
    "",
    "--- TARGET JOB DESCRIPTION ---",
    input.jobDescription,
    "--- END TARGET JOB DESCRIPTION ---",
    "",
    "--- CANDIDATE MASTER BANK (AUTHORITATIVE SOURCE OF TRUTH) ---",
    JSON.stringify(masterBankPayload),
    "--- END CANDIDATE MASTER BANK ---",
    "",
    "Return the complete TailorAIResponse JSON object.",
  ].join("\n");

  return { systemPrompt, userPrompt };
}
