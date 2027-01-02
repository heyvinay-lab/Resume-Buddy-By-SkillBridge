import { z } from "zod";
import { resolveActiveTemplateId } from "@/components/templates/registry";
import { normalizeImportedUrl } from "@/lib/resume/links";
import {
  ALL_RESUME_TEMPLATE_IDS,
  DEFAULT_TEMPLATE_ID,
  type ResumeAnalysis,
  type TailorAIResponse,
} from "@/types/resume";

// ============================================================================
// Shared Enum Schemas
// ============================================================================

export const MasterBankItemTypeSchema = z.enum([
  "education",
  "experience",
  "project",
  "skill",
  "certification",
  "achievement",
  "volunteer",
  "publication",
]);

export const SpacingModeSchema = z.enum([
  "auto",
  "compact",
  "standard",
  "relaxed",
]);

export const TemplateIdSchema = z
  .enum(ALL_RESUME_TEMPLATE_IDS)
  .transform((value) => resolveActiveTemplateId(value));

export const DiffStatusSchema = z.enum([
  "pending",
  "accepted",
  "rejected",
  "edited",
]);

export const DiffSectionSchema = z.enum([
  "summary",
  "experience",
  "project",
  "education",
  "skill",
  "certification",
  "achievement",
  "volunteer",
  "publication",
]);

export const UuidSchema = z.string().uuid();

const resumeUrl = z.string().trim().max(500).refine(
  (value) => !value || Boolean(normalizeImportedUrl(value)),
  "Enter a valid HTTP, HTTPS, or mailto link.",
);

export const SocialLinkSchema = z.object({
  id: UuidSchema,
  label: z.string().trim().max(60),
  url: resumeUrl.refine((value) => Boolean(value), "Enter a valid link URL."),
});

// ============================================================================
// Metadata & Entity Validation Schemas
// ============================================================================

export const LanguageEntrySchema = z.object({
  name: z.string().trim().min(1).max(80),
  proficiency: z.string().trim().min(1).max(80),
});

export const MasterBankMetadataSchema = z
  .object({
    live_url: resumeUrl.optional(),
    github_url: resumeUrl.optional(),
    secondary_github_url: resumeUrl.optional(),
    gpa_or_score: z.string().trim().max(120).optional(),
    issuer: z.string().trim().max(160).optional(),
    year_label: z.string().trim().max(80).optional(),
    credential_id: z.string().trim().max(120).optional(),
    visible: z.boolean().optional(),
  })
  .passthrough();

export const ProfileUpdateSchema = z
  .object({
    email: z.string().trim().email().nullable().optional(),
    full_name: z.string().trim().max(160).optional(),
    phone: z.string().trim().max(40).nullable().optional(),
    location: z.string().trim().max(160).nullable().optional(),
    linkedin_url: resumeUrl.nullable().optional(),
    github_url: resumeUrl.nullable().optional(),
    portfolio_url: resumeUrl.nullable().optional(),
    social_links: z.array(SocialLinkSchema).max(12).optional(),
    summary: z.string().trim().max(2500).nullable().optional(),
    languages: z.array(LanguageEntrySchema).max(12).optional(),
  })
  .strict();

export const MasterBankItemInputSchema = z.object({
  item_type: MasterBankItemTypeSchema,
  title: z.string().trim().min(1).max(240),
  subtitle: z.string().trim().max(240).nullable().optional(),
  location: z.string().trim().max(160).nullable().optional(),
  start_date: z.string().trim().max(60).nullable().optional(),
  end_date: z.string().trim().max(60).nullable().optional(),
  is_current: z.boolean().optional().default(false),
  bullets: z.array(z.string().trim().min(1).max(800)).max(20).optional().default([]),
  tags: z.array(z.string().trim().min(1).max(80)).max(60).optional().default([]),
  metadata: MasterBankMetadataSchema.optional().default({}),
  sort_order: z.number().int().min(0).max(10_000).optional().default(0),
});

export const MasterBankPostSchema = z.union([
  MasterBankItemInputSchema,
  z.object({
    profile: ProfileUpdateSchema.optional(),
    items: z.array(MasterBankItemInputSchema).min(1).max(60),
  }),
]);

export const MasterBankItemPatchFieldsSchema = z
  .object({
    item_type: MasterBankItemTypeSchema.optional(),
    title: z.string().trim().min(1).max(240).optional(),
    subtitle: z.string().trim().max(240).nullable().optional(),
    location: z.string().trim().max(160).nullable().optional(),
    start_date: z.string().trim().max(60).nullable().optional(),
    end_date: z.string().trim().max(60).nullable().optional(),
    is_current: z.boolean().optional(),
    bullets: z.array(z.string().trim().min(1).max(800)).max(20).optional(),
    tags: z.array(z.string().trim().min(1).max(80)).max(60).optional(),
    metadata: MasterBankMetadataSchema.optional(),
    sort_order: z.number().int().min(0).max(10_000).optional(),
  })
  .strict();

export const MasterBankPatchSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("profile"),
    profile: ProfileUpdateSchema,
  }),
  z.object({
    kind: z.literal("item"),
    id: UuidSchema,
    updates: MasterBankItemPatchFieldsSchema,
  }),
  z.object({
    kind: z.literal("reorder"),
    items: z
      .array(
        z.object({
          id: UuidSchema,
          sort_order: z.number().int().min(0).max(10_000),
        })
      )
      .min(1)
      .max(100),
  }),
]);

// ============================================================================
// PDF Parsed Draft Schema (AI Extraction -> User Review)
// ============================================================================

const IMPORTED_ITEM_TYPE_ALIASES: Record<
  string,
  z.infer<typeof MasterBankItemTypeSchema>
> = {
  education: "education",
  educations: "education",
  academic: "education",
  academics: "education",
  experience: "experience",
  experiences: "experience",
  work: "experience",
  employment: "experience",
  project: "project",
  projects: "project",
  skill: "skill",
  skills: "skill",
  technical_skills: "skill",
  certification: "certification",
  certifications: "certification",
  certificate: "certification",
  certificates: "certification",
  achievement: "achievement",
  achievements: "achievement",
  award: "achievement",
  awards: "achievement",
  honor: "achievement",
  honors: "achievement",
  volunteer: "volunteer",
  volunteering: "volunteer",
  volunteer_experience: "volunteer",
  publication: "publication",
  publications: "publication",
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function cleanStr(value: unknown, maxLen: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : null;
}

function cleanStrArray(value: unknown, maxItemLen: number, maxItems: number): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const entry of value) {
    const cleaned = cleanStr(entry, maxItemLen);
    if (cleaned) out.push(cleaned);
    if (out.length >= maxItems) break;
  }
  return out;
}

function cleanImportedUrl(value: unknown): string | null {
  return typeof value === "string" ? normalizeImportedUrl(value) : null;
}

function normalizeRawParsedResumeDraft(raw: unknown): unknown {
  const root = asRecord(raw);
  if (!root || (!("profile" in root) && !("items" in root))) return raw;

  const rawProfile = asRecord(root.profile) ?? {};
  const rawEmail = cleanStr(rawProfile.email, 200);
  const email = rawEmail ? rawEmail.replace(/^mailto:/i, "").trim().slice(0, 200) || null : null;

  const languages = Array.isArray(rawProfile.languages)
    ? rawProfile.languages
        .flatMap((entry) => {
          const obj = asRecord(entry);
          if (!obj) return [];
          const name = cleanStr(obj.name ?? obj.language, 80);
          const proficiency = cleanStr(obj.proficiency ?? obj.level, 80);
          return name && proficiency ? [{ name, proficiency }] : [];
        })
        .slice(0, 12)
    : [];

  const profile = {
    full_name: cleanStr(rawProfile.full_name ?? rawProfile.name, 160) ?? "",
    email,
    phone: cleanStr(rawProfile.phone, 50),
    location: cleanStr(rawProfile.location, 160),
    linkedin_url: cleanImportedUrl(rawProfile.linkedin_url),
    github_url: cleanImportedUrl(rawProfile.github_url),
    portfolio_url: cleanImportedUrl(rawProfile.portfolio_url ?? rawProfile.website_url),
    summary: cleanStr(rawProfile.summary, 2000),
    languages,
  };

  const rawItems = Array.isArray(root.items) ? root.items : [];
  const items: Array<Record<string, unknown>> = [];

  for (let idx = 0; idx < rawItems.length && items.length < 60; idx++) {
    const obj = asRecord(rawItems[idx]);
    if (!obj) continue;

    const rawType = typeof obj.item_type === "string"
      ? obj.item_type.trim().toLowerCase().replace(/[\s-]+/g, "_")
      : typeof obj.type === "string"
        ? obj.type.trim().toLowerCase().replace(/[\s-]+/g, "_")
        : "";
    const itemType = IMPORTED_ITEM_TYPE_ALIASES[rawType];
    if (!itemType) continue;

    const bullets = cleanStrArray(
      obj.bullets ?? obj.details ?? obj.highlights ?? obj.responsibilities,
      800,
      20
    );
    const tags = cleanStrArray(obj.tags ?? obj.skills ?? obj.keywords, 80, 40);
    const rawTitle = cleanStr(
      obj.title ?? obj.role ?? obj.position ?? obj.degree ?? obj.project_name ?? obj.name,
      240
    );
    const title = rawTitle ?? (itemType === "skill" && tags.length > 0 ? "Skills" : null);
    if (!title) continue;

    const rawMeta = asRecord(obj.metadata) ?? {};
    const metadata: Record<string, string | boolean> = {};

    const liveUrl = cleanImportedUrl(rawMeta.live_url ?? obj.live_url);
    if (liveUrl) metadata.live_url = liveUrl;
    const githubUrl = cleanImportedUrl(rawMeta.github_url ?? obj.github_url);
    if (githubUrl) metadata.github_url = githubUrl;
    const secondaryGithubUrl = cleanImportedUrl(
      rawMeta.secondary_github_url ?? obj.secondary_github_url
    );
    if (secondaryGithubUrl) metadata.secondary_github_url = secondaryGithubUrl;

    const gpaOrScore = cleanStr(rawMeta.gpa_or_score ?? obj.gpa_or_score, 120);
    if (gpaOrScore) metadata.gpa_or_score = gpaOrScore;
    const issuer = cleanStr(rawMeta.issuer ?? obj.issuer, 160);
    if (issuer) metadata.issuer = issuer;
    const yearLabel = cleanStr(rawMeta.year_label ?? obj.year_label, 80);
    if (yearLabel) metadata.year_label = yearLabel;
    const credentialId = cleanStr(rawMeta.credential_id ?? obj.credential_id, 120);
    if (credentialId) metadata.credential_id = credentialId;
    if (typeof rawMeta.visible === "boolean") metadata.visible = rawMeta.visible;

    const rawSortOrder = obj.sort_order;
    const sortOrder =
      typeof rawSortOrder === "number" &&
      Number.isInteger(rawSortOrder) &&
      rawSortOrder >= 0 &&
      rawSortOrder <= 10_000
        ? rawSortOrder
        : Math.min(idx, 10_000);

    items.push({
      item_type: itemType,
      title,
      subtitle: cleanStr(
        obj.subtitle ?? obj.company ?? obj.organization ?? obj.institution ?? obj.employer,
        240
      ),
      location: cleanStr(obj.location, 160),
      start_date: cleanStr(obj.start_date ?? obj.start_year, 60),
      end_date: cleanStr(obj.end_date ?? obj.end_year, 60),
      is_current: obj.is_current === true,
      bullets,
      tags,
      metadata,
      sort_order: sortOrder,
    });
  }

  return { profile, items };
}

const RawParsedResumeDraftSchema = z.object({
  profile: z.object({
    full_name: z.string().trim().max(160).default(""),
    email: z.string().trim().max(200).nullable().default(null),
    phone: z.string().trim().max(50).nullable().default(null),
    location: z.string().trim().max(160).nullable().default(null),
    linkedin_url: resumeUrl.nullable().default(null),
    github_url: resumeUrl.nullable().default(null),
    portfolio_url: resumeUrl.nullable().default(null),
    summary: z.string().trim().max(2000).nullable().default(null),
    languages: z.array(LanguageEntrySchema).max(12).default([]),
  }),
  items: z.array(MasterBankItemInputSchema).max(60).default([]),
});

export const ParsedResumeDraftSchema = z.preprocess(
  normalizeRawParsedResumeDraft,
  RawParsedResumeDraftSchema
);

export type ParsedResumeDraft = z.infer<typeof RawParsedResumeDraftSchema>;

export const ResumeRawTextIngestSchema = z.object({
  raw_text: z.string().max(40_000),
  auto_save: z.boolean().optional().default(false),
});

// ============================================================================
// Tailoring Request & Strict TailorAIResponse Schema
// ============================================================================

export const TailorRequestSchema = z.object({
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
  template_id: TemplateIdSchema.optional().default(DEFAULT_TEMPLATE_ID),
  spacing_mode: SpacingModeSchema.optional().default("auto"),
});

export const MissingSkillItemSchema = z.object({
  skill: z.string().trim().min(1).max(120),
  importance: z.enum(["required", "preferred"]),
  context: z.string().trim().min(1).max(300),
});

export const JobAnalysisAIEnrichmentSchema = z.object({
  jobTitle: z.string().trim().max(160).nullable(),
  companyName: z.string().trim().max(160).nullable().optional(),
  jobFamily: z.string().trim().max(120).nullable(),
  industry: z.string().trim().max(120).nullable(),
  seniority: z.string().trim().max(80).nullable(),
  requirements: z.array(
    z.object({
      category: z.enum([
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
      ]),
      priority: z.enum(["mandatory", "preferred", "optional", "unclear"]),
      requirement: z.string().trim().min(1).max(320),
      sourceText: z.string().trim().min(1).max(500),
      minimumYears: z.number().min(0).max(50).nullable().optional(),
      maximumYears: z.number().min(0).max(50).nullable().optional(),
    })
  ),
  responsibilities: z.array(z.string().trim().min(1).max(320)).max(25),
  contradictions: z.array(z.string().trim().min(1).max(320)).max(12),
  ambiguities: z.array(z.string().trim().min(1).max(320)).max(12),
});

export const TailorAIResponseSchema: z.ZodType<TailorAIResponse> = z.object({
  constraints: z.object({
    grounding_mode: z.literal("strict_master_bank_only"),
    allow_fabricated_entities: z.literal(false),
    max_page_budget: z.number().int().min(1).max(3),
    max_experience_items: z.number().int().min(0).max(8),
    max_project_items: z.number().int().min(0).max(8),
    max_bullets_per_item: z.number().int().min(1).max(8),
  }),
  detected_company_name: z.preprocess((v) => v ?? "", z.string().trim().max(160)),
  detected_role_title: z.preprocess((v) => v ?? "", z.string().trim().max(160)),
  selected_item_ids: z.object({
    experience: z.array(z.string().trim().min(1)),
    projects: z.array(z.string().trim().min(1)),
    education: z.array(z.string().trim().min(1)),
    skills: z.array(z.string().trim().min(1)),
    certifications: z.array(z.string().trim().min(1)),
    achievements: z.array(z.string().trim().min(1)),
    volunteer: z.array(z.string().trim().min(1)).optional(),
    publications: z.array(z.string().trim().min(1)).optional(),
  }),
  recommended_spacing_mode: SpacingModeSchema,
  tailored_summary: z.object({
    original_text: z.string(),
    suggested_text: z.string().trim().min(1).max(1200),
    matched_keywords: z.array(z.string().trim().min(1)),
    rationale: z.string().trim().min(1).max(600),
  }),
  bullet_diffs: z.array(
    z.object({
      diff_id: z.string().trim().min(1),
      section: z.enum([
        "experience",
        "project",
        "education",
        "skill",
        "certification",
        "achievement",
        "volunteer",
        "publication",
      ]),
      source_item_id: z.string().trim().min(1),
      bullet_index: z.number().int().min(0).max(20),
      original_text: z.string(),
      suggested_text: z.string().trim().min(1).max(600),
      matched_keywords: z.array(z.string().trim().min(1)),
      rationale: z.string().trim().min(1).max(500),
    })
  ),
  skill_order: z.array(
    z.object({
      source_item_id: z.string().trim().min(1),
      prioritized_tags: z.array(z.string().trim().min(1)),
    })
  ),
  ats_score_before: z.preprocess((v) => Math.round(Number(v ?? 0)), z.number().int().min(0).max(100)),
  ats_score_after: z.preprocess((v) => Math.round(Number(v ?? 0)), z.number().int().min(0).max(100)),
  matched_keywords: z.array(z.string().trim().min(1)),
  missing_skills: z.array(MissingSkillItemSchema),
});

// ============================================================================
// Resumes & Applications API Schemas
// ============================================================================

export const DiffItemSchema = z
  .object({
    id: z.string().trim().min(1),
    section: DiffSectionSchema,
    source_item_id: z.string().trim().min(1).nullable(),
    bullet_index: z.number().int().min(0).max(20).nullable(),
    original_text: z.string(),
    suggested_text: z.string().trim().max(1200),
    edited_text: z.string().trim().max(1200).nullable().optional(),
    matched_keywords: z.array(z.string().trim().min(1)),
    rationale: z.string().trim().min(1).max(600),
    status: DiffStatusSchema,
  })
  .refine(
    (item) =>
      item.suggested_text.trim().length > 0 ||
      (item.original_text.trim().length > 0 && item.section !== "summary"),
    {
      message: "Suggested text cannot be empty unless removing an existing bullet.",
    }
  );

export const MasterBankItemRecordSchema = z.object({
  id: z.string().trim().min(1),
  user_id: z.string().trim().min(1),
  item_type: MasterBankItemTypeSchema,
  title: z.string().trim().max(240),
  subtitle: z.string().trim().max(240).nullable(),
  location: z.string().trim().max(160).nullable(),
  start_date: z.string().trim().max(60).nullable(),
  end_date: z.string().trim().max(60).nullable(),
  is_current: z.boolean(),
  bullets: z.array(z.string().trim().max(800)).max(20),
  tags: z.array(z.string().trim().max(80)).max(60),
  metadata: MasterBankMetadataSchema,
  sort_order: z.number().int(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const ResumeLayoutSchema = z.object({
  section_order: z.array(z.string().min(1).max(60)).max(30),
  hidden_sections: z.array(z.string().min(1).max(60)).max(30),
  font: z.enum(["default", "serif", "mono"]),
  font_size: z.number().min(9).max(14),
  accent_color: z.string().regex(/^#[a-f0-9]{6}$/i),
  margin_mm: z.number().int().min(8).max(25),
  section_gap: z.number().int().min(6).max(32),
  line_height: z.number().min(1.15).max(1.75).optional(),
  entry_gap: z.number().int().min(3).max(24).optional(),
  paragraph_gap: z.number().int().min(1).max(14).optional(),
  heading_scale: z.number().min(0.9).max(1.3).optional(),
  fit_mode: z.enum(["smart", "compact", "manual"]).optional(),
  paper_size: z.enum(["a4", "letter"]).optional(),
}).strict();

export const TailoredResumeContentSchema = z.object({
  contact: z.object({
    full_name: z.string().trim().max(160),
    email: z.string().trim().max(200).nullable(),
    phone: z.string().trim().max(50).nullable(),
    location: z.string().trim().max(160).nullable(),
    linkedin_url: resumeUrl.nullable(),
    github_url: resumeUrl.nullable(),
    portfolio_url: resumeUrl.nullable(),
    social_links: z.array(z.object({ id: UuidSchema, label: z.string().trim().max(60), url: resumeUrl })).max(12).optional(),
  }),
  qr_target_url: resumeUrl.nullable(),
  summary: z.string().trim().max(2500),
  experience: z.array(MasterBankItemRecordSchema).max(100),
  projects: z.array(MasterBankItemRecordSchema).max(100),
  education: z.array(MasterBankItemRecordSchema).max(100),
  skills: z.array(MasterBankItemRecordSchema).max(100),
  certifications: z.array(MasterBankItemRecordSchema).max(100),
  achievements: z.array(MasterBankItemRecordSchema).max(100),
  languages: z.array(z.object({ id: UuidSchema.optional(), name: z.string().trim().max(80), proficiency: z.string().trim().max(80) })).max(12),
  volunteer: z.array(MasterBankItemRecordSchema).max(100).optional(),
  publications: z.array(MasterBankItemRecordSchema).max(100).optional(),
  custom_sections: z.array(z.object({
    id: UuidSchema,
    title: z.string().trim().max(100),
    entries: z.array(z.object({
      id: UuidSchema, title: z.string().trim().max(240), description: z.string().trim().max(2500),
    })).max(20),
  })).max(12).optional(),
  layout: ResumeLayoutSchema.optional(),
  tailoring_meta: z.record(z.string(), z.unknown()).optional(),
  analysis_snapshot: z
    .custom<ResumeAnalysis>(
      (v) => typeof v === "object" && v !== null && !Array.isArray(v)
    )
    .nullable()
    .optional(),
});

export const ResumePatchSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    revision: z.number().int().nonnegative().optional(),
    template_id: TemplateIdSchema.optional(),
    spacing_mode: SpacingModeSchema.optional(),
    diff_items: z.array(DiffItemSchema).max(100).optional(),
    tailored_content: TailoredResumeContentSchema.optional(),
  })
  .strict();

export const ResumeCreateSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("manual"),
    request_id: UuidSchema,
    title: z.string().trim().min(1).max(200).optional(),
    template_id: TemplateIdSchema.optional(),
    spacing_mode: SpacingModeSchema.optional(),
    layout: ResumeLayoutSchema.partial().optional(),
    document: TailoredResumeContentSchema.optional(),
    resume_kind: z.enum(["manual", "tailored"]).optional(),
    job_title: z.string().trim().max(200).nullable().optional(),
    job_description: z.string().trim().max(20_000).nullable().optional(),
    source_resume_id: UuidSchema.optional(),
  }),
  z.object({ kind: z.literal("import"), request_id: UuidSchema, draft: ParsedResumeDraftSchema }),
  z.object({
    kind: z.literal("profile"),
    request_id: UuidSchema,
    template_id: TemplateIdSchema.optional(),
    spacing_mode: SpacingModeSchema.optional(),
    layout: ResumeLayoutSchema.partial().optional(),
  }),
  z.object({ kind: z.literal("duplicate"), request_id: UuidSchema, resume_id: UuidSchema }),
]);

export const BaseResumeCreateSchema = z.object({
  template_id: TemplateIdSchema.optional().default(DEFAULT_TEMPLATE_ID),
  spacing_mode: SpacingModeSchema.optional().default("auto"),
});

export const OnboardingSubmitSchema = z
  .object({
    request_id: UuidSchema.optional(),
    save_to_profile: z.boolean().optional().default(true),
    resume_kind: z.enum(["base", "manual"]).optional(),
    resume_title: z.string().trim().min(1).max(200).optional(),
    profile: ProfileUpdateSchema.extend({
      full_name: z.string().trim().min(1).max(160),
    }),
    items: z.array(MasterBankItemInputSchema).max(60).optional().default([]),
    template_id: TemplateIdSchema.optional().default(DEFAULT_TEMPLATE_ID),
  })
  .refine(
    (val) =>
      val.items.length > 0 ||
      Boolean(val.profile.summary && val.profile.summary.trim().length > 0),
    {
      message:
        "Add a short professional summary or at least one career item to complete onboarding.",
    }
  );

export const OnboardingRedactionContextSchema = z
  .object({
    full_name: z.string().trim().max(160).nullable().optional(),
    email: z.string().trim().max(200).nullable().optional(),
    phone: z.string().trim().max(50).nullable().optional(),
    location: z.string().trim().max(160).nullable().optional(),
    linkedin_url: z.string().trim().max(500).nullable().optional(),
    github_url: z.string().trim().max(500).nullable().optional(),
    portfolio_url: z.string().trim().max(500).nullable().optional(),
    social_links: z
      .array(
        z
          .object({
            url: z.string().trim().max(500).nullable().optional(),
          })
          .strict()
      )
      .max(12)
      .optional(),
  })
  .strict();

export type OnboardingRedactionContext = z.infer<typeof OnboardingRedactionContextSchema>;

export const OnboardingAssistRequestSchema = z.object({
  mode: z.enum(["improve_writing", "suggest_summary", "project_bullets"]),
  objective: z
    .enum([
      "improve_clarity",
      "make_concise",
      "fix_grammar",
      "stronger_verbs",
      "make_professional",
    ])
    .optional()
    .default("improve_clarity"),
  text: z.string().trim().max(1500),
  target_role: z.string().trim().max(120).optional().default(""),
  career_stage: z
    .enum([
      "school_student",
      "college_student",
      "recent_graduate",
      "working_professional",
      "freelancer",
      "career_switcher",
    ])
    .nullable()
    .optional(),
  skills: z.array(z.string().trim().min(1).max(60)).max(15).optional().default([]),
  redaction_context: OnboardingRedactionContextSchema.optional(),
});

export const OnboardingAssistResponseSchema = z.object({
  original_text: z.string().trim().max(1500),
  suggested_text: z.string().trim().max(1200).optional(),
  suggested_bullets: z.array(z.string().trim().min(1).max(320)).max(5).optional(),
  rationale: z.string().trim().min(1).max(400),
  unchanged: z.boolean().optional(),
});

export type OnboardingAssistRequest = z.infer<typeof OnboardingAssistRequestSchema>;
export type OnboardingAssistResponse = z.infer<typeof OnboardingAssistResponseSchema>;
