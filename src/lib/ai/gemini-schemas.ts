import "server-only";

import { Type, type Schema } from "@google/genai";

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

export const jobAnalysisGeminiSchema: Schema = {
  type: Type.OBJECT,
  required: [
    "jobTitle",
    "jobFamily",
    "industry",
    "seniority",
    "requirements",
    "responsibilities",
    "contradictions",
    "ambiguities",
  ],
  properties: {
    jobTitle: { type: Type.STRING, nullable: true },
    companyName: { type: Type.STRING, nullable: true },
    jobFamily: { type: Type.STRING, nullable: true },
    industry: { type: Type.STRING, nullable: true },
    seniority: { type: Type.STRING, nullable: true },
    requirements: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ["category", "priority", "requirement", "sourceText"],
        properties: {
          category: {
            type: Type.STRING,
            format: "enum",
            enum: [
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
            ],
          },
          priority: {
            type: Type.STRING,
            format: "enum",
            enum: ["mandatory", "preferred", "optional", "unclear"],
          },
          requirement: { type: Type.STRING },
          sourceText: { type: Type.STRING },
          minimumYears: { type: Type.NUMBER, nullable: true },
          maximumYears: { type: Type.NUMBER, nullable: true },
        },
      },
    },
    responsibilities: { type: Type.ARRAY, items: { type: Type.STRING } },
    contradictions: { type: Type.ARRAY, items: { type: Type.STRING } },
    ambiguities: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
};

export const ONBOARDING_ASSIST_GEMINI_SCHEMA: Schema = {
  type: Type.OBJECT,
  required: ["original_text", "rationale"],
  properties: {
    original_text: { type: Type.STRING },
    suggested_text: { type: Type.STRING },
    suggested_bullets: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    rationale: { type: Type.STRING },
  },
};
