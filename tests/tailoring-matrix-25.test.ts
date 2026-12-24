import { afterEach, describe, expect, it, vi } from "vitest";
import { materializeTailoredContent } from "@/features/tailoring/components/BeforeAfterComparison";
import type { FollowUpAnswer, TailoringChange } from "@/features/tailoring/schemas";
import { buildCareerEvidencePool } from "@/features/tailoring/services/evidenceBuilder";
import { calculateExperienceMetrics } from "@/features/tailoring/services/experienceEngine";
import { validateTailoringProposalClaim } from "@/features/tailoring/services/factualValidator";
import {
  analyzeJobDescriptionDeterministic,
  normalizeJobDescription,
} from "@/features/tailoring/services/jobIntelligence";
import { evaluateMeaningfulChanges } from "@/features/tailoring/services/meaningfulChange";
import { optimizeSkillsAndEntryOrdering } from "@/features/tailoring/services/skillAndBudgetOptimizer";
import {
  analyzeTailoringOpportunity,
  runTailoringGeneration,
} from "@/features/tailoring/services/tailoringEngine";
import { AIProviderConfigError } from "@/lib/ai/provider";
import { buildBaseResumeContent } from "@/lib/resume/base-resume";
import { paginateByMeasuredHeights } from "@/lib/resume/pagination";
import type { MasterBankItem, Profile, TailorAIResponse } from "@/types/resume";

const supabaseFromMock = vi.hoisted(() => vi.fn());
const supabaseRpcMock = vi.hoisted(() => vi.fn());
const verifyFirebaseIdTokenMock = vi.hoisted(() => vi.fn());
const generateStructuredJsonMock = vi.hoisted(() => vi.fn());

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: supabaseFromMock,
    rpc: supabaseRpcMock,
  }),
}));

vi.mock("@/lib/firebase/admin", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/firebase/admin")>();
  return {
    ...actual,
    verifyFirebaseIdToken: verifyFirebaseIdTokenMock,
  };
});

vi.mock("@/lib/ai/provider", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/ai/provider")>();
  return {
    ...actual,
    generateStructuredJson: generateStructuredJsonMock,
  };
});

import { POST as postTailorAnalyze } from "@/app/api/tailor/analyze/route";
import { POST as postTailor } from "@/app/api/tailor/route";

const UID_A = "user-a-111";
const UID_B = "user-b-222";

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: UID_A,
    email: "candidate@example.test",
    full_name: "Rohan Verma",
    phone: "+91 9000011111",
    location: "Bengaluru, India",
    linkedin_url: "https://linkedin.com/in/rohan-dev",
    github_url: "https://github.com/rohan-dev",
    portfolio_url: "https://rohan-dev.example.test",
    social_links: [],
    summary:
      "Final-year AI/ML & Computer Science undergraduate building LLM evaluation systems, PyTorch models, and Next.js web tools.",
    languages: [{ name: "English", proficiency: "Fluent" }],
    is_guest: false,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function makeItem(
  id: string,
  item_type: MasterBankItem["item_type"],
  title: string,
  opts: Partial<MasterBankItem> = {}
): MasterBankItem {
  return {
    id,
    user_id: UID_A,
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
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    ...opts,
  };
}

const AI_ML_PROFILE = makeProfile();
const EXP_INTERN = makeItem(
  "10000000-0000-4000-8000-000000000001",
  "experience",
  "AI/ML Engineering Intern",
  {
    subtitle: "PulseFlow AI (San Francisco, US Remote)",
    start_date: "May 2025",
    end_date: "Aug 2025",
    bullets: [
      "Built LLM prompt evaluation pipelines in Python and FastAPI for US engineering teams.",
      "Documented troubleshooting steps and issue resolutions in internal SOP runbooks.",
    ],
    tags: ["Python", "FastAPI", "LLM"],
    sort_order: 0,
  }
);
const EXP_FREELANCE = makeItem(
  "10000000-0000-4000-8000-000000000002",
  "experience",
  "Freelance Automation Consultant",
  {
    subtitle: "US SMB Clients",
    start_date: "Jun 2025",
    end_date: "Oct 2025",
    bullets: [
      "Resolved client workflow issues over video and written support updates with US clients.",
      "Maintained structured client records and weekly status documentation across 4 accounts.",
    ],
    tags: ["Automation", "SQL", "Python"],
    sort_order: 1,
  }
);
const PROJ_ML = makeItem(
  "10000000-0000-4000-8000-000000000003",
  "project",
  "VisionDefect Transformer",
  {
    subtitle: "PyTorch & CUDA Defect Classifier",
    start_date: "2024",
    end_date: "2025",
    bullets: [
      "Trained vision transformer model achieving 94% precision on validation dataset.",
    ],
    tags: ["PyTorch", "CUDA", "Transformers"],
    sort_order: 2,
  }
);
const SKILL_LANGS = makeItem(
  "10000000-0000-4000-8000-000000000004",
  "skill",
  "Programming Languages",
  {
    tags: ["Python", "JavaScript", "TypeScript", "SQL", "Agile Methodologies"],
    sort_order: 3,
  }
);
const SKILL_ML = makeItem(
  "10000000-0000-4000-8000-000000000005",
  "skill",
  "ML Frameworks",
  {
    tags: ["PyTorch", "Transformers", "LangChain"],
    sort_order: 4,
  }
);
const EDU_BTECH = makeItem(
  "10000000-0000-4000-8000-000000000006",
  "education",
  "B.Tech in Artificial Intelligence & Machine Learning",
  {
    subtitle: "Engineering Institute",
    start_date: "2023",
    end_date: "2027",
    is_current: true,
    metadata: { year_label: "2027" },
    sort_order: 5,
  }
);

const FULL_ITEMS = [
  EXP_INTERN,
  EXP_FREELANCE,
  PROJ_ML,
  SKILL_LANGS,
  SKILL_ML,
  EDU_BTECH,
];

function validAiPayload(
  overrides: Partial<TailorAIResponse> = {}
): TailorAIResponse {
  return {
    constraints: {
      grounding_mode: "strict_master_bank_only",
      allow_fabricated_entities: false,
      max_page_budget: 1,
      max_experience_items: 3,
      max_project_items: 3,
      max_bullets_per_item: 4,
    },
    detected_company_name: "",
    detected_role_title: "",
    selected_item_ids: {
      experience: [EXP_INTERN.id, EXP_FREELANCE.id],
      projects: [PROJ_ML.id],
      education: [EDU_BTECH.id],
      skills: [SKILL_LANGS.id, SKILL_ML.id],
      certifications: [],
      achievements: [],
    },
    recommended_spacing_mode: "auto",
    tailored_summary: {
      original_text: AI_ML_PROFILE.summary ?? "",
      suggested_text: AI_ML_PROFILE.summary ?? "",
      matched_keywords: ["Python", "LLM"],
      rationale: "Focused alignment.",
    },
    bullet_diffs: [],
    skill_order: [],
    ats_score_before: 50,
    ats_score_after: 75,
    matched_keywords: ["Python"],
    missing_skills: [],
    ...overrides,
  };
}

describe("25-Scenario Intelligent Resume Tailoring Regression Matrix", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    supabaseFromMock.mockReset();
    supabaseRpcMock.mockReset();
    verifyFirebaseIdTokenMock.mockReset();
    generateStructuredJsonMock.mockReset();
  });

  it("TEST 01: AI/ML Engineer -> AI/ML Engineer selects direct strategy and prioritizes ML evidence", async () => {
    const jd =
      "Hiring an AI/ML Engineer to build PyTorch computer vision models, FastAPI inference pipelines, LLM workflows, and Python automation.";
    const analysis = await analyzeTailoringOpportunity({
      profile: AI_ML_PROFILE,
      careerProfileItems: FULL_ITEMS,
      jobDescription: jd,
      useAi: false,
    });
    expect(analysis.strategy).toBe("direct");
    expect(analysis.compatibilityWarning.severity).toBe("none");

    generateStructuredJsonMock.mockResolvedValueOnce({
      provider: "gemini",
      model: "gemini-3.5-flash-lite",
      data: validAiPayload({
        detected_role_title: "AI/ML Engineer",
        tailored_summary: {
          original_text: AI_ML_PROFILE.summary ?? "",
          suggested_text:
            "AI/ML undergraduate building PyTorch models, FastAPI LLM evaluation pipelines, and Next.js web tools.",
          matched_keywords: ["PyTorch", "FastAPI", "LLM"],
          rationale: "Prioritizes PyTorch and FastAPI pipeline experience for the AI/ML role.",
        },
      }),
    });

    const out = await runTailoringGeneration({
      profile: AI_ML_PROFILE,
      careerProfileItems: FULL_ITEMS,
      jobDescription: jd,
      preAnalyzed: analysis,
    });
    expect(out.bundle.strategy).toBe("direct");
    expect(out.bundle.generationStatus).toBe("success");
    expect(out.bundle.proposedContent.projects[0].title).toBe("VisionDefect Transformer");
  });

  it("TEST 02: Java Developer -> Spring Boot Developer prioritizes Java/backend skills cleanly", async () => {
    const javaProf = makeProfile({
      summary: "Software Developer skilled in Java, SQL, REST APIs, and frontend scripting.",
    });
    const javaSkill = makeItem("20000000-0000-4000-8000-000000000001", "skill", "Languages", {
      tags: ["HTML", "CSS", "Java", "SQL"],
    });
    const javaExp = makeItem(
      "20000000-0000-4000-8000-000000000002",
      "experience",
      "Java Backend Developer",
      {
        subtitle: "CoreSystems",
        start_date: "Jan 2024",
        end_date: "Dec 2025",
        bullets: ["Built REST APIs in Java and SQL serving internal business services."],
        tags: ["Java", "SQL", "REST API"],
      }
    );
    const jd =
      "Seeking a Spring Boot Developer with strong Java, SQL, and REST API backend engineering experience.";
    const analysis = await analyzeTailoringOpportunity({
      profile: javaProf,
      careerProfileItems: [javaExp, javaSkill],
      jobDescription: jd,
      useAi: false,
    });
    expect(["direct", "transferable"]).toContain(analysis.strategy);

    const opt = optimizeSkillsAndEntryOrdering({
      sourceContent: analysis.mergedSourceContent,
      selectedBySection: { experience: [javaExp], skills: [javaSkill] },
      aiSkillOrders: [{ source_item_id: javaSkill.id, prioritized_tags: ["Java", "SQL"] }],
      jobAnalysis: analysis.jobAnalysis,
      strategy: analysis.strategy,
      userId: javaProf.id,
    });
    expect(opt.content.skills[0].tags.slice(0, 2)).toEqual(["Java", "SQL"]);
  });

  it("TEST 03: Frontend Developer -> Full Stack Developer surfaces missing backend skills", async () => {
    const feProf = makeProfile({
      summary: "Frontend Developer experienced in React.js, Next.js, TypeScript, and CSS.",
    });
    const feSkill = makeItem("30000000-0000-4000-8000-000000000001", "skill", "Frontend", {
      tags: ["React.js", "Next.js", "TypeScript"],
    });
    const jd =
      "Full Stack Developer required: React.js, TypeScript, PostgreSQL, Docker, and Kubernetes backend orchestration.";
    const analysis = await analyzeTailoringOpportunity({
      profile: feProf,
      careerProfileItems: [feSkill],
      jobDescription: jd,
      useAi: false,
    });
    expect(analysis.eligibility.keywordCoverage.missing.join(" ").toLowerCase()).toMatch(
      /postgresql|docker|kubernetes/
    );
    expect(analysis.followUpQuestions.length).toBeGreaterThan(0);
  });

  it("TEST 04: AI/ML Engineer -> Product Manager uses transferable strategy and blocks invented PM title", async () => {
    const jd =
      "Hiring a Technical Product Manager to own product roadmap, write PRDs, lead user research, and coordinate engineering stakeholders.";
    const analysis = await analyzeTailoringOpportunity({
      profile: AI_ML_PROFILE,
      careerProfileItems: FULL_ITEMS,
      jobDescription: jd,
      useAi: false,
    });
    expect(["transferable", "mismatch"]).toContain(analysis.strategy);

    // Verify Factual Validator rejects invented PM job title claim
    const fakeClaim = validateTailoringProposalClaim({
      section: "summary",
      originalText: AI_ML_PROFILE.summary ?? "",
      proposedText:
        "Experienced Product Manager who led roadmap strategy and cross-functional squads.",
      evidencePool: analysis.evidencePool,
    });
    expect(fakeClaim.valid).toBe(false);
  });

  it("TEST 05: AI/ML Engineer -> Experienced US Voice BPO triggers mismatch warning, questions & Agile reclassification", async () => {
    const jd = `
      - No freshers
      - No career gaps
      - 2-4 years of US Voice BPO experience
      - 3+ years of US inbound voice process experience
      - Handle inbound calls from US clients, provide accurate resolutions, maintain call quality and customer satisfaction scores
      - Update records and follow standard operating procedures
      - Excellent spoken English
      - Personal laptop and Wi-Fi
      - Six working days, rotational weekly off, permanent work from home, work from anywhere in India
    `;
    const analysis = await analyzeTailoringOpportunity({
      profile: AI_ML_PROFILE,
      careerProfileItems: FULL_ITEMS,
      jobDescription: jd,
      useAi: false,
    });

    expect(analysis.strategy).toBe("mismatch");
    expect(analysis.jobAnalysis.department).toBe("Customer Support / Voice BPO");
    expect(analysis.compatibilityWarning.visible).toBe(true);
    expect(analysis.compatibilityWarning.severity).toBe("critical");
    expect(analysis.compatibilityWarning.message).toContain(
      "Your profile does not currently demonstrate the required US inbound voice experience"
    );
    expect(analysis.jobAnalysis.contradictions.length).toBeGreaterThan(0);
    expect(analysis.followUpQuestions.some((q) => /inbound calls/i.test(q.prompt))).toBe(true);
    expect(analysis.eligibility.relevantExperience.verifiedYears).toBe(0);

    // Reclassify Agile Methodologies out of Programming Languages
    const opt = optimizeSkillsAndEntryOrdering({
      sourceContent: analysis.mergedSourceContent,
      selectedBySection: {
        experience: [EXP_FREELANCE, EXP_INTERN],
        projects: [],
        skills: [SKILL_LANGS, SKILL_ML],
      },
      aiSkillOrders: [],
      jobAnalysis: analysis.jobAnalysis,
      strategy: analysis.strategy,
      userId: AI_ML_PROFILE.id,
    });
    const langGroup = opt.content.skills.find((s) => /programming languages/i.test(s.title));
    expect(langGroup?.tags).not.toContain("Agile Methodologies");
    const methodGroup = opt.content.skills.find((s) => /methodologies/i.test(s.title));
    expect(methodGroup?.tags).toContain("Agile Methodologies");
    // Off-domain heavy ML group excluded cleanly on Voice BPO mismatch
    expect(opt.content.skills.some((s) => s.id === SKILL_ML.id)).toBe(false);
    expect(opt.changes.some((c) => c.action === "exclude" && c.entryId === PROJ_ML.id)).toBe(true);
  });

  it("TEST 06 & TEST 07: Fresher -> Senior Developer flags gap; Student -> Internship prioritizes education & projects", async () => {
    const fresherProfile = makeProfile({
      summary: "Final-year Computer Science undergraduate focused on React and TypeScript.",
    });
    const studentItems = [PROJ_ML, SKILL_LANGS, EDU_BTECH];
    const seniorJd =
      "Senior Software Engineer requiring 5+ years of production Java and microservices architecture experience.";
    const internJd =
      "Software Engineering Internship for Computer Science undergraduate students building Python and Transformer projects.";

    const seniorAnalysis = await analyzeTailoringOpportunity({
      profile: fresherProfile,
      careerProfileItems: studentItems,
      jobDescription: seniorJd,
      useAi: false,
    });
    expect(seniorAnalysis.strategy).toBe("mismatch");
    expect(seniorAnalysis.eligibility.relevantExperience.label).toBe(
      "Mandatory requirement missing"
    );

    const internAnalysis = await analyzeTailoringOpportunity({
      profile: fresherProfile,
      careerProfileItems: studentItems,
      jobDescription: internJd,
      useAi: false,
    });
    expect(internAnalysis.strategy).toBe("direct");
    expect(internAnalysis.experienceReport.academicProjectCount).toBe(1);
    expect(internAnalysis.experienceReport.totalProfessionalMonths).toBe(0);
  });

  it("TEST 08: Missing mandatory certification asks targeted confirmation question", async () => {
    const jd =
      "Registered Nurse with active RN license certification required and 2+ years hospital ICU care.";
    const analysis = await analyzeTailoringOpportunity({
      profile: AI_ML_PROFILE,
      careerProfileItems: FULL_ITEMS,
      jobDescription: jd,
      useAi: false,
    });
    expect(analysis.strategy).toBe("mismatch");
    expect(analysis.followUpQuestions.some((q) => /certification|license/i.test(q.prompt))).toBe(true);
  });

  it("TEST 09 & TEST 13: Unchanged / already-aligned AI response triggers no_meaningful_change cleanly (never false success)", async () => {
    const prof = makeProfile({ summary: "Python and FastAPI engineer building LLM tools." });
    const simpleSkill = makeItem("90000000-0000-4000-8000-000000000001", "skill", "Tools", {
      tags: ["Python", "FastAPI"],
    });
    const jd = "Python and FastAPI engineer to build LLM evaluation workflows.";

    // Mock AI returning zero substantive changes twice
    generateStructuredJsonMock.mockResolvedValue({
      provider: "gemini",
      model: "gemini-3.5-flash-lite",
      data: validAiPayload({
        selected_item_ids: {
          experience: [EXP_INTERN.id, EXP_FREELANCE.id],
          projects: [PROJ_ML.id],
          education: [EDU_BTECH.id],
          skills: [simpleSkill.id],
          certifications: [],
          achievements: [],
        },
        tailored_summary: {
          original_text: prof.summary ?? "",
          suggested_text: `${prof.summary} `, // whitespace only!
          matched_keywords: ["Python"],
          rationale: "Minor spacing.",
        },
      }),
    });

    const out = await runTailoringGeneration({
      profile: prof,
      careerProfileItems: [EXP_INTERN, EXP_FREELANCE, PROJ_ML, simpleSkill, EDU_BTECH],
      jobDescription: jd,
    });
    expect(out.bundle.generationStatus).toBe("no_meaningful_change");
    expect(out.bundle.meaningfulChangeSummary.hasMeaningfulChange).toBe(false);
    expect(out.bundle.statusMessage).toMatch(/already aligned|without additional/i);
  });

  it("TEST 10, TEST 12 & TEST 25: Contradictory years preserved, repeated keywords deduplicated & phone numbers stripped", () => {
    const messyJd = `
      <b>Senior Support</b> &amp; Customer Ops
      Requirements:
      - 2-4 years of US Voice BPO experience
      - 3+ years of US inbound voice process experience
      - 3+ years of US inbound voice process experience
      Call HR WhatsApp: +91 9876543210 or recruiter@staffing.example
      Apply now
    `;
    const norm = normalizeJobDescription(messyJd);
    expect(norm.extractedContactsRemoved).toBeGreaterThanOrEqual(2);
    expect(norm.normalizedText).not.toContain("9876543210");
    expect(norm.normalizedText).not.toContain("recruiter@staffing.example");
    // Deduplicated identical line
    expect(
      norm.lines.filter((l) => l.includes("3+ years of US inbound voice"))
    ).toHaveLength(1);

    const parsed = analyzeJobDescriptionDeterministic(messyJd);
    expect(parsed.domainSpecificExperience).toHaveLength(2);
    expect(parsed.contradictions.length).toBeGreaterThan(0);

    // Keyword stuffing detection blocks 4x spam
    const stuffed = buildBaseResumeContent(AI_ML_PROFILE, FULL_ITEMS);
    stuffed.summary = "Python Python Python Python developer with FastAPI.";
    const res = evaluateMeaningfulChanges({
      originalContent: buildBaseResumeContent(AI_ML_PROFILE, FULL_ITEMS),
      proposedContent: stuffed,
      changes: [],
      jobAnalysis: parsed,
    });
    expect(res.keywordStuffingDetected).toBe(true);
    expect(res.hasMeaningfulChange).toBe(false);
  });

  it("TEST 11 & TEST 24: Overlapping experience is not double-counted; incomplete dates never infer career gaps", () => {
    const { evidence } = buildCareerEvidencePool({
      profile: AI_ML_PROFILE,
      careerProfileItems: FULL_ITEMS,
    });
    // May-Aug 2025 (4 mo) overlaps Jun-Oct 2025 (5 mo) => May..Oct 2025 = 6 distinct elapsed months!
    const report = calculateExperienceMetrics(evidence, {
      targetDomain: "AI / Machine Learning",
      summary: AI_ML_PROFILE.summary ?? "",
      now: new Date("2026-12-22T00:00:00Z"),
    });
    expect(report.totalElapsedMonths).toBe(6);
    expect(report.internshipMonths).toBe(4);
    expect(report.freelanceMonths).toBe(5);
    expect(report.academicProjectCount).toBe(1);
    expect(report.totalProfessionalMonths).toBe(0);

    // TEST 24: Incomplete dates -> no fabricated career-gap conclusion
    const incompleteExp = makeItem(
      "40000000-0000-4000-8000-000000000001",
      "experience",
      "Software Associate",
      { start_date: "2023", end_date: null }
    );
    const { evidence: incEv } = buildCareerEvidencePool({
      profile: AI_ML_PROFILE,
      careerProfileItems: [incompleteExp],
    });
    const incReport = calculateExperienceMetrics(incEv);
    expect(incReport.hasIncompleteDates).toBe(true);
    expect(incReport.uncertainReasons.join(" ").toLowerCase()).toContain(
      "without inferring gaps"
    );
  });

  it("TEST 14: AI hallucinated professional/CSAT/metrics/fluent English claims are rejected into rejectedClaims", async () => {
    const jd = "US Inbound Voice BPO Executive handling inbound calls with 95% CSAT.";
    generateStructuredJsonMock.mockResolvedValue({
      provider: "gemini",
      model: "gemini-3.5-flash-lite",
      data: validAiPayload({
        tailored_summary: {
          original_text: AI_ML_PROFILE.summary ?? "",
          suggested_text:
            "Senior BPO Executive with 4 years of US inbound calls achieving 98% CSAT and excellent spoken English.",
          matched_keywords: ["inbound calls", "CSAT"],
          rationale: "Matches JD.",
        },
        bullet_diffs: [
          {
            diff_id: "fake-diff-1",
            section: "experience",
            source_item_id: EXP_FREELANCE.id,
            bullet_index: 0,
            original_text: EXP_FREELANCE.bullets[0],
            suggested_text:
              "Led a team of 12 voice agents handling 500 inbound calls weekly with 99% CSAT.",
            matched_keywords: ["inbound calls"],
            rationale: "Boosted impact.",
          },
        ],
      }),
    });

    const out = await runTailoringGeneration({
      profile: AI_ML_PROFILE,
      careerProfileItems: FULL_ITEMS,
      jobDescription: jd,
    });
    expect(out.bundle.rejectedClaims.length).toBeGreaterThanOrEqual(2);
    expect(out.bundle.proposedContent.summary).toBe(AI_ML_PROFILE.summary);
    expect(
      out.bundle.proposedContent.experience.find((e) => e.id === EXP_FREELANCE.id)
        ?.bullets[0]
    ).toBe(EXP_FREELANCE.bullets[0]);
  });

  it("TEST 15: Missing AI provider keys surface honest 503 unavailability error preserving draft", async () => {
    vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-role");
    vi.stubEnv("RATE_LIMIT_SECRET", "test-rate-limit");
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GROQ_API_KEY", "");

    verifyFirebaseIdTokenMock.mockResolvedValue({
      uid: UID_A,
      email: AI_ML_PROFILE.email,
      name: AI_ML_PROFILE.full_name,
      firebase: { sign_in_provider: "google.com" },
    });
    supabaseRpcMock.mockResolvedValue({ data: 0, error: null });
    supabaseFromMock.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: AI_ML_PROFILE, error: null }) }) }),
        };
      }
      if (table === "master_bank_items") {
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                order: () => ({
                  returns: async () => ({ data: FULL_ITEMS, error: null }),
                }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    generateStructuredJsonMock.mockRejectedValueOnce(
      new AIProviderConfigError("No AI keys")
    );

    const res = await postTailor(
      new Request("http://localhost/api/tailor", {
        method: "POST",
        headers: {
          Authorization: "Bearer good-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          job_description: "Full-stack developer building TypeScript and PostgreSQL systems.",
        }),
      })
    );
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.error).toContain("draft is safe");
  });

  it("TEST 16, TEST 17, TEST 22 & TEST 23: Base resume stays immutable; reject-all restores original; edit retains manual text", () => {
    const base = buildBaseResumeContent(AI_ML_PROFILE, FULL_ITEMS);
    const proposed = structuredClone(base);
    proposed.summary = "Edited AI summary focused on client troubleshooting.";
    proposed.projects = [];

    const changes: TailoringChange[] = [
      {
        id: "ch-sum",
        section: "summary",
        entryId: null,
        bulletIndex: null,
        action: "rewrite",
        originalText: base.summary,
        proposedText: proposed.summary,
        editedText: null,
        matchedKeywords: ["troubleshooting"],
        evidenceIds: ["ev-summary"],
        requirementIds: [],
        reason: "Alignment",
        status: "accepted",
      },
      {
        id: "ch-proj",
        section: "project",
        entryId: PROJ_ML.id,
        bulletIndex: null,
        action: "exclude",
        originalText: PROJ_ML.title,
        proposedText: "Excluded",
        editedText: null,
        matchedKeywords: [],
        evidenceIds: [`ev-${PROJ_ML.id}`],
        requirementIds: [],
        reason: "Irrelevant domain",
        status: "accepted",
      },
    ];

    // TEST 22: Reject all -> restores exact original summary and ML project
    const rejected = changes.map((c) => ({ ...c, status: "rejected" as const }));
    const restored = materializeTailoredContent(base, proposed, rejected);
    expect(restored.summary).toBe(base.summary);
    expect(restored.projects.map((p) => p.id)).toContain(PROJ_ML.id);
    // Original base remains 100% untouched
    expect(base.projects.map((p) => p.id)).toContain(PROJ_ML.id);

    // TEST 23: User manually edits summary proposal -> retained verbatim
    const edited = changes.map((c) =>
      c.id === "ch-sum"
        ? {
            ...c,
            status: "edited" as const,
            editedText: "Hand-edited summary reflecting US client collaboration.",
          }
        : c
    );
    const materializedEdit = materializeTailoredContent(base, proposed, edited);
    expect(materializedEdit.summary).toBe(
      "Hand-edited summary reflecting US client collaboration."
    );
  });

  it("TEST 20: Long multi-page measured entries paginate across multiple A4 sheets cleanly without blank pages", () => {
    const manySections = [
      {
        id: "experience",
        headingHeightPx: 28,
        entries: Array.from({ length: 6 }, (_, i) => ({
          id: `exp-${i}`,
          heightPx: 240,
          headerHeightPx: 48,
          bulletHeightsPx: [48, 48, 48, 48],
        })),
      },
    ];
    const pages = paginateByMeasuredHeights({
      paperSize: "a4",
      pagePadYPx: 32,
      headerHeightPx: 96,
      headerGapPx: 16,
      sectionGapPx: 16,
      entryGapPx: 10,
      leftSections: manySections,
      rightSections: [],
    });
    expect(pages.length).toBeGreaterThanOrEqual(2);
    expect(pages.every((p) => p.leftSections.length > 0)).toBe(true);
  });

  it("TEST 21: Cross-user access on /api/tailor/analyze returns 404 for stranger source_resume_id; conditional follow-ups obey No", async () => {
    vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-role");
    vi.stubEnv("RATE_LIMIT_SECRET", "test-rate-limit");

    verifyFirebaseIdTokenMock.mockResolvedValue({
      uid: UID_B,
      email: "stranger@example.test",
      name: "User B",
      firebase: { sign_in_provider: "google.com" },
    });
    supabaseRpcMock.mockResolvedValue({ data: 0, error: null });
    supabaseFromMock.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: makeProfile({ id: UID_B }),
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "master_bank_items") {
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                order: () => ({
                  returns: async () => ({ data: [], error: null }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === "tailored_resumes") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: null, error: null }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const strangerRes = await postTailorAnalyze(
      new Request("http://localhost/api/tailor/analyze", {
        method: "POST",
        headers: {
          Authorization: "Bearer stranger-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          source_resume_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          job_description: "Seeking software engineer with Python and TypeScript.",
          use_ai: false,
        }),
      })
    );
    expect(strangerRes.status).toBe(404);

    // Follow-up answer "No" suppresses requirement as CONFIRMED_MISSING instead of assuming it
    const answers: FollowUpAnswer[] = [
      {
        questionId: "q-inbound",
        requirementId: "req-1",
        status: "answered",
        yesNo: false,
      },
    ];
    const withNo = await analyzeTailoringOpportunity({
      profile: AI_ML_PROFILE,
      careerProfileItems: FULL_ITEMS,
      jobDescription: "Handle inbound calls from US clients in a voice BPO role.",
      followUpAnswers: answers,
      useAi: false,
    });
    expect(withNo.evidenceMatches[0]?.status).toBe("CONFIRMED_MISSING");
  });

  it("TEST 18: Idempotent save with client_request_id deduplicates retry cleanly (23505 replay)", async () => {
    vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-role");
    vi.stubEnv("RATE_LIMIT_SECRET", "test-rate-limit");

    verifyFirebaseIdTokenMock.mockResolvedValue({
      uid: UID_A,
      email: AI_ML_PROFILE.email,
      name: AI_ML_PROFILE.full_name,
      firebase: { sign_in_provider: "google.com" },
    });
    supabaseRpcMock.mockResolvedValue({ data: 0, error: null });

    const existingRow = {
      id: "99999999-9999-4999-8999-999999999999",
      user_id: UID_A,
      title: "AI/ML Engineer — PulseFlow",
      kind: "tailored",
      template_id: "classic",
      spacing_mode: "auto",
      tailored_content: buildBaseResumeContent(AI_ML_PROFILE, FULL_ITEMS),
      diff_items: [],
      missing_skills: [],
      revision: 1,
      is_published: false,
      created_at: "2026-12-22T00:00:00.000Z",
      updated_at: "2026-12-22T00:00:00.000Z",
    };

    supabaseFromMock.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: AI_ML_PROFILE, error: null }) }) }),
        };
      }
      if (table === "master_bank_items") {
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                order: () => ({
                  returns: async () => ({ data: FULL_ITEMS, error: null }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === "tailored_resumes") {
        return {
          insert: () => ({
            select: () => ({
              single: async () => ({
                data: null,
                error: { code: "23505", message: "duplicate key value" },
              }),
            }),
          }),
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: existingRow, error: null }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const approved = buildBaseResumeContent(AI_ML_PROFILE, FULL_ITEMS);
    const saveRes = await postTailor(
      new Request("http://localhost/api/tailor", {
        method: "POST",
        headers: {
          Authorization: "Bearer good-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          job_description: "Hiring an AI/ML Engineer to build PyTorch models and FastAPI services.",
          persist: true,
          client_request_id: "c0000000-0000-4000-8000-000000000001",
          approved_content: approved,
          approved_changes: [],
        }),
      })
    );
    expect(saveRes.status).toBe(200);
    const body = await saveRes.json();
    expect(body.duplicate).toBe(true);
    expect(body.resume.id).toBe(existingRow.id);
  });

  it("TEST 19 & Overflow Budget: Optimizer deduplicates redundant bullets and enforces per-entry bullet caps", async () => {
    const dupExp = makeItem(
      "70000000-0000-4000-8000-000000000001",
      "experience",
      "Backend Intern",
      {
        subtitle: "CoreSystems",
        start_date: "Jan 2025",
        end_date: "Jun 2025",
        bullets: [
          "Built scalable Python APIs for production services.",
          "Built scalable Python APIs for production services",
          "Documented REST API contracts in OpenAPI specs.",
          "Automated deployment pipelines with Docker.",
          "Added PostgreSQL indexing cutting latency cleanly.",
        ],
        tags: ["Python", "Docker", "PostgreSQL"],
      }
    );
    const base = buildBaseResumeContent(AI_ML_PROFILE, [dupExp, EDU_BTECH]);
    const jd = analyzeJobDescriptionDeterministic(
      "Backend Engineer building Python REST APIs, Docker, and PostgreSQL."
    );
    const opt = optimizeSkillsAndEntryOrdering({
      sourceContent: base,
      selectedBySection: { experience: [dupExp] },
      aiSkillOrders: [],
      jobAnalysis: jd,
      strategy: "direct",
      userId: AI_ML_PROFILE.id,
      maxBulletsPerItem: 3,
    });
    expect(opt.content.experience[0].bullets.length).toBeLessThanOrEqual(3);
    expect(new Set(opt.content.experience[0].bullets.map((b) => b.toLowerCase().replace(/[^a-z0-9]/g, ""))).size).toBe(
      opt.content.experience[0].bullets.length
    );
  });

  it("TEST 22 (MATCH-01): Vue->Angular & Looker->Tableau classify as TRANSFERABLE + needs_confirmation without DIRECT_MATCH, and Learning Angular stays UNVERIFIED", async () => {
    const vueProfile = makeProfile({
      summary: "Frontend engineer experienced building responsive web apps in Vue.",
    });
    const vueExp = makeItem("80000000-0000-4000-8000-000000000001", "experience", "Frontend Developer", {
      subtitle: "WebApps Studio",
      start_date: "Jan 2024",
      end_date: "Dec 2025",
      bullets: ["Engineered component libraries and SPAs in Vue and JavaScript."],
      tags: ["Vue", "JavaScript"],
    });
    const vueToAngular = await analyzeTailoringOpportunity({
      profile: vueProfile,
      careerProfileItems: [vueExp],
      jobDescription: "Mandatory: proficiency with Angular.",
      useAi: false,
    });
    expect(vueToAngular.strategy).toBe("transferable");
    expect(vueToAngular.evidenceMatches.some((m) => m.status === "DIRECT_MATCH")).toBe(false);
    expect(vueToAngular.evidenceMatches.some((m) => m.status === "TRANSFERABLE")).toBe(true);
    expect(vueToAngular.eligibility.assessment?.eligibilityStatus).toBe("needs_confirmation");

    const lookerProfile = makeProfile({
      summary: "BI specialist creating self-serve executive dashboards using Looker.",
    });
    const lookerExp = makeItem("80000000-0000-4000-8000-000000000002", "project", "Revenue Analytics Portal", {
      bullets: ["Built executive cohort dashboards and KPI reporting in Looker and SQL."],
      tags: ["Looker", "SQL"],
    });
    const lookerToTableau = await analyzeTailoringOpportunity({
      profile: lookerProfile,
      careerProfileItems: [lookerExp],
      jobDescription: "Required: Tableau reporting and dashboarding.",
      useAi: false,
    });
    expect(lookerToTableau.strategy).toBe("transferable");
    expect(lookerToTableau.evidenceMatches.some((m) => m.status === "DIRECT_MATCH")).toBe(false);
    expect(lookerToTableau.evidenceMatches.some((m) => m.status === "TRANSFERABLE")).toBe(true);

    const learningProfile = makeProfile({
      summary: "Student currently learning Angular.",
    });
    const learningProj = makeItem("80000000-0000-4000-8000-000000000003", "project", "Study Notes", {
      bullets: ["Currently learning Angular fundamentals from online tutorials."],
      tags: [],
    });
    const negatedControl = await analyzeTailoringOpportunity({
      profile: learningProfile,
      careerProfileItems: [learningProj],
      jobDescription: "Mandatory: proficiency with Angular.",
      useAi: false,
    });
    expect(negatedControl.evidenceMatches.some((m) => m.status === "DIRECT_MATCH" || m.status === "TRANSFERABLE")).toBe(false);
    expect(negatedControl.evidenceMatches[0]?.status).toBe("UNVERIFIED");
  });
});
