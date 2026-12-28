import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Profile } from "@/types/resume";

const NOW = "2026-12-28T00:00:00.000Z";

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: "uid-p0a-user",
    email: "",
    full_name: "",
    phone: null,
    location: null,
    linkedin_url: null,
    github_url: null,
    portfolio_url: null,
    social_links: [],
    summary: null,
    languages: [],
    is_guest: false,
    onboarding_completed_at: null,
    onboarding_dismissed_at: null,
    created_at: NOW,
    updated_at: NOW,
    ...overrides,
  };
}

let mockAuthProfile: Profile = makeProfile();
let mockAuthName: string | null = null;
let mockAuthEmail: string | null = null;
const capturedProviderCalls: Array<{ systemPrompt: string; userPrompt: string }> = [];
const mockGenerateStructuredJson = vi.fn(
  async (options: { systemPrompt: string; userPrompt: string }) => {
    capturedProviderCalls.push({
      systemPrompt: options.systemPrompt,
      userPrompt: options.userPrompt,
    });
    return {
      provider: "gemini" as const,
      model: "gemini-mock",
      data: {
        original_text: "Built APIs.",
        suggested_text: "Built scalable backend APIs for web services.",
        suggested_bullets: ["Developed backend APIs for web services."],
        rationale: "Clarified wording using only stated facts.",
      },
    };
  }
);
const mockVerifyAuthenticatedRequest = vi.fn(async () => ({
  uid: mockAuthProfile.id,
  email: mockAuthEmail,
  name: mockAuthName,
  profile: mockAuthProfile,
}));
const mockEnforceQuota = vi.fn(async () => undefined);

vi.mock("@/lib/auth/verify", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/verify")>();
  return {
    ...actual,
    verifyAuthenticatedRequest: (...args: unknown[]) =>
      mockVerifyAuthenticatedRequest(...(args as [])),
  };
});

vi.mock("@/lib/security/quota", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/security/quota")>();
  return {
    ...actual,
    enforceQuota: (...args: unknown[]) => mockEnforceQuota(...(args as [])),
  };
});

vi.mock("@/lib/ai/provider", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/ai/provider")>();
  return {
    ...actual,
    generateStructuredJson: (...args: unknown[]) =>
      mockGenerateStructuredJson(
        ...(args as [{ systemPrompt: string; userPrompt: string }])
      ),
  };
});

import { POST } from "@/app/api/onboarding/assist/route";
import { buildTailoringPrompts } from "@/lib/ai/prompts";
import { createEmptyOnboardingDraft } from "@/features/onboarding/schemas/onboardingSchema";

function makeAssistRequest(body: Record<string, unknown>) {
  return new Request("http://localhost:3000/api/onboarding/assist", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer synthetic-test-token",
    },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  capturedProviderCalls.length = 0;
  mockAuthProfile = makeProfile();
  mockAuthName = null;
  mockAuthEmail = null;
  mockGenerateStructuredJson.mockClear();
  mockVerifyAuthenticatedRequest.mockClear();
  mockEnforceQuota.mockClear();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("P0-A (PRIVACY-ONBOARDING-P0) — Route-Level Onboarding Privacy Matrix (AI-P0-01 .. AI-P0-25)", () => {
  it("AI-P0-01: original Zora/Pune reproduction through actual /api/onboarding/assist route", async () => {
    // New onboarding user whose server profile is not populated yet — client sends redaction_context
    mockAuthProfile = makeProfile({ full_name: "", location: null, portfolio_url: null });
    const res = await POST(
      makeAssistRequest({
        mode: "improve_writing",
        text: "Zora built APIs in Pune. Portfolio https://zora.example/work",
        target_role: "Backend Engineer",
        career_stage: "college_student",
        skills: ["Node.js", "PostgreSQL"],
        redaction_context: {
          full_name: "Zora",
          location: "Pune",
          portfolio_url: "https://zora.example/work",
        },
      })
    );

    expect(res.status).toBe(200);
    expect(capturedProviderCalls).toHaveLength(1);
    const parsed = JSON.parse(capturedProviderCalls[0].userPrompt) as {
      draft_text: string;
    };
    expect(parsed.draft_text).toBe("[candidate] built APIs in [location]. Portfolio [link]");
    expect(capturedProviderCalls[0].userPrompt).not.toContain("Zora");
    expect(capturedProviderCalls[0].userPrompt).not.toContain("Pune");
    expect(capturedProviderCalls[0].userPrompt).not.toContain("zora.example");
    expect(capturedProviderCalls[0].userPrompt).toContain("Node.js");
    expect(capturedProviderCalls[0].userPrompt).toContain("PostgreSQL");
  });

  it("AI-P0-02 to AI-P0-05: single-word, multi-word, Unicode, and mixed-case candidate names", async () => {
    const cases = [
      { name: "Zora", text: "Zora developed React dashboards.", banned: "zora", keep: "React dashboards" },
      { name: "Aarav Mehta", text: "Aarav Mehta built Python APIs.", banned: "aarav mehta", keep: "Python APIs" },
      { name: "Zoë Müller", text: "Zoë Müller engineered TypeScript tools.", banned: "zoë müller", keep: "TypeScript tools" },
      { name: "Zora", text: "zora and ZORA delivered SQL migrations.", banned: "zora", keep: "SQL migrations" },
    ];
    for (const c of cases) {
      capturedProviderCalls.length = 0;
      const res = await POST(
        makeAssistRequest({
          mode: "improve_writing",
          text: c.text,
          target_role: "Software Engineer",
          career_stage: "recent_graduate",
          skills: ["SQL"],
          redaction_context: { full_name: c.name },
        })
      );
      expect(res.status).toBe(200);
      const sent = JSON.parse(capturedProviderCalls[0].userPrompt) as { draft_text: string };
      expect(sent.draft_text.toLowerCase()).not.toContain(c.banned);
      expect(sent.draft_text).toContain("[candidate]");
      expect(sent.draft_text).toContain(c.keep);
    }
  });

  it("AI-P0-06 to AI-P0-09: known location in summary, email, phone, and arbitrary portfolio URL", async () => {
    const res = await POST(
      makeAssistRequest({
        mode: "suggest_summary",
        text: "Computer science student based in Pune. Contact zora.private@mail.test or +91 98765 43210. Work at https://custom-portfolio.org/zora and my-site.dev/cv.",
        target_role: "Frontend Engineer in Pune",
        career_stage: "college_student",
        skills: ["React", "TypeScript"],
        redaction_context: {
          full_name: "Zora",
          email: "zora.private@mail.test",
          phone: "+91 98765 43210",
          location: "Pune, Maharashtra, India",
          portfolio_url: "https://custom-portfolio.org/zora",
        },
      })
    );
    expect(res.status).toBe(200);
    const sent = capturedProviderCalls[0].userPrompt;
    for (const banned of ["Pune", "zora.private@mail.test", "98765 43210", "custom-portfolio.org", "my-site.dev"]) {
      expect(sent).not.toContain(banned);
    }
    expect(sent).toContain("[location]");
    expect(sent).toContain("[email]");
    expect(sent).toContain("[phone]");
    expect(sent).toContain("[link]");
    expect(sent).toContain("React");
    expect(sent).toContain("TypeScript");
  });

  it("AI-P0-10: candidate identifiers inside skills/tags are sanitized while real skills survive", async () => {
    const res = await POST(
      makeAssistRequest({
        mode: "improve_writing",
        text: "Built web applications using React and Docker.",
        target_role: "Web Developer",
        career_stage: "college_student",
        skills: ["React", "Zora", "zora@example.test", "https://zora.example/skills", "Docker", "Pune"],
        redaction_context: {
          full_name: "Zora",
          email: "zora@example.test",
          location: "Pune",
          portfolio_url: "https://zora.example/skills",
        },
      })
    );
    expect(res.status).toBe(200);
    const parsed = JSON.parse(capturedProviderCalls[0].userPrompt) as { verified_skills: string[] };
    const joined = parsed.verified_skills.join(" ");
    expect(joined).not.toContain("Zora");
    expect(joined).not.toContain("zora@example.test");
    expect(joined).not.toContain("zora.example");
    expect(joined).not.toContain("Pune");
    expect(parsed.verified_skills).toContain("React");
    expect(parsed.verified_skills).toContain("Docker");
  });

  it("AI-P0-11: candidate identifiers in follow-up answers are scrubbed in tailoring prompts", () => {
    const profile = makeProfile({
      full_name: "Zora",
      email: "zora@example.test",
      phone: "+91 98765 43210",
      location: "Pune",
      portfolio_url: "https://zora.example/work",
      summary: "Built backend APIs in Java.",
    });
    const prompts = buildTailoringPrompts({
      jobDescription: "Backend Engineer in Pune with Java and PostgreSQL.",
      profile,
      items: [],
      followUpAnswers: [
        {
          questionId: "q-1",
          requirementId: "req-1",
          prompt: "Confirm Zora availability",
          status: "answered",
          yesNo: true,
          textValue: "Zora lives in Pune and can share https://zora.example/proof or zora@example.test",
          selectedOptions: ["Pune"],
        },
      ],
    });
    const parsed = JSON.parse(prompts.userPrompt) as {
      candidate_evidence: { confirmed_follow_up_facts: unknown };
      target_job_description: string;
    };
    const candFollowUps = JSON.stringify(parsed.candidate_evidence.confirmed_follow_up_facts);
    expect(candFollowUps).not.toContain("Zora");
    expect(candFollowUps).not.toContain("Pune");
    expect(candFollowUps).not.toContain("zora.example");
    expect(candFollowUps).not.toContain("zora@example.test");
    // AI-P0-16: Job location retained in JD
    expect(parsed.target_job_description).toContain("Pune");
  });

  it("AI-P0-12: empty optional contact fields succeed without error", async () => {
    const res = await POST(
      makeAssistRequest({
        mode: "improve_writing",
        text: "Built a React study planner for classmates.",
        target_role: "Frontend Intern",
        career_stage: "college_student",
        skills: ["React"],
        redaction_context: {
          full_name: "",
          email: null,
          phone: null,
          location: "",
          linkedin_url: null,
          github_url: null,
          portfolio_url: null,
          social_links: [],
        },
      })
    );
    expect(res.status).toBe(200);
    const parsed = JSON.parse(capturedProviderCalls[0].userPrompt) as { draft_text: string };
    expect(parsed.draft_text).toContain("React study planner");
  });

  it("AI-P0-13: missing redaction_context still applies trusted server profile and unconditional contact scrubbing", async () => {
    mockAuthProfile = makeProfile({
      full_name: "Zora",
      location: "Pune",
      email: "zora@example.test",
      portfolio_url: "https://zora.example/work",
    });
    const res = await POST(
      makeAssistRequest({
        mode: "improve_writing",
        text: "Zora built APIs in Pune. Reach zora@example.test or https://zora.example/work",
        target_role: "Backend Engineer",
        career_stage: "recent_graduate",
        skills: ["Node.js"],
      })
    );
    expect(res.status).toBe(200);
    const parsed = JSON.parse(capturedProviderCalls[0].userPrompt) as { draft_text: string };
    expect(parsed.draft_text).not.toContain("Zora");
    expect(parsed.draft_text).not.toContain("Pune");
    expect(parsed.draft_text).not.toContain("zora@example.test");
    expect(parsed.draft_text).not.toContain("zora.example");
    expect(parsed.draft_text).toContain("APIs");
  });

  it("AI-P0-14: ambiguous programming-language names Ruby and Go are redacted as subjects while preserving language references", async () => {
    // Case 1: Ruby
    const rubyRes = await POST(
      makeAssistRequest({
        mode: "improve_writing",
        text: "Ruby built an application using Ruby on Rails.",
        target_role: "Backend Engineer",
        career_stage: "recent_graduate",
        skills: ["Ruby on Rails"],
        redaction_context: { full_name: "Ruby" },
      })
    );
    expect(rubyRes.status).toBe(200);
    const rubySent = JSON.parse(capturedProviderCalls[0].userPrompt) as { draft_text: string };
    expect(rubySent.draft_text).toBe("[candidate] built an application using Ruby on Rails.");

    // Case 2: Go
    capturedProviderCalls.length = 0;
    const goRes = await POST(
      makeAssistRequest({
        mode: "improve_writing",
        text: "Go developed a backend service using Go.",
        target_role: "Systems Engineer",
        career_stage: "working_professional",
        skills: ["Go"],
        redaction_context: { full_name: "Go" },
      })
    );
    expect(goRes.status).toBe(200);
    const goSent = JSON.parse(capturedProviderCalls[0].userPrompt) as { draft_text: string };
    expect(goSent.draft_text).toBe("[candidate] developed a backend service using Go.");
  });

  it("AI-P0-15: legitimate technical terminology survives even when matching candidate name", async () => {
    const res = await POST(
      makeAssistRequest({
        mode: "improve_writing",
        text: "Built services with Ruby on Rails, Go, React, Next.js, Node 20.11, and PostgreSQL during 2023-2025.",
        target_role: "Full-Stack Engineer",
        career_stage: "working_professional",
        skills: ["Ruby on Rails", "Go", "PostgreSQL"],
        redaction_context: { full_name: "Ruby" },
      })
    );
    expect(res.status).toBe(200);
    const sent = JSON.parse(capturedProviderCalls[0].userPrompt) as { draft_text: string };
    expect(sent.draft_text).toContain("Ruby on Rails");
    expect(sent.draft_text).toContain("Go");
    expect(sent.draft_text).toContain("Next.js");
    expect(sent.draft_text).toContain("20.11");
    expect(sent.draft_text).toContain("2023-2025");
  });

  it("AI-P0-16: job location survives in tailoring prompts while candidate location is scrubbed", () => {
    const prompts = buildTailoringPrompts({
      jobDescription: "Seeking a Backend Engineer based in Pune, India with Docker and SQL.",
      profile: makeProfile({ full_name: "Zora", location: "Pune", summary: "Zora lives in Pune and writes SQL APIs." }),
      items: [],
    });
    const parsed = JSON.parse(prompts.userPrompt) as {
      target_job_description: string;
      ledger: Array<{ originalStatement: string }>;
    };
    expect(parsed.target_job_description).toContain("Pune");
    expect(JSON.stringify(parsed.ledger)).not.toContain("Pune");
    expect(JSON.stringify(parsed.ledger)).toContain("SQL APIs");
  });

  it("AI-P0-17: original onboarding state is never mutated by sanitization", async () => {
    const draft = createEmptyOnboardingDraft("uid-p0a-user");
    draft.personalInformation.full_name = "Zora";
    draft.personalInformation.location = "Pune";
    draft.personalInformation.summary = "Zora built APIs in Pune. Portfolio https://zora.example/work";
    const snapshot = structuredClone(draft);

    const res = await POST(
      makeAssistRequest({
        mode: "improve_writing",
        text: draft.personalInformation.summary,
        target_role: "Backend Engineer",
        career_stage: "college_student",
        skills: ["Node.js"],
        redaction_context: {
          full_name: draft.personalInformation.full_name,
          location: draft.personalInformation.location,
          portfolio_url: "https://zora.example/work",
        },
      })
    );
    expect(res.status).toBe(200);
    expect(draft).toEqual(snapshot);
  });

  it("AI-P0-18: sanitization failure prevents provider transmission and never falls back to raw text", async () => {
    const sanitizeMod = await import("@/lib/ai/sanitize-pii");
    const spy = vi.spyOn(sanitizeMod, "sanitizePiiText").mockImplementationOnce(() => {
      throw new sanitizeMod.AiPrivacyError("forced redaction failure");
    });

    const res = await POST(
      makeAssistRequest({
        mode: "improve_writing",
        text: "Zora built secret APIs in Pune.",
        target_role: "Backend Engineer",
        career_stage: "college_student",
        skills: ["Node.js"],
        redaction_context: { full_name: "Zora", location: "Pune" },
      })
    );
    spy.mockRestore();
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(capturedProviderCalls).toHaveLength(0);
    const bodyText = await res.text();
    expect(bodyText).not.toContain("Zora");
    expect(bodyText).not.toContain("Pune");
  });

  it("AI-P0-19 & AI-P0-20: onboarding route delegates strictly sanitized payload to provider adapter (fallback & log-privacy covered in tests/provider.test.ts)", async () => {
    const res = await POST(
      makeAssistRequest({
        mode: "improve_writing",
        text: "Zora built APIs in Pune. Portfolio https://zora.example/work",
        target_role: "Backend Engineer",
        career_stage: "college_student",
        skills: ["PostgreSQL"],
        redaction_context: {
          full_name: "Zora",
          location: "Pune",
          portfolio_url: "https://zora.example/work",
        },
      })
    );
    expect(res.status).toBe(200);
    expect(capturedProviderCalls).toHaveLength(1);
    const parsed = JSON.parse(capturedProviderCalls[0].userPrompt) as { draft_text: string };
    expect(parsed.draft_text).toBe("[candidate] built APIs in [location]. Portfolio [link]");
  });

  it("AI-P0-21: redaction_context is strictly excluded from serialized provider prompts, logs, and responses", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const res = await POST(
      makeAssistRequest({
        mode: "project_bullets",
        text: "Built a task tracker app in React and Firebase.",
        target_role: "Frontend Developer",
        career_stage: "college_student",
        skills: ["React", "Firebase"],
        redaction_context: {
          full_name: "SentinelNameXZ",
          email: "sentinel.xz@example.test",
          phone: "+1 555-867-5309",
          location: "SentinelCityXZ",
          linkedin_url: "https://linkedin.com/in/sentinel-xz",
          github_url: "https://github.com/sentinel-xz",
          portfolio_url: "https://sentinel-xz.example/site",
          social_links: [{ url: "https://custom-xz.example/me" }],
        },
      })
    );
    expect(res.status).toBe(200);
    const combinedProvider =
      capturedProviderCalls[0].systemPrompt + "\n" + capturedProviderCalls[0].userPrompt;
    const responseText = await res.text();
    const warnText = warnSpy.mock.calls.map((c) => JSON.stringify(c)).join("\n");
    for (const sentinel of [
      "redaction_context",
      "SentinelNameXZ",
      "sentinel.xz@example.test",
      "867-5309",
      "SentinelCityXZ",
      "sentinel-xz",
      "sentinel-xz.example",
      "custom-xz.example",
    ]) {
      expect(combinedProvider).not.toContain(sentinel);
      expect(responseText).not.toContain(sentinel);
      expect(warnText).not.toContain(sentinel);
    }
  });

  it("AI-P0-22 & AI-P0-23: tailoring privacy and accepted AI evidence remain grounded and usable", async () => {
    const res = await POST(
      makeAssistRequest({
        mode: "project_bullets",
        text: "Zora built an offline media gallery app using Kotlin and Jetpack Compose in Pune.",
        target_role: "Android Developer",
        career_stage: "college_student",
        skills: ["Kotlin", "Jetpack Compose"],
        redaction_context: { full_name: "Zora", location: "Pune" },
      })
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      status: string;
      suggested_bullets: string[];
      original_text: string;
    };
    expect(json.status).toBe("ok");
    expect(json.original_text).toBe(
      "[candidate] built an offline media gallery app using Kotlin and Jetpack Compose in [location]."
    );
    expect(json.suggested_bullets.length).toBeGreaterThanOrEqual(1);
    const sent = capturedProviderCalls[0].userPrompt;
    expect(sent).toContain("Kotlin");
    expect(sent).toContain("Jetpack Compose");
    expect(sent).not.toContain("Zora");
    expect(sent).not.toContain("Pune");
  });

  it("AI-P0-24: malformed redaction_context is rejected safely with HTTP 400 and never calls provider", async () => {
    const malformedPayloads = [
      { redaction_context: "Zora" },
      { redaction_context: { full_name: 12345 } },
      { redaction_context: { full_name: "Zora", extra_profile_dump: "secret" } },
      { redaction_context: { social_links: Array.from({ length: 15 }, () => ({ url: "https://a.example" })) } },
    ];
    for (const extra of malformedPayloads) {
      capturedProviderCalls.length = 0;
      const res = await POST(
        makeAssistRequest({
          mode: "improve_writing",
          text: "Built a React app.",
          target_role: "Frontend Engineer",
          career_stage: "college_student",
          skills: ["React"],
          ...extra,
        })
      );
      expect(res.status).toBe(400);
      expect(capturedProviderCalls).toHaveLength(0);
    }
  });

  it("AI-P0-25: regeneration with a different objective applies identical PII protection", async () => {
    const first = await POST(
      makeAssistRequest({
        mode: "improve_writing",
        objective: "improve_clarity",
        text: "Zora built APIs in Pune. Portfolio https://zora.example/work",
        target_role: "Backend Engineer",
        career_stage: "college_student",
        skills: ["Node.js"],
        redaction_context: { full_name: "Zora", location: "Pune", portfolio_url: "https://zora.example/work" },
      })
    );
    const regen = await POST(
      makeAssistRequest({
        mode: "improve_writing",
        objective: "make_concise",
        text: "Zora built APIs in Pune. Portfolio https://zora.example/work",
        target_role: "Backend Engineer",
        career_stage: "college_student",
        skills: ["Node.js"],
        redaction_context: { full_name: "Zora", location: "Pune", portfolio_url: "https://zora.example/work" },
      })
    );
    expect(first.status).toBe(200);
    expect(regen.status).toBe(200);
    expect(capturedProviderCalls).toHaveLength(2);
    const p1 = JSON.parse(capturedProviderCalls[0].userPrompt) as { draft_text: string; objective: string };
    const p2 = JSON.parse(capturedProviderCalls[1].userPrompt) as { draft_text: string; objective: string };
    expect(p1.draft_text).toBe("[candidate] built APIs in [location]. Portfolio [link]");
    expect(p2.draft_text).toBe("[candidate] built APIs in [location]. Portfolio [link]");
    expect(p2.objective).toBe("make_concise");
  });
});
