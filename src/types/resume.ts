export const RESUME_TEMPLATE_IDS = [
  "portfolio-v1", "classic-ats", "modern-professional", "minimal", "executive", "technical", "student", "creative",
] as const;

export type ResumeTemplateId = (typeof RESUME_TEMPLATE_IDS)[number];
export type PaperSize = "a4" | "letter";
export type TemplateAtsTier = "ats-first" | "two-column";
export type ResumeKind = "base" | "manual" | "import" | "tailored";
export const RESUME_SECTIONS = [
  "summary", "experience", "projects", "education", "skills", "certifications", "achievements", "languages", "volunteer", "publications",
] as const;
export type ResumeSection = (typeof RESUME_SECTIONS)[number];

export interface ResumeLayout {
  section_order: string[];
  hidden_sections: string[];
  font: "default" | "serif" | "mono";
  font_size: number;
  accent_color: string;
  margin_mm: number;
  section_gap: number;
  line_height?: number;
  entry_gap?: number;
  paragraph_gap?: number;
  heading_scale?: number;
  fit_mode?: "smart" | "compact" | "manual";
  paper_size?: PaperSize;
}

export interface ResumeCustomSection {
  id: string;
  title: string;
  entries: Array<{ id: string; title: string; description: string }>;
}

export type SpacingMode = "auto" | "compact" | "standard" | "relaxed";

export type MasterBankItemType =
  | "education"
  | "experience"
  | "project"
  | "skill"
  | "certification"
  | "achievement"
  | "volunteer"
  | "publication";

export type DiffStatus = "pending" | "accepted" | "rejected" | "edited";

export type DiffSection =
  | "summary"
  | "experience"
  | "project"
  | "education"
  | "skill"
  | "certification"
  | "achievement";

export interface LanguageEntry {
  id?: string;
  name: string;
  proficiency: string;
}

export interface SocialLinkEntry {
  id: string;
  label: string;
  url: string;
}

/**
 * Maps to `public.profiles` in Supabase Postgres (keyed by Firebase UID).
 */
export interface Profile {
  id: string;
  email: string | null;
  full_name: string;
  phone: string | null;
  location: string | null;
  linkedin_url: string | null;
  github_url: string | null;
  portfolio_url: string | null;
  social_links?: SocialLinkEntry[];
  summary: string | null;
  languages: LanguageEntry[];
  is_guest: boolean;
  onboarding_completed_at?: string | null;
  onboarding_dismissed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface MasterBankMetadata {
  [key: string]: unknown;
  live_url?: string;
  github_url?: string;
  secondary_github_url?: string;
  gpa_or_score?: string;
  issuer?: string;
  year_label?: string;
  credential_id?: string;
  visible?: boolean;
}

/**
 * Maps to `public.master_bank_items` in Supabase Postgres.
 */
export interface MasterBankItem {
  id: string;
  user_id: string;
  item_type: MasterBankItemType;
  title: string;
  subtitle: string | null;
  location: string | null;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
  bullets: string[];
  tags: string[];
  metadata: MasterBankMetadata;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface DiffItem {
  id: string;
  section: DiffSection;
  /**
   * Required UUID referencing an existing `MasterBankItem.id` for non-summary diffs.
   * Must be `null` only when `section === "summary"`.
   */
  source_item_id: string | null;
  bullet_index: number | null;
  original_text: string;
  suggested_text: string;
  edited_text?: string | null;
  matched_keywords: string[];
  rationale: string;
  status: DiffStatus;
}

export interface MissingSkillItem {
  skill: string;
  importance: "required" | "preferred";
  context: string;
}

export interface TailoredResumeContact {
  full_name: string;
  email: string | null;
  phone: string | null;
  location: string | null;
  linkedin_url: string | null;
  github_url: string | null;
  portfolio_url: string | null;
  social_links?: SocialLinkEntry[];
}

/**
 * Hydrated snapshot rendered by `portfolio-v1` (and future A4 templates).
 * Mirrors every slot of `portfolio.example.test/resume`.
 */
export interface TailoredResumeContent {
  contact: TailoredResumeContact;
  qr_target_url: string | null;
  summary: string;
  experience: MasterBankItem[];
  projects: MasterBankItem[];
  education: MasterBankItem[];
  skills: MasterBankItem[];
  certifications: MasterBankItem[];
  achievements: MasterBankItem[];
  languages: LanguageEntry[];
  volunteer?: MasterBankItem[];
  publications?: MasterBankItem[];
  custom_sections?: ResumeCustomSection[];
  layout?: ResumeLayout;
}

/**
 * Maps to `public.tailored_resumes` in Supabase Postgres.
 */
export interface TailoredResume {
  id: string;
  user_id: string;
  title: string;
  kind?: ResumeKind;
  revision?: number;
  job_title?: string | null;
  job_description?: string | null;
  analysis_source?: TailoredResumeContent | null;
  published?: boolean;
  template_id: ResumeTemplateId;
  spacing_mode: SpacingMode;
  tailored_content: TailoredResumeContent;
  diff_items: DiffItem[];
  ats_score_before: number | null;
  ats_score_after: number | null;
  missing_skills: MissingSkillItem[];
  created_at: string;
  updated_at: string;
}

export interface HealthCheckRecord {
  id: string;
  last_pinged_at: string;
  ping_count: number;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// Strict AI Structured JSON Output Contract (Gemini Flash + Groq Fallback)
// ============================================================================

/**
 * Hard compile-time & schema-level guardrails enforcing grounded, 1-page
 * tailoring with zero fabricated companies, roles, dates, degrees, or metrics.
 */
export interface TailorAIConstraints {
  /** Model may ONLY select and rewrite content derived from supplied Master Bank items. */
  readonly grounding_mode: "strict_master_bank_only";
  /** Fabricated employers, job titles, dates, projects, or credentials are strictly forbidden. */
  readonly allow_fabricated_entities: false;
  /** Output selection must fit within a single A4 page (`210mm x 297mm`). */
  readonly max_page_budget: 1;
  readonly max_experience_items: number;
  readonly max_project_items: number;
  readonly max_bullets_per_item: number;
}

export interface TailorAISelectedItemIds {
  /** Every ID must exist in the caller's `master_bank_items` where `item_type === "experience"`. */
  experience: string[];
  /** Every ID must exist in the caller's `master_bank_items` where `item_type === "project"`. */
  projects: string[];
  /** Every ID must exist in the caller's `master_bank_items` where `item_type === "education"`. */
  education: string[];
  /** Every ID must exist in the caller's `master_bank_items` where `item_type === "skill"`. */
  skills: string[];
  /** Every ID must exist in the caller's `master_bank_items` where `item_type === "certification"`. */
  certifications: string[];
  /** Every ID must exist in the caller's `master_bank_items` where `item_type === "achievement"`. */
  achievements: string[];
}

export interface TailorAISummaryProposal {
  original_text: string;
  suggested_text: string;
  matched_keywords: string[];
  rationale: string;
}

export interface TailorAIBulletDiffProposal {
  diff_id: string;
  section: Exclude<DiffSection, "summary">;
  /** Must strictly equal an existing `MasterBankItem.id` from the request payload. */
  source_item_id: string;
  /** Zero-based index into `MasterBankItem.bullets` for `source_item_id`. */
  bullet_index: number;
  original_text: string;
  suggested_text: string;
  matched_keywords: string[];
  rationale: string;
}

export interface TailorAISkillCategoryOrdering {
  /** Must strictly equal an existing `MasterBankItem.id` where `item_type === "skill"`. */
  source_item_id: string;
  /** Subset/reordering of existing `tags` on that skill item only — no unverified skills added. */
  prioritized_tags: string[];
}

export interface TailorAIResponse {
  constraints: TailorAIConstraints;
  detected_company_name?: string;
  detected_role_title?: string;
  selected_item_ids: TailorAISelectedItemIds;
  recommended_spacing_mode: SpacingMode;
  tailored_summary: TailorAISummaryProposal;
  bullet_diffs: TailorAIBulletDiffProposal[];
  skill_order: TailorAISkillCategoryOrdering[];
  /** Integer 0..100 estimated ATS match before tailoring. */
  ats_score_before: number;
  /** Integer 0..100 estimated ATS match after applying proposed diffs. */
  ats_score_after: number;
  matched_keywords: string[];
  /** Skills found in JD that are absent from the user's Master Bank (never auto-added to resume). */
  missing_skills: MissingSkillItem[];
}
