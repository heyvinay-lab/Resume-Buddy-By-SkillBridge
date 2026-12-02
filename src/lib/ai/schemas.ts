import { Type, type Schema } from "@google/genai";
import { z } from "zod";
import type { TailorAIResponse } from "@/types/resume";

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
]);

export const SpacingModeSchema = z.enum(["compact", "standard", "relaxed"]);

export const TemplateIdSchema = z.enum(["portfolio-v1", "classic-ats"]);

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
]);

export const ApplicationStatusSchema = z.enum([
  "Saved",
  "Applied",
  "Interviewing",
  "Offer",
  "Rejected",
]);

export const UuidSchema = z.string().uuid();

// ============================================================================
// Metadata & Entity Validation Schemas
// ============================================================================

export const LanguageEntrySchema = z.object({
  name: z.string().trim().min(1).max(80),
  proficiency: z.string().trim().min(1).max(80),
});

export const MasterBankMetadataSchema = z
  .object({
    live_url: z.string().trim().max(500).optional(),
    github_url: z.string().trim().max(500).optional(),
    secondary_github_url: z.string().trim().max(500).optional(),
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
    linkedin_url: z.string().trim().max(500).nullable().optional(),
    github_url: z.string().trim().max(500).nullable().optional(),
    portfolio_url: z.string().trim().max(500).nullable().optional(),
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
  tags: z.array(z.string().trim().min(1).max(80)).max(40).optional().default([]),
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
    tags: z.array(z.string().trim().min(1).max(80)).max(40).optional(),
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

export const ParsedResumeDraftSchema = z.object({
  profile: z.object({
    full_name: z.string().trim().max(160).default(""),
    email: z.string().trim().max(200).nullable().default(null),
    phone: z.string().trim().max(50).nullable().default(null),
    location: z.string().trim().max(160).nullable().default(null),
    linkedin_url: z.string().trim().max(500).nullable().default(null),
    github_url: z.string().trim().max(500).nullable().default(null),
    portfolio_url: z.string().trim().max(500).nullable().default(null),
    summary: z.string().trim().max(2000).nullable().default(null),
    languages: z.array(LanguageEntrySchema).max(12).default([]),
  }),
  items: z.array(MasterBankItemInputSchema).max(60).default([]),
});

export type ParsedResumeDraft = z.infer<typeof ParsedResumeDraftSchema>;

export const ResumeRawTextIngestSchema = z.object({
  raw_text: z.string().max(120_000),
  auto_save: z.boolean().optional().default(false),
});

export const parsedResumeGeminiSchema: Schema = {
  type: Type.OBJECT,
  required: ["profile", "items"],
  properties: {
    profile: {
      type: Type.OBJECT,
      required: ["full_name", "languages"],
      properties: {
        full_name: { type: Type.STRING },
        email: { type: Type.STRING, nullable: true },
        phone: { type: Type.STRING, nullable: true },
        location: { type: Type.STRING, nullable: true },
        linkedin_url: { type: Type.STRING, nullable: true },
        github_url: { type: Type.STRING, nullable: true },
        portfolio_url: { type: Type.STRING, nullable: true },
        summary: { type: Type.STRING, nullable: true },
        languages: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ["name", "proficiency"],
            properties: {
              name: { type: Type.STRING },
              proficiency: { type: Type.STRING },
            },
          },
        },
      },
    },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ["item_type", "title", "bullets", "tags"],
        properties: {
          item_type: {
            type: Type.STRING,
            format: "enum",
            enum: [
              "education",
              "experience",
              "project",
              "skill",
              "certification",
              "achievement",
            ],
          },
          title: { type: Type.STRING },
          subtitle: { type: Type.STRING, nullable: true },
          location: { type: Type.STRING, nullable: true },
          start_date: { type: Type.STRING, nullable: true },
          end_date: { type: Type.STRING, nullable: true },
          is_current: { type: Type.BOOLEAN },
          bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
          tags: { type: Type.ARRAY, items: { type: Type.STRING } },
          metadata: {
            type: Type.OBJECT,
            properties: {
              live_url: { type: Type.STRING },
              github_url: { type: Type.STRING },
              gpa_or_score: { type: Type.STRING },
              issuer: { type: Type.STRING },
              year_label: { type: Type.STRING },
            },
          },
        },
      },
    },
  },
};

// ============================================================================
// Tailoring Request & Strict TailorAIResponse Schema
// ============================================================================

export const TailorRequestSchema = z.object({
  company_name: z.string().trim().min(1).max(160),
  role_title: z.string().trim().min(1).max(160),
  job_description: z.string().trim().min(40).max(20_000),
  job_url: z.string().trim().url().max(600).optional(),
  template_id: TemplateIdSchema.optional().default("portfolio-v1"),
  spacing_mode: SpacingModeSchema.optional(),
});

export const MissingSkillItemSchema = z.object({
  skill: z.string().trim().min(1).max(120),
  importance: z.enum(["required", "preferred"]),
  context: z.string().trim().min(1).max(300),
});

export const TailorAIResponseSchema: z.ZodType<TailorAIResponse> = z.object({
  constraints: z.object({
    grounding_mode: z.literal("strict_master_bank_only"),
    allow_fabricated_entities: z.literal(false),
    max_page_budget: z.literal(1),
    max_experience_items: z.number().int().min(0).max(6),
    max_project_items: z.number().int().min(0).max(6),
    max_bullets_per_item: z.number().int().min(1).max(6),
  }),
  selected_item_ids: z.object({
    experience: z.array(z.string().trim().min(1)),
    projects: z.array(z.string().trim().min(1)),
    education: z.array(z.string().trim().min(1)),
    skills: z.array(z.string().trim().min(1)),
    certifications: z.array(z.string().trim().min(1)),
    achievements: z.array(z.string().trim().min(1)),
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
  ats_score_before: z.number().int().min(0).max(100),
  ats_score_after: z.number().int().min(0).max(100),
  matched_keywords: z.array(z.string().trim().min(1)),
  missing_skills: z.array(MissingSkillItemSchema),
});

export const tailorResponseGeminiSchema: Schema = {
  type: Type.OBJECT,
  required: [
    "constraints",
    "selected_item_ids",
    "recommended_spacing_mode",
    "tailored_summary",
    "bullet_diffs",
    "skill_order",
    "ats_score_before",
    "ats_score_after",
    "matched_keywords",
    "missing_skills",
  ],
  properties: {
    constraints: {
      type: Type.OBJECT,
      required: [
        "grounding_mode",
        "allow_fabricated_entities",
        "max_page_budget",
        "max_experience_items",
        "max_project_items",
        "max_bullets_per_item",
      ],
      properties: {
        grounding_mode: {
          type: Type.STRING,
          format: "enum",
          enum: ["strict_master_bank_only"],
        },
        allow_fabricated_entities: { type: Type.BOOLEAN },
        max_page_budget: { type: Type.INTEGER },
        max_experience_items: { type: Type.INTEGER },
        max_project_items: { type: Type.INTEGER },
        max_bullets_per_item: { type: Type.INTEGER },
      },
    },
    selected_item_ids: {
      type: Type.OBJECT,
      required: [
        "experience",
        "projects",
        "education",
        "skills",
        "certifications",
        "achievements",
      ],
      properties: {
        experience: { type: Type.ARRAY, items: { type: Type.STRING } },
        projects: { type: Type.ARRAY, items: { type: Type.STRING } },
        education: { type: Type.ARRAY, items: { type: Type.STRING } },
        skills: { type: Type.ARRAY, items: { type: Type.STRING } },
        certifications: { type: Type.ARRAY, items: { type: Type.STRING } },
        achievements: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
    },
    recommended_spacing_mode: {
      type: Type.STRING,
      format: "enum",
      enum: ["compact", "standard", "relaxed"],
    },
    tailored_summary: {
      type: Type.OBJECT,
      required: [
        "original_text",
        "suggested_text",
        "matched_keywords",
        "rationale",
      ],
      properties: {
        original_text: { type: Type.STRING },
        suggested_text: { type: Type.STRING },
        matched_keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
        rationale: { type: Type.STRING },
      },
    },
    bullet_diffs: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: [
          "diff_id",
          "section",
          "source_item_id",
          "bullet_index",
          "original_text",
          "suggested_text",
          "matched_keywords",
          "rationale",
        ],
        properties: {
          diff_id: { type: Type.STRING },
          section: {
            type: Type.STRING,
            format: "enum",
            enum: [
              "experience",
              "project",
              "education",
              "skill",
              "certification",
              "achievement",
            ],
          },
          source_item_id: { type: Type.STRING },
          bullet_index: { type: Type.INTEGER },
          original_text: { type: Type.STRING },
          suggested_text: { type: Type.STRING },
          matched_keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
          rationale: { type: Type.STRING },
        },
      },
    },
    skill_order: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ["source_item_id", "prioritized_tags"],
        properties: {
          source_item_id: { type: Type.STRING },
          prioritized_tags: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
      },
    },
    ats_score_before: { type: Type.INTEGER },
    ats_score_after: { type: Type.INTEGER },
    matched_keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
    missing_skills: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ["skill", "importance", "context"],
        properties: {
          skill: { type: Type.STRING },
          importance: {
            type: Type.STRING,
            format: "enum",
            enum: ["required", "preferred"],
          },
          context: { type: Type.STRING },
        },
      },
    },
  },
};

// ============================================================================
// Resumes & Applications API Schemas
// ============================================================================

export const DiffItemSchema = z.object({
  id: z.string().trim().min(1),
  section: DiffSectionSchema,
  source_item_id: z.string().trim().min(1).nullable(),
  bullet_index: z.number().int().min(0).max(20).nullable(),
  original_text: z.string(),
  suggested_text: z.string().trim().min(1).max(1200),
  edited_text: z.string().trim().max(1200).nullable().optional(),
  matched_keywords: z.array(z.string().trim().min(1)),
  rationale: z.string().trim().min(1).max(600),
  status: DiffStatusSchema,
});

export const MasterBankItemRecordSchema = z.object({
  id: z.string().trim().min(1),
  user_id: z.string().trim().min(1),
  item_type: MasterBankItemTypeSchema,
  title: z.string().trim().min(1).max(240),
  subtitle: z.string().trim().max(240).nullable(),
  location: z.string().trim().max(160).nullable(),
  start_date: z.string().trim().max(60).nullable(),
  end_date: z.string().trim().max(60).nullable(),
  is_current: z.boolean(),
  bullets: z.array(z.string().trim().max(800)).max(20),
  tags: z.array(z.string().trim().max(80)).max(40),
  metadata: MasterBankMetadataSchema,
  sort_order: z.number().int(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const TailoredResumeContentSchema = z.object({
  contact: z.object({
    full_name: z.string().trim().max(160),
    email: z.string().trim().max(200).nullable(),
    phone: z.string().trim().max(50).nullable(),
    location: z.string().trim().max(160).nullable(),
    linkedin_url: z.string().trim().max(500).nullable(),
    github_url: z.string().trim().max(500).nullable(),
    portfolio_url: z.string().trim().max(500).nullable(),
  }),
  qr_target_url: z.string().trim().max(500).nullable(),
  summary: z.string().trim().max(2500),
  experience: z.array(MasterBankItemRecordSchema).max(10),
  projects: z.array(MasterBankItemRecordSchema).max(10),
  education: z.array(MasterBankItemRecordSchema).max(10),
  skills: z.array(MasterBankItemRecordSchema).max(15),
  certifications: z.array(MasterBankItemRecordSchema).max(10),
  achievements: z.array(MasterBankItemRecordSchema).max(10),
  languages: z.array(LanguageEntrySchema).max(12),
});

export const ResumePatchSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    template_id: TemplateIdSchema.optional(),
    spacing_mode: SpacingModeSchema.optional(),
    diff_items: z.array(DiffItemSchema).max(100).optional(),
    tailored_content: TailoredResumeContentSchema.optional(),
  })
  .strict();

export const ApplicationCreateSchema = z.object({
  company_name: z.string().trim().min(1).max(160),
  role_title: z.string().trim().min(1).max(160),
  job_description: z.string().trim().max(25_000).optional().default(""),
  job_url: z.string().trim().url().max(600).nullable().optional(),
  status: ApplicationStatusSchema.optional().default("Saved"),
  applied_at: z.string().datetime().nullable().optional(),
  notes: z.string().trim().max(10_000).nullable().optional(),
  tailored_resume_id: UuidSchema.nullable().optional(),
});

export const ApplicationPatchSchema = z
  .object({
    company_name: z.string().trim().min(1).max(160).optional(),
    role_title: z.string().trim().min(1).max(160).optional(),
    job_description: z.string().trim().max(25_000).optional(),
    job_url: z.string().trim().url().max(600).nullable().optional(),
    status: ApplicationStatusSchema.optional(),
    applied_at: z.string().datetime().nullable().optional(),
    notes: z.string().trim().max(10_000).nullable().optional(),
    tailored_resume_id: UuidSchema.nullable().optional(),
  })
  .strict();
