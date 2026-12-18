import { Type, type Schema } from "@google/genai";
import { z } from "zod";
import { normalizeImportedUrl, safeResumeUrl } from "@/lib/resume/links";
import { RESUME_TEMPLATE_IDS, type TailorAIResponse } from "@/types/resume";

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

export const TemplateIdSchema = z.enum(RESUME_TEMPLATE_IDS);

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

export const UuidSchema = z.string().uuid();

const resumeUrl = z.string().trim().max(500).refine(
  (value) => !value || Boolean(safeResumeUrl(value)),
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
              "volunteer",
              "publication",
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
  company_name: z.string().trim().max(160).optional(),
  role_title: z.string().trim().max(160).optional(),
  job_description: z.string().trim().min(40).max(20_000),
  source_resume_id: UuidSchema.optional(),
  job_url: z.string().trim().url().max(600).optional(),
  template_id: TemplateIdSchema.optional().default("portfolio-v1"),
  spacing_mode: SpacingModeSchema.optional().default("auto"),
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
  detected_company_name: z.preprocess((v) => v ?? "", z.string().trim().max(160)),
  detected_role_title: z.preprocess((v) => v ?? "", z.string().trim().max(160)),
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
    "detected_company_name",
    "detected_role_title",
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
    detected_company_name: { type: Type.STRING },
    detected_role_title: { type: Type.STRING },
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
      enum: ["auto", "compact", "standard", "relaxed"],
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
  title: z.string().trim().max(240),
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
  z.object({ kind: z.literal("manual"), request_id: UuidSchema, title: z.string().trim().min(1).max(200).optional(), template_id: TemplateIdSchema.optional(), document: TailoredResumeContentSchema.optional() }),
  z.object({ kind: z.literal("import"), request_id: UuidSchema, draft: ParsedResumeDraftSchema }),
  z.object({ kind: z.literal("profile"), request_id: UuidSchema, template_id: TemplateIdSchema.optional() }),
  z.object({ kind: z.literal("duplicate"), request_id: UuidSchema, resume_id: UuidSchema }),
]);

export const BaseResumeCreateSchema = z.object({
  template_id: TemplateIdSchema.optional().default("portfolio-v1"),
  spacing_mode: SpacingModeSchema.optional().default("auto"),
});

export const OnboardingSubmitSchema = z
  .object({
    profile: ProfileUpdateSchema.extend({
      full_name: z.string().trim().min(1).max(160),
    }),
    items: z.array(MasterBankItemInputSchema).max(60).optional().default([]),
    template_id: TemplateIdSchema.optional().default("portfolio-v1"),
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
