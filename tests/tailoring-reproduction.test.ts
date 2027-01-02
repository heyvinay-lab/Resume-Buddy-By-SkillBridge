import { afterEach, describe, expect, it, vi } from "vitest";
import { buildTailoringPrompts } from "@/lib/ai/prompts";
import { reviewChanges } from "@/lib/ai/proposals";
import { sanitizePiiText } from "@/lib/ai/sanitize-pii";
import { supportedWording } from "@/lib/ai/grounding";
import { enforceGroundedTailoring } from "@/lib/ai/verify-tailoring";
import { analyzeResume } from "@/lib/resume/analysis";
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

import { POST as postTailor } from "@/app/api/tailor/route";

const CANDIDATE_UID = "bpo-repro-user";

const AI_ML_STUDENT_PROFILE: Profile = {
  id: CANDIDATE_UID,
  email: "aarav.sharma@example.test",
  full_name: "Aarav Sharma",
  phone: "+91 9876543210",
  location: "Bengaluru, India",
  linkedin_url: "https://linkedin.com/in/aarav-ml",
  github_url: "https://github.com/aarav-ml",
  portfolio_url: "https://aarav-ml.example.test",
  social_links: [],
  summary:
    "Final-year B.Tech AI/ML engineering undergraduate experienced in PyTorch, LLM workflows, Python, TypeScript, and building technical solutions.",
  languages: [{ name: "English", proficiency: "Fluent" }],
  is_guest: false,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

const EXP_US_INTERNSHIP: MasterBankItem = {
  id: "11111111-1111-4111-8111-111111111111",
  user_id: CANDIDATE_UID,
  item_type: "experience",
  title: "AI/ML Engineering Intern",
  subtitle: "PulseFlow AI (San Francisco, US Remote)",
  location: "Remote",
  start_date: "May 2025",
  end_date: "Aug 2025",
  is_current: false,
  bullets: [
    "Built LLM prompt evaluation pipelines in Python and FastAPI for US engineering stakeholders.",
    "Provided technical troubleshooting and documented issue resolutions in SOP runbooks for US client teams.",
  ],
  tags: ["Python", "FastAPI", "LLM"],
  metadata: {},
  sort_order: 0,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

const EXP_FREELANCE: MasterBankItem = {
  id: "22222222-2222-4222-8222-222222222222",
  user_id: CANDIDATE_UID,
  item_type: "experience",
  title: "Freelance Automation Consultant",
  subtitle: "US SMB Clients",
  location: "Remote",
  start_date: "Jun 2025",
  end_date: "Oct 2025",
  is_current: false,
  bullets: [
    "Resolved client workflow issues over video and written support updates with US small-business owners.",
    "Maintained structured client records and tracked follow-up quality across 4 automation accounts.",
  ],
  tags: ["Automation", "SQL", "Python"],
  metadata: {},
  sort_order: 1,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

const PROJ_ML: MasterBankItem = {
  id: "33333333-3333-4333-8333-333333333333",
  user_id: CANDIDATE_UID,
  item_type: "project",
  title: "VisionDefect Transformer",
  subtitle: "PyTorch · CUDA · ONNX",
  location: null,
  start_date: "2024",
  end_date: "2025",
  is_current: false,
  bullets: [
    "Trained a vision transformer model on GPU clusters reducing false positives by 12%.",
  ],
  tags: ["PyTorch", "CUDA"],
  metadata: {},
  sort_order: 2,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

const SKILL_LANGS_WITH_AGILE: MasterBankItem = {
  id: "44444444-4444-4444-8444-444444444444",
  user_id: CANDIDATE_UID,
  item_type: "skill",
  title: "Programming Languages",
  subtitle: null,
  location: null,
  start_date: null,
  end_date: null,
  is_current: false,
  bullets: [],
  tags: ["Python", "JavaScript", "TypeScript", "Agile Methodologies", "SQL"],
  metadata: {},
  sort_order: 3,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

const SKILL_ML: MasterBankItem = {
  id: "55555555-5555-4555-8555-555555555555",
  user_id: CANDIDATE_UID,
  item_type: "skill",
  title: "Machine Learning Frameworks",
  subtitle: null,
  location: null,
  start_date: null,
  end_date: null,
  is_current: false,
  bullets: [],
  tags: ["PyTorch", "Transformers", "LangChain"],
  metadata: {},
  sort_order: 4,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

const EDU_BTECH: MasterBankItem = {
  id: "66666666-6666-4666-8666-666666666666",
  user_id: CANDIDATE_UID,
  item_type: "education",
  title: "B.Tech in Artificial Intelligence & Machine Learning",
  subtitle: "Institute of Technology",
  location: "Bengaluru",
  start_date: "2023",
  end_date: "2027",
  is_current: true,
  bullets: [],
  tags: [],
  metadata: { year_label: "2027" },
  sort_order: 5,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

const US_VOICE_BPO_JD = `
Experienced US Inbound Voice BPO Executive - Full-time permanent employment
Permanent work from home - Work from anywhere in India
Requirements:
- No freshers
- No career gaps
- 2-4 years of US Voice BPO experience
- 3+ years of US inbound voice process experience
- Handle inbound calls from US clients, provide accurate resolutions, maintain call quality and customer satisfaction scores
- Update records accurately and follow standard operating procedures (SOPs)
- Excellent spoken English
- Personal laptop and Wi-Fi required
- Six working days, rotational weekly off
HR Contact: +91 9988776655 hr@bpo-recruiter.test
`;

describe("RED Reproduction: Existing Tailoring Pipeline Failure Modes", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    supabaseFromMock.mockReset();
    supabaseRpcMock.mockReset();
    verifyFirebaseIdTokenMock.mockReset();
    generateStructuredJsonMock.mockReset();
  });

  it("fixes defect: transferable summary across Career Profile items passes grounded cross-evidence validation while single-field rejects unknown claims", () => {
    const transferableSummary =
      "Engineering candidate with US client remote collaboration, technical troubleshooting, SOP documentation, and structured record management experience.";
    const careerCorpus = [
      EXP_US_INTERNSHIP.title,
      EXP_US_INTERNSHIP.subtitle,
      ...EXP_US_INTERNSHIP.bullets,
      EXP_FREELANCE.title,
      EXP_FREELANCE.subtitle,
      ...EXP_FREELANCE.bullets,
    ].join(" ");
    expect(supportedWording(AI_ML_STUDENT_PROFILE.summary ?? "", transferableSummary)).toBe(false);
    expect(supportedWording(AI_ML_STUDENT_PROFILE.summary ?? "", transferableSummary, careerCorpus)).toBe(true);
  });

  it("reproduces defect: US Voice BPO tailoring leaves content identical, re-appends dropped ML projects, and emits no compatibility warning", async () => {
    vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-role");
    vi.stubEnv("RATE_LIMIT_SECRET", "test-rate-limit-secret");
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");

    verifyFirebaseIdTokenMock.mockResolvedValue({
      uid: CANDIDATE_UID,
      email: AI_ML_STUDENT_PROFILE.email,
      name: AI_ML_STUDENT_PROFILE.full_name,
      firebase: { sign_in_provider: "google.com" },
    });
    supabaseRpcMock.mockResolvedValue({ data: 0, error: null });

    let insertedRow: Record<string, unknown> | null = null;
    supabaseFromMock.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: AI_ML_STUDENT_PROFILE, error: null }) }) }),
          update: () => ({ eq: () => ({ select: () => ({ single: async () => ({ data: AI_ML_STUDENT_PROFILE, error: null }) }) }) }),
        };
      }
      if (table === "master_bank_items") {
        const items = [
          EXP_US_INTERNSHIP,
          EXP_FREELANCE,
          PROJ_ML,
          SKILL_LANGS_WITH_AGILE,
          SKILL_ML,
          EDU_BTECH,
        ];
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                order: () => ({
                  returns: async () => ({ data: items, error: null }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === "tailored_resumes") {
        return {
          insert: (row: Record<string, unknown>) => {
            insertedRow = row;
            return {
              select: () => ({
                single: async () => ({
                  data: {
                    id: "99999999-9999-4999-8999-999999999999",
                    revision: 0,
                    created_at: "2026-01-01T00:00:00.000Z",
                    updated_at: "2026-01-01T00:00:00.000Z",
                    ...row,
                  },
                  error: null,
                }),
              }),
            };
          },
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const aiResponse: TailorAIResponse = {
      constraints: {
        grounding_mode: "strict_master_bank_only",
        allow_fabricated_entities: false,
        max_page_budget: 1,
        max_experience_items: 2,
        max_project_items: 0,
        max_bullets_per_item: 3,
      },
      detected_company_name: "",
      detected_role_title: "Experienced US Inbound Voice BPO Executive",
      selected_item_ids: {
        experience: [EXP_FREELANCE.id, EXP_US_INTERNSHIP.id],
        projects: [], // AI intentionally excludes irrelevant ML GPU project for BPO role!
        education: [EDU_BTECH.id],
        skills: [SKILL_LANGS_WITH_AGILE.id], // AI intentionally de-emphasizes ML frameworks!
        certifications: [],
        achievements: [],
      },
      recommended_spacing_mode: "auto",
      tailored_summary: {
        original_text: AI_ML_STUDENT_PROFILE.summary ?? "",
        suggested_text:
          "Engineering undergraduate with US client remote collaboration, technical troubleshooting, SOP documentation, and structured client record tracking experience.",
        matched_keywords: ["US clients", "troubleshooting", "SOP", "records"],
        rationale: "Highlights transferable US client communication and troubleshooting.",
      },
      bullet_diffs: [],
      skill_order: [
        {
          source_item_id: SKILL_LANGS_WITH_AGILE.id,
          prioritized_tags: ["SQL", "Python", "JavaScript", "TypeScript"],
        },
      ],
      ats_score_before: 18,
      ats_score_after: 42,
      matched_keywords: ["US", "troubleshooting", "SOP", "records"],
      missing_skills: [
        {
          skill: "3+ years US inbound voice BPO experience",
          importance: "required",
          context: "Mandatory JD experience threshold missing.",
        },
      ],
    };

    generateStructuredJsonMock.mockResolvedValue({
      provider: "gemini",
      model: "gemini-3.5-flash-lite",
      data: aiResponse,
    });

    const res = await postTailor(
      new Request("http://localhost/api/tailor", {
        method: "POST",
        headers: {
          Authorization: "Bearer good-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          job_description: US_VOICE_BPO_JD,
          template_id: "classic",
        }),
      })
    );

    const body = await res.json();
    void insertedRow;
    // Expected P0 production behavior (currently FAILING):
    // 1. Summary must be visibly tailored when grounded across Career Profile entries
    expect(body.resume.tailored_content.summary).not.toBe(AI_ML_STUDENT_PROFILE.summary);
    // 2. Excluded ML GPU project should NOT be silently forced back on top/into active projects
    expect(body.resume.tailored_content.projects).toHaveLength(0);
    // 3. Agile Methodologies must NOT stay classified under "Programming Languages"
    const langGroup = body.resume.tailored_content.skills.find((s: MasterBankItem) =>
      /programming languages/i.test(s.title)
    );
    expect(langGroup?.tags ?? []).not.toContain("Agile Methodologies");
    // 4. Structured domain mismatch warning & strategy must be surfaced
    expect(body.tailoring?.strategy).toBe("mismatch");
    expect(body.tailoring?.compatibilityWarning?.visible).toBe(true);
  });

  it("reproduces defect: basic ATS analyzer loses numeric year thresholds and mixes phone/recruiter text into requirements", () => {
    const analysis = analyzeResume(
      enforceGroundedTailoring(
        {
          constraints: {
            grounding_mode: "strict_master_bank_only",
            allow_fabricated_entities: false,
            max_page_budget: 1,
            max_experience_items: 2,
            max_project_items: 1,
            max_bullets_per_item: 3,
          },
          selected_item_ids: {
            experience: [EXP_US_INTERNSHIP.id],
            projects: [],
            education: [EDU_BTECH.id],
            skills: [SKILL_LANGS_WITH_AGILE.id],
            certifications: [],
            achievements: [],
          },
          recommended_spacing_mode: "auto",
          tailored_summary: {
            original_text: AI_ML_STUDENT_PROFILE.summary ?? "",
            suggested_text: AI_ML_STUDENT_PROFILE.summary ?? "",
            matched_keywords: [],
            rationale: "No change",
          },
          bullet_diffs: [],
          skill_order: [],
          ats_score_before: 20,
          ats_score_after: 20,
          matched_keywords: [],
          missing_skills: [],
        },
        AI_ML_STUDENT_PROFILE,
        [EXP_US_INTERNSHIP, PROJ_ML, SKILL_LANGS_WITH_AGILE, EDU_BTECH]
      ).tailored_content,
      "classic",
      US_VOICE_BPO_JD
    );
    // Previously HR contact line leaked in and year requirements were ignored
    expect(analysis.matched.join(" ")).not.toContain("9988776655");
    expect(analysis.missing.join(" ")).not.toContain("bpo-recruiter");
  });

  it("AI-01 & AI-02: redacts embedded PII from prompts, deduplicates ledger evidence, and separates proposal rejection counters", () => {
    const dirtySummary =
      "Aarav Sharma — Contact aarav.sharma@example.test or +91 9876543210, linkedin.com/in/aarav-ml. I worked in 2023-2024 on Python APIs.";
    expect(sanitizePiiText(dirtySummary, AI_ML_STUDENT_PROFILE)).not.toContain("aarav.sharma@example.test");
    expect(sanitizePiiText(dirtySummary, AI_ML_STUDENT_PROFILE)).not.toContain("9876543210");
    expect(sanitizePiiText(dirtySummary, AI_ML_STUDENT_PROFILE)).toContain("2023-2024");

    const dirtyProfile: Profile = {
      ...AI_ML_STUDENT_PROFILE,
      summary: dirtySummary,
    };
    const dirtyItem: MasterBankItem = {
      ...EXP_US_INTERNSHIP,
      bullets: [
        "I utilized FastAPI in order to build Python APIs.",
        "Handled team inbox at aarav.sharma@example.test.",
      ],
    };

    const { userPrompt } = buildTailoringPrompts({
      companyName: "Acme Corp (hr@acme.example.test)",
      roleTitle: "Backend Engineer",
      jobDescription: "Build Python APIs. Email hiring@acme.example.test or call +1 (415) 555-0192.",
      profile: dirtyProfile,
      items: [dirtyItem],
      followUpAnswers: [
        {
          questionId: "q1",
          requirementId: "req-1",
          prompt: "Verify Python for aarav.sharma@example.test",
          status: "answered",
          yesNo: true,
          textValue: "Used FastAPI during 2024-2025; reach +91 9876543210",
        },
      ],
    });

    expect(userPrompt).not.toContain("aarav.sharma@example.test");
    expect(userPrompt).not.toContain("9876543210");
    expect(userPrompt).not.toContain("linkedin.com/in/aarav-ml");
    expect(userPrompt).not.toContain("hiring@acme.example.test");
    expect(userPrompt).not.toContain("555-0192");
    expect(userPrompt).not.toContain("Aarav Sharma");
    expect(userPrompt).toContain("2024-2025");

    const parsed = JSON.parse(userPrompt) as {
      candidate_evidence: Record<string, unknown>;
      ledger: Array<Record<string, unknown>>;
    };
    expect(parsed.candidate_evidence.profile_summary).toBeUndefined();
    expect(parsed.ledger.length).toBe(3);
    expect(parsed.ledger[0].rawOriginalStatement).toBeUndefined();

    const reviewed = reviewChanges(
      [
        { bad: "shape" },
        {
          changeId: "c-valid",
          sectionId: "experience",
          evidenceIds: [`ev-${dirtyItem.id}#0`],
          originalText: parsed.ledger[1].originalStatement as string,
          proposedText: "Used FastAPI to build Python APIs.",
          transformationType: "conciseness",
          explanation: "Tighten phrasing.",
        },
        {
          changeId: "c-redaction-token",
          sectionId: "experience",
          evidenceIds: [`ev-${dirtyItem.id}#1`],
          originalText: parsed.ledger[2].originalStatement as string,
          proposedText: "Handled inbox at [email].",
          transformationType: "clarity",
          explanation: "Keep email placeholder.",
        },
        {
          changeId: "c-bad-fact",
          sectionId: "summary",
          evidenceIds: ["ev-summary"],
          originalText: parsed.ledger[0].originalStatement as string,
          proposedText: "Senior architect with 10 years leading global cloud teams.",
          transformationType: "clarity",
          explanation: "Inflated seniority.",
        },
      ],
      dirtyProfile,
      [dirtyItem]
    );

    expect(reviewed.counters.malformedCount).toBe(1);
    expect(reviewed.counters.unsupportedCount).toBe(2);
    expect(reviewed.counters.validCount).toBe(1);
    expect(reviewed.data.bullet_diffs[0]?.suggested_text).toBe("Used FastAPI to build Python APIs.");
  });

  it("AI-02 production { changes } pipeline tracks malformedResponseCount, validAiEditCount, appliedAiEditCount, and deterministicChangeCount via POST /api/tailor", async () => {
    vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-role");
    vi.stubEnv("RATE_LIMIT_SECRET", "test-rate-limit-secret");
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");

    verifyFirebaseIdTokenMock.mockResolvedValue({
      uid: CANDIDATE_UID,
      email: AI_ML_STUDENT_PROFILE.email,
      name: AI_ML_STUDENT_PROFILE.full_name,
      firebase: { sign_in_provider: "google.com" },
    });
    supabaseRpcMock.mockResolvedValue({ data: 0, error: null });

    const expWithWordyBullet: MasterBankItem = {
      ...EXP_US_INTERNSHIP,
      bullets: [
        "I utilized FastAPI in order to build Python LLM prompt evaluation pipelines for US engineering stakeholders.",
        EXP_US_INTERNSHIP.bullets[1],
      ],
    };

    supabaseFromMock.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: AI_ML_STUDENT_PROFILE, error: null }) }) }),
          update: () => ({ eq: () => ({ select: () => ({ single: async () => ({ data: AI_ML_STUDENT_PROFILE, error: null }) }) }) }),
        };
      }
      if (table === "master_bank_items") {
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                order: () => ({
                  returns: async () => ({ data: [expWithWordyBullet, EDU_BTECH], error: null }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === "tailored_resumes") {
        return {
          insert: (row: Record<string, unknown>) => ({
            select: () => ({
              single: async () => ({
                data: {
                  id: "99999999-9999-4999-8999-999999999998",
                  revision: 0,
                  created_at: "2026-01-01T00:00:00.000Z",
                  updated_at: "2026-01-01T00:00:00.000Z",
                  ...row,
                },
                error: null,
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const prompts = buildTailoringPrompts({
      roleTitle: "AI/ML Engineer",
      jobDescription: "Seeking an AI/ML Engineer skilled in Python, FastAPI, and LLM evaluation pipelines.",
      profile: AI_ML_STUDENT_PROFILE,
      items: [expWithWordyBullet, EDU_BTECH],
    });
    const parsedPrompt = JSON.parse(prompts.userPrompt) as {
      ledger: Array<{ evidenceId: string; originalStatement: string }>;
    };
    const bulletEntry = parsedPrompt.ledger.find((e) => e.evidenceId.startsWith(`ev-${expWithWordyBullet.id}#0`));
    expect(bulletEntry).toBeTruthy();

    generateStructuredJsonMock.mockResolvedValue({
      provider: "gemini",
      model: "gemini-3.5-flash-lite",
      data: {
        changes: [
          { malformed: true },
          {
            changeId: "bad-claim-1",
            sectionId: "summary",
            evidenceIds: ["ev-summary"],
            originalText: AI_ML_STUDENT_PROFILE.summary ?? "",
            proposedText: "Principal architect with 12 years scaling multi-region Kubernetes clusters.",
            transformationType: "clarity",
            explanation: "Inflated seniority.",
          },
          {
            changeId: "valid-edit-1",
            sectionId: "experience",
            evidenceIds: [bulletEntry!.evidenceId],
            originalText: bulletEntry!.originalStatement,
            proposedText: "Used FastAPI to build Python LLM prompt evaluation pipelines for US engineering stakeholders.",
            transformationType: "conciseness",
            explanation: "Tightens phrasing while preserving grounded facts.",
          },
        ],
      },
    });

    const logs: string[] = [];
    const logSpy = vi.spyOn(console, "info").mockImplementation((...args: unknown[]) => {
      logs.push(args.map((a) => String(a)).join(" "));
    });

    const res = await postTailor(
      new Request("http://localhost/api/tailor", {
        method: "POST",
        headers: {
          Authorization: "Bearer good-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          job_description: "Seeking an AI/ML Engineer skilled in Python, FastAPI, and LLM evaluation pipelines.",
          template_id: "classic",
        }),
      })
    );
    logSpy.mockRestore();

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.tailoring?.rejectedClaims?.length).toBeGreaterThanOrEqual(1);

    const diagLine = logs.filter((l) => l.includes("[TailorDiag]") && l.includes('"gemini"')).at(-1);
    expect(diagLine).toBeTruthy();
    const diag = JSON.parse(diagLine!.replace(/^.*\[TailorDiag\]\s*/, "")) as Record<string, unknown>;
    expect(diag.malformedResponseCount).toBe(1);
    expect(diag.validAiEditCount).toBe(1);
    expect(diag.appliedAiEditCount).toBe(1);
    expect(typeof diag.deterministicChangeCount).toBe("number");
  });
});
