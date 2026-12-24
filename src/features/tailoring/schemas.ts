import { z } from "zod";
import {
  MasterBankItemRecordSchema,
  SpacingModeSchema,
  TailoredResumeContentSchema,
  TemplateIdSchema,
  UuidSchema,
} from "@/lib/ai/schemas";

export const TAILORING_ENGINE_VERSION = "2.0.0";

export const RequirementPrioritySchema = z.enum([
  "mandatory",
  "preferred",
  "optional",
  "unclear",
]);
export type RequirementPriority = z.infer<typeof RequirementPrioritySchema>;

export const RequirementCategorySchema = z.enum([
  "experience",
  "domain",
  "technical_skill",
  "soft_skill",
  "education",
  "certification",
  "language",
  "responsibility",
  "location",
  "work_authorization",
  "availability",
  "equipment",
  "other",
]);
export type RequirementCategory = z.infer<typeof RequirementCategorySchema>;

export const JobRequirementSchema = z.object({
  alternatives: z.array(z.object({skill:z.string(),years:z.number().optional()})).optional(),
  id: z.string().trim().min(1),
  category: RequirementCategorySchema,
  priority: RequirementPrioritySchema,
  requirement: z.string().trim().min(1).max(320),
  sourceText: z.string().trim().min(1).max(500),
  minimumYears: z.number().min(0).max(50).optional(),
  maximumYears: z.number().min(0).max(50).optional(),
  domain: z.string().trim().max(120).optional(),
  ambiguity: z.string().trim().max(320).optional(),
  disqualifier: z.boolean().optional(),
});
export type JobRequirement = z.infer<typeof JobRequirementSchema>;

export const JobAnalysisSchema = z.object({
  jobTitle: z.string().trim().max(160).nullable(),
  companyName: z.string().trim().max(160).nullable().optional(),
  jobFamily: z.string().trim().max(120).nullable(),
  industry: z.string().trim().max(120).nullable(),
  department: z.string().trim().max(120).nullable(),
  seniority: z.string().trim().max(80).nullable(),
  employmentType: z.string().trim().max(80).nullable(),
  workArrangement: z.string().trim().max(80).nullable(),
  locationRestrictions: z.array(z.string().trim().min(1).max(120)),
  minimumYears: z.number().min(0).max(50).nullable(),
  maximumYears: z.number().min(0).max(50).nullable(),
  domainSpecificExperience: z.array(z.string().trim().min(1).max(200)),
  mandatorySkills: z.array(z.string().trim().min(1).max(120)),
  preferredSkills: z.array(z.string().trim().min(1).max(120)),
  toolsAndSoftware: z.array(z.string().trim().min(1).max(120)),
  educationRequirements: z.array(z.string().trim().min(1).max(240)),
  certificationRequirements: z.array(z.string().trim().min(1).max(200)),
  languageRequirements: z.array(z.string().trim().min(1).max(160)),
  shiftRequirements: z.array(z.string().trim().min(1).max(160)),
  equipmentRequirements: z.array(z.string().trim().min(1).max(160)),
  disqualificationCriteria: z.array(z.string().trim().min(1).max(200)),
  requirements: z.array(JobRequirementSchema),
  responsibilities: z.array(z.string().trim().min(1).max(320)),
  contradictions: z.array(z.string().trim().min(1).max(320)),
  ambiguities: z.array(z.string().trim().min(1).max(320)),
  extractedContactsRemoved: z.number().int().min(0).default(0),
  normalizedText: z.string(),
  analysisMode: z.enum(["deterministic", "ai_enriched"]).default("deterministic"),
});
export type JobAnalysis = z.infer<typeof JobAnalysisSchema>;

export const CareerEvidenceSchema = z.object({
  id: z.string().trim().min(1),
  sourceSection: z.string().trim().min(1),
  sourceEntryId: z.string().trim().min(1),
  title: z.string().trim().max(240),
  subtitle: z.string().trim().max(240).nullable().optional(),
  statement: z.string().trim().max(2500),
  technologies: z.array(z.string().trim().max(80)),
  responsibilities: z.array(z.string().trim().max(800)),
  verifiedMetrics: z.array(z.string().trim().max(120)),
  startDate: z.string().trim().max(60).nullable().optional(),
  endDate: z.string().trim().max(60).nullable().optional(),
  isCurrent: z.boolean().optional(),
  userConfirmed: z.boolean(),
});
export type CareerEvidence = z.infer<typeof CareerEvidenceSchema>;

export const EvidenceMatchStatusSchema = z.enum([
  "DIRECT_MATCH",
  "PARTIAL_MATCH",
  "TRANSFERABLE",
  "UNVERIFIED",
  "CONFIRMED_MISSING",
  "CONFLICTING",
  "NOT_APPLICABLE",
]);
export type EvidenceMatchStatus = z.infer<typeof EvidenceMatchStatusSchema>;

export const RequirementEvidenceMatchSchema = z.object({
  requirementId: z.string().trim().min(1),
  requirement: z.string().trim().min(1),
  category: RequirementCategorySchema,
  priority: RequirementPrioritySchema,
  status: EvidenceMatchStatusSchema,
  evidenceIds: z.array(z.string()),
  explanation: z.string().trim().min(1),
  transferableBridge: z.string().optional(),
});
export type RequirementEvidenceMatch = z.infer<
  typeof RequirementEvidenceMatchSchema
>;

export interface ExperienceCalculationReport {
  totalElapsedMonths: number;
  totalProfessionalMonths: number;
  relevantProfessionalMonths: number;
  domainSpecificMonths: number;
  internshipMonths: number;
  freelanceMonths: number;
  volunteerMonths: number;
  academicProjectCount: number;
  isStudentOrFresherLikely: boolean;
  hasIncompleteDates: boolean;
  uncertainReasons: string[];
  intervalCountMerged: number;
  detectedCandidateDomain: string;
}

export const TailoringStrategySchema = z.enum([
  "direct",
  "transferable",
  "mismatch",
  "unknown",
]);
export type TailoringStrategy = z.infer<typeof TailoringStrategySchema>;

export const CompatibilityWarningSchema = z.object({
  visible: z.boolean(),
  severity: z.enum(["none", "info", "warning", "critical"]),
  title: z.string(),
  message: z.string(),
  targetDomain: z.string(),
  candidateDomain: z.string(),
  missingMandatoryRequirements: z.array(z.string()),
  transferableHighlights: z.array(z.string()),
  recommendedActions: z.array(
    z.enum(["add_experience", "continue_transferable", "cancel"])
  ),
});
export type CompatibilityWarning = z.infer<typeof CompatibilityWarningSchema>;

export const EligibilityDimensionLabelSchema = z.enum([
  "Strong evidence",
  "Partial evidence",
  "Needs confirmation",
  "Mandatory requirement missing",
  "Insufficient information",
]);
export type EligibilityDimensionLabel = z.infer<
  typeof EligibilityDimensionLabelSchema
>;

export interface EligibilityAnalysis {
  assessment?: {
    tailoringStrategy: Exclude<TailoringStrategy,'unknown'>|'insufficient_information';
    eligibilityStatus: 'supported'|'partially_supported'|'needs_confirmation'|'confirmed_requirement_missing'|'conflicting_requirements';
    direct:string[]; transferable:string[]; unverified:string[]; contradictions:string[];
    confidence:'high'|'medium'|'low';
  };
  mandatoryCoverage: {
    met: number;
    partial: number;
    missingOrUnverified: number;
    total: number;
    label: EligibilityDimensionLabel;
    detail: string;
  };
  preferredCoverage: {
    met: number;
    partial: number;
    total: number;
    label: EligibilityDimensionLabel;
    detail: string;
  };
  relevantExperience: {
    verifiedYears: number;
    requiredMinYears: number | null;
    label: EligibilityDimensionLabel;
    detail: string;
  };
  domainCompatibility: {
    strategy: TailoringStrategy;
    targetDomain: string;
    candidateDomain: string;
    label: EligibilityDimensionLabel;
    detail: string;
  };
  evidenceStrength: {
    verifiedEvidenceCount: number;
    transferableCount: number;
    label: EligibilityDimensionLabel;
    detail: string;
  };
  keywordCoverage: {
    matched: string[];
    missing: string[];
    label: EligibilityDimensionLabel;
    detail: string;
  };
  resumeReadability: {
    longParagraphCount: number;
    totalParagraphCount: number;
    label: EligibilityDimensionLabel;
    detail: string;
  };
  documentFormatting: {
    score: number;
    label: EligibilityDimensionLabel;
    detail: string;
  };
  informationCompleteness: {
    label: EligibilityDimensionLabel;
    detail: string;
  };
  advisoryDisclaimer: string;
}

export const FollowUpQuestionSchema = z.object({
  id: z.string().trim().min(1),
  requirementId: z.string().trim().min(1),
  priorityScore: z.number(),
  prompt: z.string().trim().min(1).max(280),
  hint: z.string().trim().max(240).optional(),
  inputType: z.enum([
    "yes_no",
    "single_select",
    "multi_select",
    "date_range",
    "short_text",
    "number",
  ]),
  options: z.array(z.string().trim().min(1).max(120)).optional(),
  allowSkip: z.boolean().default(true),
  allowNotApplicable: z.boolean().default(true),
  targetSectionHint: z
    .enum([
      "experience",
      "certification",
      "skills",
      "languages",
      "summary",
      "equipment",
    ])
    .optional(),
  followUpsWhenYes: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        prompt: z.string().trim().min(1).max(200),
        inputType: z.enum(["short_text", "date_range", "number", "yes_no"]),
        fieldKey: z.enum([
          "duration",
          "organization",
          "responsibilities",
          "metrics",
          "details",
        ]),
      })
    )
    .optional(),
});
export type FollowUpQuestion = z.infer<typeof FollowUpQuestionSchema>;

export const FollowUpAnswerSchema = z.object({
  questionId: z.string().trim().min(1).max(120),
  requirementId: z.string().trim().min(1).max(120),
  prompt: z.string().trim().max(280).optional(),
  status: z.enum(["answered", "skipped", "not_applicable"]),
  yesNo: z.boolean().optional(),
  selectedOptions: z.array(z.string().trim().max(120)).max(10).optional(),
  textValue: z.string().trim().max(500).optional(),
  numericValue: z.number().min(0).max(60).optional(),
  followUpDetails: z.record(z.string().max(40), z.string().trim().max(400)).optional(),
});
export type FollowUpAnswer = z.infer<typeof FollowUpAnswerSchema>;

export const TailoringChangeSchema = z.object({
  id: z.string().trim().min(1),
  section: z.string().trim().min(1),
  entryId: z.string().trim().min(1).nullable().optional(),
  bulletIndex: z.number().int().min(0).max(25).nullable().optional(),
  action: z.enum(["rewrite", "reorder", "include", "exclude", "reclassify"]),
  originalText: z.string().optional(),
  proposedText: z.string().optional(),
  editedText: z.string().nullable().optional(),
  matchedKeywords: z.array(z.string()).default([]),
  evidenceIds: z.array(z.string()),
  requirementIds: z.array(z.string()),
  reason: z.string().trim().min(1).max(500),
  status: z.enum(["pending", "accepted", "rejected", "edited"]).default("accepted"),
});
export type TailoringChange = z.infer<typeof TailoringChangeSchema>;

export interface TailoringDiagnostics {
  correlationId: string;
  selectedResumeId: string | null;
  baseResumeVersion: number | null;
  jobDescriptionLength: number;
  inputSectionCount: number;
  selectedEvidenceCount: number;
  aiProviderStatus: "gemini" | "groq" | "deterministic_fallback" | "unavailable";
  modelIdentifier: string | null;
  responseDurationMs: number;
  structuredValidationStatus: "valid" | "repaired" | "rejected" | "skipped";
  changedSectionCount: number;
  addedBulletCount: number;
  removedBulletCount: number;
  reorderedItemCount: number;
  rejectedClaimCount: number;
  malformedResponseCount?: number;
  validAiEditCount?: number;
  appliedAiEditCount?: number;
  deterministicChangeCount?: number;
  fallbackReason: string | null;
  databasePersistenceStatus: "not_persisted" | "saved" | "failed";
  renderedDocumentVersion: number | null;
  finalPageCount: number | null;
  tokenUsage?: {
    inputTokens?: number;
    outputTokens?: number;
    aiRequestCount: number;
  };
}

export const AnalyzeTailorRequestSchema = z.object({
  company_name: z.string().trim().max(160).optional(),
  role_title: z.string().trim().max(160).optional(),
  job_description: z.string().trim().min(20).max(20_000),
  source_resume_id: UuidSchema.optional(),
  use_ai: z.boolean().optional().default(true),
  follow_up_answers: z.array(FollowUpAnswerSchema).max(12).optional().default([]),
});
export type AnalyzeTailorRequest = z.infer<typeof AnalyzeTailorRequestSchema>;

export const TailorV2RequestSchema = z.object({
  company_name: z.string().trim().max(160).optional(),
  role_title: z.string().trim().max(160).optional(),
  job_description: z.string().trim().min(40).max(20_000),
  source_resume_id: UuidSchema.optional(),
  job_url: z
    .string()
    .trim()
    .url()
    .max(600)
    .refine((value) => /^https?:\/\//i.test(value), {
      message: "Job posting URL must use http:// or https://.",
    })
    .optional(),
  template_id: TemplateIdSchema.optional().default("classic"),
  spacing_mode: SpacingModeSchema.optional().default("auto"),
  follow_up_answers: z.array(FollowUpAnswerSchema).max(12).optional().default([]),
  save_confirmed_to_profile: z.boolean().optional().default(false),
  confirmed_profile_additions: z
    .array(
      z.object({
        item_type: z.enum(["experience", "certification", "skill"]),
        title: z.string().trim().min(1).max(240),
        subtitle: z.string().trim().max(240).nullable().optional(),
        start_date: z.string().trim().max(60).nullable().optional(),
        end_date: z.string().trim().max(60).nullable().optional(),
        bullets: z.array(z.string().trim().min(1).max(600)).max(8).optional().default([]),
        tags: z.array(z.string().trim().min(1).max(60)).max(20).optional().default([]),
      })
    )
    .max(6)
    .optional()
    .default([]),
  /** Preview-only generates tailored diff + snapshot locally without writing DB yet; Save/Persist commits once approved. */
  persist: z.boolean().optional().default(true),
  /** Optional explicit client request ID for idempotent save. */
  client_request_id: UuidSchema.optional(),
  /** Optional user-curated content/changes when saving from Review UI without burning an extra AI call. */
  approved_content: TailoredResumeContentSchema.optional(),
  approved_changes: z.array(TailoringChangeSchema).max(120).optional(),
  acknowledged_mismatch: z.boolean().optional().default(false),
  preserve_formatting: z.boolean().optional().default(false),
  excluded_entry_ids: z.array(z.string().trim().min(1)).max(100).optional().default([]),
  regenerate_section: z
    .enum(["summary", "experience", "projects", "skills", "certifications", "achievements"])
    .optional(),
  existing_draft_content: TailoredResumeContentSchema.optional(),
});
export type TailorV2Request = z.infer<typeof TailorV2RequestSchema>;

export interface TailoringSnapshotMetadata {
  sourceResumeId: string | null;
  sourceResumeVersion: number | null;
  tailoringStrategy: TailoringStrategy;
  generationStatus: "success" | "partial" | "no_meaningful_change" | "failed";
  statusMessage: string;
  targetJobTitle: string | null;
  targetCompany: string | null;
  engineVersion: string;
  compatibilityWarning: CompatibilityWarning;
  experienceReport: ExperienceCalculationReport;
  eligibility: EligibilityAnalysis;
  changes: TailoringChange[];
  unmatchedRequirements: string[];
  unresolvedQuestions: string[];
  rejectedClaims: Array<{ field: string; proposedText: string; reason: string }>;
}

export interface TailoringResponseBundle {
  strategy: TailoringStrategy;
  generationStatus: "success" | "partial" | "no_meaningful_change" | "failed";
  statusMessage: string;
  jobAnalysis: JobAnalysis;
  evidenceMatches: RequirementEvidenceMatch[];
  experienceReport: ExperienceCalculationReport;
  eligibility: EligibilityAnalysis;
  compatibilityWarning: CompatibilityWarning;
  followUpQuestions: FollowUpQuestion[];
  changes: TailoringChange[];
  originalContent: z.infer<typeof TailoredResumeContentSchema>;
  proposedContent: z.infer<typeof TailoredResumeContentSchema>;
  unmatchedRequirements: string[];
  unresolvedQuestions: string[];
  warnings: string[];
  rejectedClaims: Array<{ field: string; proposedText: string; reason: string }>;
  meaningfulChangeSummary: {
    hasMeaningfulChange: boolean;
    score: number;
    summaryChanged: boolean;
    bulletRewriteCount: number;
    skillReorderedCount: number;
    skillReclassifiedCount: number;
    sectionReorderedCount: number;
    excludedItemCount: number;
    includedItemCount: number;
    noOpReasons: string[];
  };
  diagnostics?: TailoringDiagnostics;
}

export const _unusedRecordSchemaCheck = MasterBankItemRecordSchema;
