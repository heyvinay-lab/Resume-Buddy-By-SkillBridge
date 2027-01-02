import { describe, expect, it, vi } from "vitest";
import { analyzeTailoringOpportunity } from "@/features/tailoring/services/tailoringEngine";
import { generateFollowUpQuestions } from "@/features/tailoring/services/questionEngine";
import { analyzeJobDescriptionDeterministic } from "@/features/tailoring/services/jobIntelligence";
import { relationship } from "@/features/tailoring/services/skillRelations";
import {
  ANALYSIS_ENGINE_VERSION,
  computeResumeAnalysis,
  resolveDashboardCardScoreDisplay,
} from "@/lib/resume/analysis-engine";
import { verifyAuthenticatedRequest } from "@/lib/auth/verify";
import type { MasterBankItem, Profile, ResumeListItem, TailoredResumeContent } from "@/types/resume";

const TS = "2026-01-15T10:00:00.000Z";

function makeProfile(summary: string): Profile {
  return {
    id: "synth-wave1-user",
    email: "synth@example.test",
    full_name: "Synthetic Tester",
    phone: "+1-555-0101",
    location: "Austin, TX",
    linkedin_url: null,
    github_url: null,
    portfolio_url: null,
    summary,
    languages: [{ name: "English", proficiency: "Fluent" }],
    is_guest: false,
    created_at: TS,
    updated_at: TS,
  };
}

function makeItem(
  id: string,
  item_type: MasterBankItem["item_type"],
  title: string,
  overrides: Partial<MasterBankItem> = {}
): MasterBankItem {
  return {
    id,
    user_id: "synth-wave1-user",
    item_type,
    title,
    subtitle: null,
    location: null,
    start_date: null,
    end_date: null,
    is_current: false,
    bullets: [],
    tags: [],
    metadata: {},
    sort_order: 0,
    created_at: TS,
    updated_at: TS,
    ...overrides,
  };
}

function buildContent(profile: Profile, items: MasterBankItem[]): TailoredResumeContent {
  return {
    contact: {
      full_name: profile.full_name,
      email: profile.email,
      phone: profile.phone,
      location: profile.location,
      linkedin_url: profile.linkedin_url,
      github_url: profile.github_url,
      portfolio_url: profile.portfolio_url,
    },
    qr_target_url: null,
    summary: profile.summary ?? "",
    experience: items.filter((i) => i.item_type === "experience"),
    projects: items.filter((i) => i.item_type === "project"),
    education: items.filter((i) => i.item_type === "education"),
    skills: items.filter((i) => i.item_type === "skill"),
    certifications: items.filter((i) => i.item_type === "certification"),
    achievements: items.filter((i) => i.item_type === "achievement"),
    languages: profile.languages,
    volunteer: items.filter((i) => i.item_type === "volunteer"),
    publications: items.filter((i) => i.item_type === "publication"),
  };
}

describe("Wave 1 — Matching & Skill Relations Boundaries (Synthetic)", () => {
  it("recognizes PostgreSQL as a superset of SQL without reversing SQL -> PostgreSQL", () => {
    expect(relationship("PostgreSQL", "SQL")).toBe("superset");
    expect(relationship("MySQL", "SQL")).toBe("superset");
    expect(relationship("SQL", "PostgreSQL")).toBe("prerequisite");
    expect(relationship("SQL Server", "PostgreSQL")).toBe("related");
  });

  it("never lets an OR/alternative group promote a zero-experience candidate missing >50% mandatory items to direct", async () => {
    const profile = makeProfile("Incoming graduate scheduled to start in 2029.");
    const items = [
      makeItem("synth-future", "experience", "Incoming Analyst", {
        start_date: "Jan 2029",
        end_date: "Dec 2029",
        bullets: ["Scheduled to join analytics team."],
      }),
      makeItem("synth-sk", "skill", "Skills", { tags: ["SQL", "Python"] }),
    ];
    const jd = [
      "Data Analyst",
      "Requirements:",
      "- 1+ years analytical experience.",
      "- Proficient in SQL, Python, Power BI or Tableau, and Excel.",
    ].join("\n");

    const out = await analyzeTailoringOpportunity({
      profile,
      careerProfileItems: items,
      baseContent: buildContent(profile, items),
      jobDescription: jd,
      useAi: false,
    });
    expect(out.strategy).toBe("mismatch");
  });

  it("never lets contradictory JD requirements bypass confirmation via grouped alternatives", async () => {
    const profile = makeProfile("Full-stack TypeScript engineer with 2 years experience.");
    const items = [
      makeItem("synth-exp", "experience", "Full Stack Engineer", {
        start_date: "Jan 2023",
        end_date: "Dec 2024",
        bullets: ["Built React, TypeScript, and PostgreSQL web apps."],
        tags: ["React", "TypeScript", "PostgreSQL"],
      }),
    ];
    const jd = [
      "Full Stack Developer — Entry-level 1+ years welcome, fresher friendly",
      "Requirements:",
      "- Must have React, TypeScript, and PostgreSQL.",
      "- No freshers! Minimum 4+ years mandatory production experience.",
    ].join("\n");

    const out = await analyzeTailoringOpportunity({
      profile,
      careerProfileItems: items,
      baseContent: buildContent(profile, items),
      jobDescription: jd,
      useAi: false,
    });
    expect(out.jobAnalysis.contradictions.length).toBeGreaterThan(0);
    expect(out.strategy).toBe("transferable");
  });

  it("never lets a generic tool (Git/Excel) mask an unverified core domain requirement", async () => {
    const profile = makeProfile("Recent commerce graduate skilled in Excel spreadsheets.");
    const items = [
      makeItem("synth-sk", "skill", "Office", { tags: ["Excel", "Documentation"] }),
    ];
    const jd = [
      "Quality & Compliance Auditor",
      "Requirements:",
      "- 2+ years performing ISO 9001 vendor audits and SOP governance.",
      "- Advanced Excel reporting skills.",
    ].join("\n");

    const out = await analyzeTailoringOpportunity({
      profile,
      careerProfileItems: items,
      baseContent: buildContent(profile, items),
      jobDescription: jd,
      useAi: false,
    });
    expect(out.strategy).not.toBe("direct");
  });

  it("preserves transferable bridges for single-skill adjacent matches (Vue -> Angular, Looker -> Tableau)", async () => {
    for (const [hasSkill, needSkill] of [
      ["Vue", "Angular"],
      ["Looker", "Tableau"],
    ]) {
      const profile = makeProfile(`Frontend/BI builder using ${hasSkill}.`);
      const items = [
        makeItem(`proj-${hasSkill}`, "project", "Sample Project", {
          bullets: [`Built production workflow using ${hasSkill}.`],
          tags: [hasSkill],
        }),
      ];
      const out = await analyzeTailoringOpportunity({
        profile,
        careerProfileItems: items,
        baseContent: buildContent(profile, items),
        jobDescription: `Specialist role. Required qualification: ${needSkill}.`,
        useAi: false,
      });
      expect(out.strategy).toBe("transferable");
      expect(out.evidenceMatches.some((m) => m.status === "TRANSFERABLE")).toBe(true);
    }
  });
});

describe("Wave 1 — Deterministic Question Engine (AI-Q-01)", () => {
  it("separates employer ambiguity (JD contradictions) from candidate uncertainty", () => {
    const jd =
      "Backend engineer. Required qualification: Python. Document the work for team review. Freshers only. Minimum 5 years of professional experience required.";
    const jobAnalysis = analyzeJobDescriptionDeterministic(jd);
    expect(jobAnalysis.contradictions.length).toBeGreaterThan(0);

    const qs = generateFollowUpQuestions({
      jobAnalysis,
      matches: [
        {
          requirementId: "r-py",
          requirement: "Python",
          category: "technical_skill",
          priority: "mandatory",
          status: "UNVERIFIED",
          evidenceIds: [],
          explanation: "No supporting evidence found.",
        },
      ],
    });

    expect(qs.length).toBeGreaterThan(0);
    expect(qs[0].id).toBe("q-jd-contradiction-0");
    expect(qs[0].prompt).toMatch(/conflicting experience requirements/i);
    expect(qs[0].hint).toMatch(/employer ambiguity/i);
    expect(qs[0].allowSkip).toBe(true);
    expect(qs[0].options).toContain("Need to confirm with employer");
  });

  it("asks confirmation for mandatory transferable matches without implying target skill ownership", () => {
    const jobAnalysis = analyzeJobDescriptionDeterministic(
      "Data analyst. Required qualification: Power BI."
    );
    const qs = generateFollowUpQuestions({
      jobAnalysis,
      matches: [
        {
          requirementId: "r-pbi",
          requirement: "Power BI",
          category: "technical_skill",
          priority: "mandatory",
          status: "TRANSFERABLE",
          evidenceIds: ["ev-1"],
          transferableBridge: "Tableau provides related knowledge. Power BI remains unverified.",
          explanation: "Adjacent match.",
        },
      ],
    });
    expect(qs).toHaveLength(1);
    expect(qs[0].prompt).toMatch(/direct evidence.*Power BI/i);
    expect(qs[0].hint).toMatch(/adjacent/i);
    expect(qs[0].allowSkip).toBe(true);
    expect(qs[0].allowNotApplicable).toBe(true);
  });

  it("deduplicates repeated requirements and enforces maxQuestions cap", () => {
    const jobAnalysis = analyzeJobDescriptionDeterministic(
      "Freshers only. Minimum 5 years required. Mandatory: Docker, Kubernetes, AWS, Terraform."
    );
    const qs = generateFollowUpQuestions({
      jobAnalysis,
      maxQuestions: 4,
      matches: Array.from({ length: 6 }, (_, i) => ({
        requirementId: `r-${i}`,
        requirement: `5+ years operating system #${i}`,
        category: "experience" as const,
        priority: "mandatory" as const,
        status: "UNVERIFIED" as const,
        evidenceIds: [],
        explanation: "Missing.",
      })),
    });
    expect(qs.length).toBeLessThanOrEqual(4);
    const prompts = qs.map((q) => q.prompt.toLowerCase());
    expect(new Set(prompts).size).toBe(prompts.length);
  });
});

describe("Wave 2 — ATS-01 Legacy Fallback Removal & SEC-REV-01 CheckRevoked", () => {
  const baseSummary: ResumeListItem = {
    id: "00000000-0000-4000-8000-0000000000aa",
    user_id: "synth-wave1-user",
    title: "Legacy Summary Row",
    kind: "manual",
    revision: 3,
    job_title: null,
    template_id: "classic",
    spacing_mode: "auto",
    ats_score_after: 87,
    analysis_snapshot: null,
    created_at: TS,
    updated_at: TS,
    preview_snippet: {
      full_name: "Synthetic Tester",
      contact_line: "",
      summary: null,
      primary_role: null,
      primary_bullet: null,
      skill_tags: [],
      accent_color: "#34D399",
    },
  };

  it("returns null score and not_analyzed when summary row has legacy ats_score_after but no snapshot", () => {
    const display = resolveDashboardCardScoreDisplay(baseSummary);
    expect(display.atsCompatibilityScore).toBeNull();
    expect(display.resumeQualityScore).toBeNull();
    expect(display.jobMatchScore).toBeNull();
    expect(display.sortScore).toBeNull();
    expect(display.statusTag).toBe("not_analyzed");
  });

  it("returns update_needed with null scores when summary snapshot revision or engine version is outdated", () => {
    const content = buildContent(makeProfile("Experienced software engineer."), [
      makeItem("sk-1", "skill", "Stack", { tags: ["TypeScript", "React"] }),
    ]);
    const snapshot = computeResumeAnalysis({
      resumeId: baseSummary.id,
      resumeVersion: 2,
      content,
      templateId: "classic",
      spacingMode: "auto",
    });
    const outdatedRev = resolveDashboardCardScoreDisplay({
      ...baseSummary,
      revision: 3,
      analysis_snapshot: snapshot,
    });
    expect(outdatedRev.atsCompatibilityScore).toBeNull();
    expect(outdatedRev.statusTag).toBe("update_needed");

    const outdatedEngine = resolveDashboardCardScoreDisplay({
      ...baseSummary,
      revision: 2,
      analysis_snapshot: {
        ...snapshot,
        analysisEngineVersion: "0.0.1-legacy",
      },
    });
    expect(outdatedEngine.atsCompatibilityScore).toBeNull();
    expect(outdatedEngine.statusTag).toBe("update_needed");

    const current = resolveDashboardCardScoreDisplay({
      ...baseSummary,
      revision: 2,
      analysis_snapshot: {
        ...snapshot,
        analysisEngineVersion: ANALYSIS_ENGINE_VERSION,
      },
    });
    expect(current.atsCompatibilityScore).toBe(snapshot.atsCompatibility.score);
    expect(current.statusTag).toBe("analyzed");
  });

  it("rejects revoked tokens via verifyToken deps and preserves non-anonymous check", async () => {
    const verifyToken = vi.fn().mockRejectedValue(new Error("auth/id-token-revoked"));
    await expect(
      verifyAuthenticatedRequest(
        new Request("http://127.0.0.1/api/resumes/x", {
          method: "DELETE",
          headers: { Authorization: "Bearer revoked-token" },
        }),
        { verifyToken, checkRevoked: true, includeProfile: false }
      )
    ).rejects.toThrow(/session expired/i);
    expect(verifyToken).toHaveBeenCalledWith("revoked-token");
  });
});
