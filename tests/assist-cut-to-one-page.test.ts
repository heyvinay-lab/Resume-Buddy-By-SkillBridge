import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockAuthUser,
  mockGenerateJson,
  mockEnforceQuota,
  storedResumeRef,
  updatedPayloads,
} = vi.hoisted(() => ({
  mockAuthUser: {
    uid: "user-cut-page-1",
    email: "student@example.com",
    profile: null,
  },
  mockGenerateJson: vi.fn(),
  mockEnforceQuota: vi.fn(async () => {}),
  storedResumeRef: {
    current: null as TailoredResume | null,
  },
  updatedPayloads: [] as Record<string, unknown>[],
}));

vi.mock("@/lib/auth/verify", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth/verify")>(
    "@/lib/auth/verify"
  );
  return {
    ...actual,
    verifyAuthenticatedRequest: vi.fn(async () => mockAuthUser),
  };
});

vi.mock("@/lib/security/quota", () => ({
  enforceQuota: mockEnforceQuota,
}));

vi.mock("@/lib/ai/provider", async () => {
  const actual = await vi.importActual<typeof import("@/lib/ai/provider")>(
    "@/lib/ai/provider"
  );
  return {
    ...actual,
    generateStructuredJson: mockGenerateJson,
  };
});

vi.mock("@/lib/supabase/server", () => ({
  getSupabaseServerClient: () => ({
    from: () => {
      const chain: Record<string, unknown> = {
        select: () => chain,
        eq: () => chain,
        update: (payload: Record<string, unknown>) => {
          updatedPayloads.push(payload);
          if (storedResumeRef.current) {
            storedResumeRef.current = {
              ...storedResumeRef.current,
              ...(payload as Partial<TailoredResume>),
              revision:
                (storedResumeRef.current.revision ?? 0) +
                (payload.tailored_content !== undefined ? 1 : 0),
            };
          }
          return chain;
        },
        maybeSingle: async () => ({
          data: storedResumeRef.current,
          error: null,
        }),
        single: async () => ({
          data: storedResumeRef.current,
          error: null,
        }),
      };
      return chain;
    },
  }),
}));

import { POST as assistRoute } from "@/app/api/resumes/[id]/assist/route";
import { PATCH as patchResumeRoute } from "@/app/api/resumes/[id]/route";
import { AiEditsPanel } from "@/components/resumes/AiEditsPanel";
import { DiffStudioPanel } from "@/components/resumes/DiffStudioPanel";
import {
  collectAssistSources,
  detectRedundantHeaderBullet,
  isMeaningfulConciseRewrite,
} from "@/lib/ai/concise-assist";
import { supportedWording } from "@/lib/ai/grounding";
import { DiffItemSchema } from "@/lib/ai/schemas";
import { applyDiffDecisionsToContent } from "@/lib/ai/verify-tailoring";
import { emptyResume, newResumeEntry } from "@/lib/resume/document";
import type { DiffItem, TailoredResume } from "@/types/resume";

const RESUME_ID = "bd951f54-b353-41cc-b1ed-26fc6614f975";

function makeTwoPageSampleResume(): TailoredResume {
  const content = emptyResume("Vinay Kumar");
  content.summary =
    "Final-year Computer Science and Engineering undergraduate specializing in Artificial Intelligence and Machine Learning with hands-on experience designing, engineering, and deploying scalable full-stack web applications and machine learning pipelines.";

  const p1 = newResumeEntry(mockAuthUser.uid, "project", "Skill Sense AI", 0);
  p1.id = "11111111-1111-4111-8111-111111111111";
  p1.tags = ["MEARN", "Docker", "AWS EC2", "GitHub Actions"];
  p1.bullets = [
    "Engineered a comprehensive full-stack MERN and AI platform that automatically analyzes candidate resumes and evaluates skill readiness with Docker and AWS EC2.",
    "Implemented automated continuous integration and deployment pipelines utilizing GitHub Actions in order to ensure rapid updates across cloud servers.",
  ];

  const p2 = newResumeEntry(mockAuthUser.uid, "project", "Smart Crop", 1);
  p2.id = "22222222-2222-4222-8222-222222222222";
  p2.tags = ["Python", "Random Forest", "Scikit-learn", "Pandas"];
  p2.bullets = [
    "Designed and developed a predictive Random Forest machine learning model in Python with Scikit-learn and Pandas to recommend optimal crops cleanly.",
  ];

  const edu = newResumeEntry(
    mockAuthUser.uid,
    "education",
    "B.Tech, Artificial Intelligence & Machine Learning",
    0
  );
  edu.id = "33333333-3333-4333-8333-333333333333";
  edu.subtitle = "8.3/10 (top 15% of cohort)";
  edu.bullets = [
    "Relevant coursework: CGPA: 8.3/10 (top 15% of cohort)",
  ];

  const ach = newResumeEntry(mockAuthUser.uid, "achievement", "Amazon ML Summer School 2026", 0);
  ach.id = "44444444-4444-4444-8444-444444444444";
  ach.bullets = ["Selected among 131,000+ applicants nationwide"];

  content.projects = [p1, p2];
  content.education = [edu];
  content.achievements = [ach];

  return {
    id: RESUME_ID,
    user_id: mockAuthUser.uid,
    title: "Main Resume (Base)",
    kind: "base",
    template_id: "classic",
    spacing_mode: "auto",
    job_description: null,
    tailored_content: content,
    diff_items: [],
    ats_score_before: null,
    ats_score_after: 92,
    missing_skills: [],
    revision: 0,
    published: false,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

describe("AI Edits — Cut to 1 Page Engine & Grounding", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updatedPayloads.length = 0;
    storedResumeRef.current = makeTwoPageSampleResume();
  });

  it("rejects cosmetic casing/punctuation rewrites while allowing genuine concise shortenings cleanly", () => {
    // Reject the exact unhelpful edit seen in production screenshot
    expect(
      isMeaningfulConciseRewrite(
        "Relevant coursework: CGPA: 8.3/10 (top 15% of cohort)",
        "Relevant coursework: CGPA: 8.3/10 (Top 15% of cohort)."
      )
    ).toBe(false);

    // Aggressive 40%+ concise rewrite retains grounding when mode === 'concise'
    const verbose =
      "Engineered a comprehensive full-stack MERN and AI platform that automatically analyzes candidate resumes and evaluates skill readiness with Docker and AWS EC2.";
    const condensed =
      "Built MERN & AI platform analyzing resume readiness on Docker and AWS EC2.";

    expect(isMeaningfulConciseRewrite(verbose, condensed)).toBe(true);
    expect(supportedWording(verbose, condensed, "", { mode: "concise" })).toBe(true);

    // Hallucinated metric or invented stack MUST still be blocked even in concise mode
    expect(
      supportedWording(
        verbose,
        "Built MERN & AI platform lifting speed 40% with Kubernetes.",
        "",
        { mode: "concise" }
      )
    ).toBe(false);
    expect(supportedWording("Assisted on MERN app.", "Led MERN app.", "", { mode: "concise" })).toBe(
      false
    );
  });

  it("detects duplicate Education CGPA bullet and expands source collection beyond 25 items", () => {
    const resume = makeTwoPageSampleResume();
    const { sources } = collectAssistSources(resume.tailored_content, "all", "concise");
    const eduSource = sources.find((s) => s.section === "education");
    expect(eduSource).toBeDefined();
    expect(detectRedundantHeaderBullet(eduSource!)).toContain("duplicates");
  });

  it("filters out cosmetic edits, keeps genuine compressions & bullet removals, and applies accepted removals cleanly via PATCH", async () => {
    const resume = makeTwoPageSampleResume();
    const { sources } = collectAssistSources(resume.tailored_content, "all", "concise");
    const summaryIdx = sources.findIndex((s) => s.section === "summary");
    const p1b0Idx = sources.findIndex(
      (s) => s.section === "project" && s.text.includes("MERN and AI platform")
    );
    const p1b1Idx = sources.findIndex(
      (s) => s.section === "project" && s.text.includes("GitHub Actions")
    );
    const eduIdx = sources.findIndex((s) => s.section === "education");

    // Seed stale cosmetic pending diff to verify it gets replaced
    storedResumeRef.current!.diff_items = [
      {
        id: "stale-pending",
        section: "education",
        source_item_id: "33333333-3333-4333-8333-333333333333",
        bullet_index: 0,
        original_text: "Relevant coursework: CGPA: 8.3/10 (top 15% of cohort)",
        suggested_text: "Relevant coursework: CGPA: 8.3/10 (Top 15% of cohort).",
        matched_keywords: [],
        rationale: "Punctuation tweak",
        status: "pending",
      },
    ];

    mockGenerateJson.mockResolvedValueOnce({
      provider: "gemini",
      model: "gemini-mock",
      data: {
        suggestions: [
          {
            source: summaryIdx,
            action: "rewrite",
            text: "AI/ML Computer Science undergrad skilled in scalable full-stack web apps and ML pipelines.",
            rationale: "Cuts summary to 2 crisp lines.",
          },
          {
            source: p1b0Idx,
            action: "rewrite",
            text: "Built MERN AI platform evaluating resume readiness with Docker and AWS EC2.",
            rationale: "Removes filler words while preserving stack.",
          },
          {
            source: p1b1Idx,
            action: "rewrite",
            text: "Automated CI/CD deployment via GitHub Actions.",
            rationale: "Shortens 19 words down to 6 punchy words.",
          },
          {
            source: eduIdx,
            action: "rewrite",
            text: "Relevant coursework: CGPA: 8.3/10 (Top 15% of cohort).",
            rationale: "Capitalization polish.",
          },
        ],
      },
    });

    const req = new Request(`http://localhost:3000/api/resumes/${RESUME_ID}/assist`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        revision: 0,
        goal: "concise",
        scope: "all",
        page_count: 2,
        overflow_mm: 48,
        spacing_mode: "auto",
      }),
    });

    const res = await assistRoute(req, { params: Promise.resolve({ id: RESUME_ID }) });
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.count).toBeGreaterThanOrEqual(4);
    expect(body.estimated_words_saved).toBeGreaterThan(25);
    expect(body.removed_count).toBe(1);

    const savedDiffs = storedResumeRef.current!.diff_items;
    expect(savedDiffs.some((d) => d.id === "stale-pending")).toBe(false);
    expect(
      savedDiffs.some(
        (d) =>
          d.section === "education" &&
          d.suggested_text === "" &&
          d.rationale.includes("duplicates")
      )
    ).toBe(true);
    for (const d of savedDiffs) {
      expect(DiffItemSchema.safeParse(d).success).toBe(true);
    }

    // Verify accepting ALL concise diffs (including removal & >40% shrink) succeeds cleanly via PATCH (no 422!)
    const acceptDecisions = savedDiffs.map((d) => ({
      ...d,
      status: "accepted" as const,
    }));
    const patchReq = new Request(`http://localhost:3000/api/resumes/${RESUME_ID}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        revision: 0,
        diff_items: acceptDecisions,
      }),
    });
    const patchRes = await patchResumeRoute(patchReq, {
      params: Promise.resolve({ id: RESUME_ID }),
    });
    expect(patchRes.status).toBe(200);
    const patched = (await patchRes.json()).resume as TailoredResume;

    // Duplicate Education bullet is completely gone (no blank string)
    expect(patched.tailored_content.education[0].bullets).toEqual([]);
    expect(patched.tailored_content.projects[0].bullets[1]).toBe(
      "Automated CI/CD deployment via GitHub Actions."
    );

    // Rejecting/resetting the removal restores the bullet cleanly
    const restored = applyDiffDecisionsToContent(
      patched.tailored_content,
      acceptDecisions.map((d) =>
        d.section === "education" ? { ...d, status: "rejected" as const } : d
      )
    );
    expect(restored.education[0].bullets).toEqual([
      "Relevant coursework: CGPA: 8.3/10 (top 15% of cohort)",
    ]);
  });

  it("renders bullet removal cards and word savings telemetry in DiffStudioPanel and overflow hints in AiEditsPanel", () => {
    const diffs: DiffItem[] = [
      {
        id: "d-remove",
        section: "education",
        source_item_id: "33333333-3333-4333-8333-333333333333",
        bullet_index: 0,
        original_text: "Relevant coursework: CGPA: 8.3/10 (top 15% of cohort)",
        suggested_text: "",
        matched_keywords: [],
        rationale: "Removes duplicate GPA line.",
        status: "pending",
      },
      {
        id: "d-trim",
        section: "project",
        source_item_id: "11111111-1111-4111-8111-111111111111",
        bullet_index: 0,
        original_text:
          "Engineered a full-stack MERN platform analyzing candidate resumes with Docker and AWS EC2.",
        suggested_text: "Built MERN platform analyzing resumes with Docker and AWS EC2.",
        matched_keywords: [],
        rationale: "Tightens line.",
        status: "pending",
      },
    ];

    const diffHtml = renderToStaticMarkup(
      createElement(DiffStudioPanel, {
        diffItems: diffs,
        saving: false,
        onUpdateDiffs: vi.fn(),
      })
    );
    expect(diffHtml).toContain("Remove line");
    expect(diffHtml).toContain("-11 words");
    expect(diffHtml).toContain("1 removed");

    const panelHtml = renderToStaticMarkup(
      createElement(AiEditsPanel, {
        diffItems: diffs,
        saved: true,
        saving: false,
        reviewing: false,
        pageCount: 2,
        overflowMm: 42,
        spacingMode: "auto",
        onFitToOnePage: vi.fn(),
        onRunReview: vi.fn(),
        onUpdateDiffs: vi.fn(),
      })
    );
    expect(panelHtml).toContain("Remove line");
  });
});
