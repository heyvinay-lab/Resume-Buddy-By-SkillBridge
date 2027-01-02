import { describe, expect, it } from "vitest";
import { buildConflictCopyPayload } from "@/lib/resume/draft-controller";
import { ResumeCreateSchema } from "@/lib/ai/schemas";
import type { TailoredResume } from "@/types/resume";

const NOW = "2026-12-24T00:00:00.000Z";

function makeTailoredResume(): TailoredResume {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    user_id: "uid-owner-original",
    title: "Senior Backend Engineer — Acme Corp",
    kind: "tailored",
    revision: 7,
    job_title: "Senior Backend Engineer",
    job_description: "TypeScript, PostgreSQL, distributed APIs, observability.",
    template_id: "classic",
    spacing_mode: "compact",
    ats_score_before: null,
    ats_score_after: 91,
    diff_items: [],
    missing_skills: [],
    published: true,
    publication_mode: "live",
    created_at: NOW,
    updated_at: NOW,
    tailored_content: {
      contact: {
        full_name: "Alice Synthetic",
        email: "alice@example.test",
        phone: "+1 555-010-9999",
        location: "Austin, TX",
        linkedin_url: "https://linkedin.com/in/alice-synthetic",
        github_url: "",
        portfolio_url: "",
        social_links: [],
      },
      qr_target_url: "https://example.test/alice",
      summary: "Synthetic tailored summary for conflict copy verification.",
      experience: [
        {
          id: "22222222-2222-4222-8222-222222222222",
          user_id: "uid-owner-original",
          item_type: "experience",
          title: "Backend Engineer",
          subtitle: "Acme Labs",
          location: "Remote",
          start_date: "Jan 2022",
          end_date: "Present",
          is_current: true,
          bullets: ["Shipped low-latency TypeScript APIs backed by PostgreSQL."],
          tags: ["TypeScript", "PostgreSQL"],
          metadata: {},
          sort_order: 0,
          created_at: NOW,
          updated_at: NOW,
        },
      ],
      projects: [],
      education: [],
      skills: [],
      certifications: [],
      achievements: [],
      languages: [],
      volunteer: [],
      publications: [],
      custom_sections: [],
      layout: {
        section_order: ["summary", "experience", "skills", "education"],
        hidden_sections: ["volunteer"],
        font: "default",
        font_size: 9.5,
        accent_color: "#0F766E",
        margin_mm: 12,
        section_gap: 14,
        line_height: 1.25,
        fit_mode: "compact",
        paper_size: "letter",
      },
      analysis_snapshot: {
        version: 1,
        resume_id: "11111111-1111-4111-8111-111111111111",
        resume_version: 7,
        computed_at: NOW,
        overall_ats_score: 91,
        checks: [],
        metrics: {
          word_count: 100,
          section_count: 2,
          bullet_count: 1,
          quantified_bullet_count: 0,
        },
      } as unknown as TailoredResume["tailored_content"]["analysis_snapshot"],
    },
  };
}

describe("W5-00-B SAVECOPY-META-01 — buildConflictCopyPayload", () => {
  it("preserves spacing_mode, layout, section order, hidden sections, and content while stripping identity, publication state, and stale analysis snapshot", () => {
    const draft = makeTailoredResume();
    const requestId = "33333333-3333-4333-8333-333333333333";
    const payload = buildConflictCopyPayload(draft, requestId, "classic");

    // Must validate cleanly against the existing POST /api/resumes schema
    const parsed = ResumeCreateSchema.safeParse(payload);
    expect(parsed.success).toBe(true);

    // Preserved fields
    expect(payload.title).toBe("Senior Backend Engineer — Acme Corp (copy)");
    expect(payload.template_id).toBe("classic");
    expect(payload.spacing_mode).toBe("compact");
    expect(payload.layout?.paper_size).toBe("letter");
    expect(payload.layout?.section_order).toEqual(["summary", "experience", "skills", "education"]);
    expect(payload.layout?.hidden_sections).toEqual(["volunteer"]);
    expect(payload.document.qr_target_url).toBe("https://example.test/alice");
    expect(payload.document.summary).toBe(draft.tailored_content.summary);
    expect(payload.document.experience).toHaveLength(1);

    // Stripped / never blindly duplicated
    expect("id" in payload).toBe(false);
    expect("user_id" in payload).toBe(false);
    expect("published" in payload).toBe(false);
    expect("publication_mode" in payload).toBe(false);
    expect("analysis_snapshot" in payload.document).toBe(false);

    // Owner-approved Wave 4.1 additive contract: tailoring context survives copy
    // while fresh analysis_source is loaded server-side and private/published fields stay stripped.
    expect(payload.resume_kind).toBe("tailored");
    expect(payload.job_title).toBe("Senior Backend Engineer");
    expect(payload.job_description).toBe(draft.job_description);
    expect(payload.source_resume_id).toBe(draft.id);
  });
});
