export const DEFAULT_TEMPLATE_ID = "classic" as const;
export const ACTIVE_TEMPLATE_IDS = ["classic"] as const;
export const LEGACY_TEMPLATE_IDS = [
  "portfolio-v1",
  "classic-ats",
  "modern-professional",
  "minimal",
  "executive",
  "technical",
  "student",
  "creative",
] as const;

export const RESUME_TEMPLATE_IDS = ACTIVE_TEMPLATE_IDS;
export const ALL_RESUME_TEMPLATE_IDS = [
  ...ACTIVE_TEMPLATE_IDS,
  ...LEGACY_TEMPLATE_IDS,
] as const;

export type ActiveResumeTemplateId = (typeof ACTIVE_TEMPLATE_IDS)[number];
export type LegacyResumeTemplateId = (typeof LEGACY_TEMPLATE_IDS)[number];
export type ResumeTemplateId = ActiveResumeTemplateId | LegacyResumeTemplateId;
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
  | "achievement"
  | "volunteer"
  | "publication";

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
 * Versioned deterministic ATS, Quality, Job Match, Eligibility, and Document Health analysis.
 */
export type AnalysisCriterionStatus = "pass" | "warning" | "fail";

export interface ResumeAnalysisCriterion {
  key: string;
  label: string;
  score: number;
  max: number;
  status: AnalysisCriterionStatus;
  summary: string;
  actionTab?: "edit" | "design" | "pdf";
  hints: string[];
}

export interface AtsCompatibilityReport {
  score: number | null;
  hasMinimumContent: boolean;
  readingOrderLabel: string;
  criteria: ResumeAnalysisCriterion[];
  explanation: string;
  suggestions: string[];
}

export interface ResumeQualityReport {
  score: number | null;
  hasMinimumContent: boolean;
  criteria: ResumeAnalysisCriterion[];
  explanation: string;
  suggestions: string[];
}

export interface JobMatchMandatoryGap {
  requirement: string;
  category: string;
  status: "UNVERIFIED" | "CONFIRMED_MISSING" | "CONFLICTING" | "PARTIAL_MATCH" | "TRANSFERABLE";
  explanation: string;
}

export interface JobMatchReport {
  score: number;
  baselineScore: number | null;
  strategy: "direct" | "transferable" | "mismatch" | "unknown";
  matchedKeywords: string[];
  missingKeywords: string[];
  mandatoryMet: number;
  mandatoryPartial: number;
  mandatoryMissing: number;
  mandatoryTotal: number;
  mandatoryGaps: JobMatchMandatoryGap[];
  preferredMet: number;
  preferredTotal: number;
  criteria: Array<{
    key: string;
    label: string;
    score: number;
    max: number;
    detail: string;
  }>;
  cappedByMandatoryGaps: boolean;
  explanation: string;
}

export type EligibilityStatusCode =
  | "likely_eligible"
  | "potentially_eligible"
  | "needs_confirmation"
  | "low_fit"
  | "not_evaluated";

export interface EligibilitySummaryReport {
  status: EligibilityStatusCode;
  label: string;
  summary: string;
  candidateDomain: string;
  targetDomain: string;
  verifiedYears: number;
  requiredMinYears: number | null;
  missingMandatoryCount: number;
  transferableCount: number;
}

export interface DocumentHealthReport {
  paperSize: PaperSize;
  spacingMode: SpacingMode;
  pageCount: number | null;
  overflowLines: number;
  overflowMm: number;
  utilizationPct: number | null;
  status: "unknown" | "healthy" | "overflow" | "underfilled" | "clipping_risk";
  clippingRisk: boolean;
  overlapRisk: boolean;
  blankPageRisk: boolean;
  bodyFontPt: number;
  marginMm: number;
  linkCount: number;
  qrValid: boolean;
  pdfVerified: boolean;
  pdfScore: number | null;
  summary: string;
}

export interface ResumeAnalysis {
  resumeId: string;
  resumeVersion: number;
  contentFingerprint: string;
  layoutFingerprint: string;
  jobDescriptionFingerprint: string;
  analysisEngineVersion: string;
  templateVersion: string;
  atsCompatibility: AtsCompatibilityReport;
  resumeQuality: ResumeQualityReport;
  jobMatch: JobMatchReport | null;
  eligibility: EligibilitySummaryReport;
  documentHealth: DocumentHealthReport;
  analyzedAt: string;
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
  /** Internal tailoring provenance, eligibility & change audit metadata (never rendered or published publicly). */
  tailoring_meta?: Record<string, unknown>;
  /** Synchronized versioned ATS/Quality/Match/Health analysis snapshot (stripped before public sharing). */
  analysis_snapshot?: ResumeAnalysis | null;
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
  publication_mode?: "fixed" | "live" | null;
  published_updated_at?: string | null;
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

export interface ResumePreviewSnippet {
  full_name: string;
  contact_line: string;
  summary: string | null;
  primary_role: string | null;
  primary_bullet: string | null;
  skill_tags: string[];
  accent_color: string;
}

/**
 * Lightweight resume metadata projection used by My Resumes & Tailor lists.
 * Avoids downloading heavy JSON arrays, AI diffs, or scraped job descriptions.
 */
export interface ResumeListItem {
  id: string;
  user_id: string;
  title: string;
  kind?: ResumeKind;
  revision?: number;
  job_title?: string | null;
  job_description?: string | null;
  published?: boolean;
  publication_mode?: "fixed" | "live" | null;
  published_updated_at?: string | null;
  template_id: ResumeTemplateId;
  spacing_mode: SpacingMode;
  ats_score_after: number | null;
  analysis_snapshot?: ResumeAnalysis | null;
  created_at: string;
  updated_at: string;
  preview_snippet?: ResumePreviewSnippet;
  tailored_content?: TailoredResumeContent;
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
  /** Output selection page budget (typically 1 A4 page, or 2 when extensive experience warrants). */
  readonly max_page_budget: number;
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
  volunteer?: string[];
  publications?: string[];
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
