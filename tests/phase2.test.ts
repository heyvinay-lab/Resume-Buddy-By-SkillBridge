import type { DecodedIdToken } from "firebase-admin/auth";
import { describe, expect, it } from "vitest";
import { formatProjectHeading } from "@/components/templates/formatters";
import { GET as getHealth } from "@/app/api/health/route";
import { POST as ingestResumeRoute } from "@/app/api/ingest-resume/route";
import { GET as getMasterBank } from "@/app/api/master-bank/route";
import { POST as postOnboarding } from "@/app/api/onboarding/route";
import { POST as parsePdf } from "@/app/api/parse-pdf/route";
import { GET as getResumeById } from "@/app/api/resumes/[id]/route";
import { GET as getResumes, POST as postResumes } from "@/app/api/resumes/route";
import { POST as postTailor } from "@/app/api/tailor/route";
import { parseJsonWithZod } from "@/lib/ai/provider";
import {
  BaseResumeCreateSchema,
  DiffSectionSchema,
  OnboardingSubmitSchema,
  SpacingModeSchema,
  TailorAIResponseSchema,
  TailorRequestSchema,
} from "@/lib/ai/schemas";
import {
  applyDiffDecisionsToContent,
  enforceGroundedTailoring,
} from "@/lib/ai/verify-tailoring";
import {
  apiErrorResponse,
  AuthError,
  extractBearerToken,
  verifyAuthenticatedRequest,
} from "@/lib/auth/verify";
import {
  assertSufficientPdfText,
  PdfValidationError,
  validatePdfUpload,
} from "@/lib/pdf/extract-text";
import {
  BASE_RESUME_TITLE,
  buildBaseResumeContent,
  hasCompletedOnboarding,
} from "@/lib/resume/base-resume";
import { solveAndApplyAutoFit } from "@/lib/resume/auto-fit";
import {
  recordAutoSpacingPreference,
  recordManualSpacingPreference,
  resolveEffectiveSpacing,
} from "@/lib/resume/spacing-preference";
import type {
  MasterBankItem,
  Profile,
  TailorAIResponse,
  TailoredResume,
} from "@/types/resume";

const MOCK_PROFILE: Profile = {
  id: "firebase-uid-123",
  email: "alex@example.com",
  full_name: "Alex Example",
  phone: "+1 202-555-0142",
  location: "Chicago, IL",
  linkedin_url: "https://linkedin.com/in/example-developer",
  github_url: "https://github.com/example-developer",
  portfolio_url: "https://portfolio.example.test/",
  summary: "Computer Science undergraduate building Android and Next.js apps.",
  languages: [{ name: "English", proficiency: "Professional" }],
  is_guest: false,
  created_at: "2026-12-02T00:00:00.000Z",
  updated_at: "2026-12-02T00:00:00.000Z",
};

const MOCK_ITEMS: MasterBankItem[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    user_id: MOCK_PROFILE.id,
    item_type: "project",
    title: "Offline Gallery",
    subtitle: "Android Media Manager",
    location: null,
    start_date: "2025",
    end_date: "2026",
    is_current: false,
    bullets: [
      "Built an offline Android app with Kotlin and Jetpack Compose.",
      "Integrated Android MediaStore for reversible system Trash deletion.",
    ],
    tags: ["Kotlin", "Jetpack Compose", "Media3"],
    metadata: { live_url: "https://gallery.example.test/" },
    sort_order: 0,
    created_at: "2026-12-02T00:00:00.000Z",
    updated_at: "2026-12-02T00:00:00.000Z",
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    user_id: MOCK_PROFILE.id,
    item_type: "skill",
    title: "Programming Languages",
    subtitle: null,
    location: null,
    start_date: null,
    end_date: null,
    is_current: false,
    bullets: [],
    tags: ["Java", "Kotlin", "TypeScript"],
    metadata: {},
    sort_order: 1,
    created_at: "2026-12-02T00:00:00.000Z",
    updated_at: "2026-12-02T00:00:00.000Z",
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    user_id: MOCK_PROFILE.id,
    item_type: "education",
    title: "B.Tech in Computer Science",
    subtitle: "Example Technical College",
    location: "Chicago",
    start_date: "2023",
    end_date: "2027",
    is_current: true,
    bullets: ["CGPA: 6.54/10"],
    tags: [],
    metadata: { year_label: "Expected Graduation: 2027" },
    sort_order: 2,
    created_at: "2026-12-02T00:00:00.000Z",
    updated_at: "2026-12-02T00:00:00.000Z",
  },
];

describe("TailorAIResponse Zod & Grounding Contracts", () => {
  it("validates compliant TailorAIResponse JSON and strips markdown fences", () => {
    const validPayload: TailorAIResponse = {
      constraints: {
        grounding_mode: "strict_master_bank_only",
        allow_fabricated_entities: false,
        max_page_budget: 1,
        max_experience_items: 3,
        max_project_items: 3,
        max_bullets_per_item: 4,
      },
      selected_item_ids: {
        experience: [],
        projects: ["11111111-1111-4111-8111-111111111111"],
        education: ["33333333-3333-4333-8333-333333333333"],
        skills: ["22222222-2222-4222-8222-222222222222"],
        certifications: [],
        achievements: [],
      },
      recommended_spacing_mode: "standard",
      tailored_summary: {
        original_text: MOCK_PROFILE.summary ?? "",
        suggested_text:
          "CSE undergraduate focused on Kotlin, Jetpack Compose, and TypeScript web systems.",
        matched_keywords: ["Kotlin", "Jetpack Compose", "TypeScript"],
        rationale: "Highlights mobile and TypeScript stack requested by the role.",
      },
      bullet_diffs: [
        {
          diff_id: "diff-1",
          section: "project",
          source_item_id: "11111111-1111-4111-8111-111111111111",
          bullet_index: 0,
          original_text: "AI paraphrased text that should be overwritten",
          suggested_text:
            "Engineered an offline-first Android media app using Kotlin and Jetpack Compose.",
          matched_keywords: ["Kotlin", "Jetpack Compose"],
          rationale: "Stronger engineering verb matching mobile role.",
        },
      ],
      skill_order: [
        {
          source_item_id: "22222222-2222-4222-8222-222222222222",
          prioritized_tags: ["Kotlin", "HallucinatedRustSkill", "TypeScript"],
        },
      ],
      ats_score_before: 62,
      ats_score_after: 84,
      matched_keywords: ["Kotlin", "Jetpack Compose", "TypeScript"],
      missing_skills: [
        {
          skill: "GraphQL",
          importance: "preferred",
          context: "Mentioned under nice-to-have API skills.",
        },
      ],
    };

    const fenced = `\`\`\`json\n${JSON.stringify(validPayload)}\n\`\`\``;
    const parsed = parseJsonWithZod(fenced, TailorAIResponseSchema);
    expect(parsed.ats_score_after).toBe(84);

    // Reject fabricated entity flag if model tries to flip it
    expect(() =>
      TailorAIResponseSchema.parse({
        ...validPayload,
        constraints: {
          ...validPayload.constraints,
          allow_fabricated_entities: true,
        },
      })
    ).toThrow();
  });

  it("drops hallucinated IDs, blocks unverified skills, and applies diff decisions", () => {
    const safeBullet = MOCK_ITEMS[0].bullets[0].replace(/\.$/, "");
    const safeEdit = safeBullet === MOCK_ITEMS[0].bullets[0] ? `${safeBullet}.` : safeBullet;
    const aiOutput: TailorAIResponse = {
      constraints: {
        grounding_mode: "strict_master_bank_only",
        allow_fabricated_entities: false,
        max_page_budget: 1,
        max_experience_items: 3,
        max_project_items: 3,
        max_bullets_per_item: 4,
      },
      selected_item_ids: {
        experience: ["99999999-9999-4999-8999-999999999999"], // non-existent!
        projects: ["11111111-1111-4111-8111-111111111111"],
        education: ["33333333-3333-4333-8333-333333333333"],
        skills: ["22222222-2222-4222-8222-222222222222"],
        certifications: [],
        achievements: [],
      },
      recommended_spacing_mode: "compact",
      tailored_summary: {
        original_text: "old",
        suggested_text: "Grounded tailored summary.",
        matched_keywords: ["Kotlin"],
        rationale: "Better keyword density.",
      },
      bullet_diffs: [
        {
          diff_id: "diff-valid",
          section: "project",
          source_item_id: "11111111-1111-4111-8111-111111111111",
          bullet_index: 0,
          original_text: "wrong paraphrase",
          suggested_text: safeEdit,
          matched_keywords: ["Kotlin"],
          rationale: "Matches JD.",
        },
        {
          diff_id: "diff-fake-item",
          section: "experience",
          source_item_id: "99999999-9999-4999-8999-999999999999",
          bullet_index: 0,
          original_text: "fake",
          suggested_text: "fake",
          matched_keywords: [],
          rationale: "fake",
        },
      ],
      skill_order: [
        {
          source_item_id: "22222222-2222-4222-8222-222222222222",
          prioritized_tags: ["TypeScript", "Kubernetes_Hallucinated", "Kotlin"],
        },
      ],
      ats_score_before: 55,
      ats_score_after: 80,
      matched_keywords: ["Kotlin", "TypeScript"],
      missing_skills: [],
    };

    const grounded = enforceGroundedTailoring(
      aiOutput,
      MOCK_PROFILE,
      MOCK_ITEMS
    );

    expect(grounded.tailored_content.experience).toHaveLength(0);
    expect(grounded.spacing_mode).toBe("auto");
    expect(grounded.tailored_content.projects).toHaveLength(1);
    expect(grounded.tailored_content.skills[0].tags).toEqual([
      "TypeScript",
      "Kotlin",
      "Java",
    ]);
    // Unsupported summary and nonexistent career references are rejected.
    expect(grounded.diff_items).toHaveLength(1);
    expect(grounded.diff_items[0].original_text).toBe(MOCK_ITEMS[0].bullets[0]);
    expect(grounded.diff_items[0].status).toBe("pending");

    // Accepting diff-valid updates tailored_content deterministically
    const acceptedDiffs = grounded.diff_items.map((d) =>
      d.id === "diff-valid" ? { ...d, status: "accepted" as const } : d
    );
    const updatedContent = applyDiffDecisionsToContent(
      grounded.tailored_content,
      acceptedDiffs
    );
    expect(updatedContent.projects[0].bullets[0]).toBe(
      safeEdit
    );
    expect(updatedContent.summary).toBe(MOCK_PROFILE.summary);

    // Custom social_links from Career Profile must survive AI tailoring parity with base-resume
    const profileWithLinks: Profile = {
      ...MOCK_PROFILE,
      social_links: [
        { id: "sl-1", label: "Dribbble", url: "https://dribbble.com/alex" },
      ],
    };
    const groundedWithLinks = enforceGroundedTailoring(
      aiOutput,
      profileWithLinks,
      MOCK_ITEMS
    );
    expect(groundedWithLinks.tailored_content.contact.social_links).toEqual(
      profileWithLinks.social_links
    );
  });

  it("validates single-box tailor request, onboarding schemas, and base resume helper", () => {
    expect(() =>
      TailorRequestSchema.parse({
        job_description: "Too short",
      })
    ).toThrow();

    // Single pasted JD without explicit company_name or role_title is valid
    const singleBoxRequest = TailorRequestSchema.parse({
      job_description:
        "We are hiring a Full-Stack Engineer at Acme Cloud to build Next.js, TypeScript, and PostgreSQL web applications.",
    });
    expect(singleBoxRequest.template_id).toBe("classic");
    expect(singleBoxRequest.spacing_mode).toBe("auto");
    expect(SpacingModeSchema.parse("auto")).toBe("auto");
    expect(singleBoxRequest.company_name).toBeUndefined();
    expect(singleBoxRequest.role_title).toBeUndefined();

    // Base resume & onboarding completion checks
    expect(hasCompletedOnboarding({ summary: null }, [])).toBe(false);
    expect(hasCompletedOnboarding({ summary: "   " }, [])).toBe(false);
    expect(hasCompletedOnboarding({ summary: "CSE student" }, [])).toBe(true);
    expect(hasCompletedOnboarding({ summary: null }, [MOCK_ITEMS[0]])).toBe(true);

    const baseContent = buildBaseResumeContent(MOCK_PROFILE, MOCK_ITEMS);
    expect(BASE_RESUME_TITLE).toBe("Main Resume (Base)");
    expect(baseContent.projects).toHaveLength(1);
    expect(baseContent.skills).toHaveLength(1);
    expect(baseContent.education).toHaveLength(1);

    const onboardingValid = OnboardingSubmitSchema.parse({
      profile: {
        full_name: "Alex Example",
        summary: "Full-stack & Android developer.",
      },
      items: [],
    });
    expect(onboardingValid.template_id).toBe("classic");

    const baseReq = BaseResumeCreateSchema.parse({});
    expect(baseReq.spacing_mode).toBe("auto");

    expect(
      formatProjectHeading("Offline Gallery", "Android Media Management App")
    ).toBe("Offline Gallery – Android Media Management App");
    expect(
      formatProjectHeading(
        "Offline Gallery – Android Media Management App",
        "android media management app"
      )
    ).toBe("Offline Gallery – Android Media Management App");
    expect(
      formatProjectHeading(
        "Offline Gallery (Offline Android App)",
        "Offline Android App"
      )
    ).toBe("Offline Gallery (Offline Android App)");
    expect(formatProjectHeading("Offline Gallery", null)).toBe("Offline Gallery");
  });
});

describe("Text-Only PDF Validation & Scanned Rejection", () => {
  it("rejects image uploads and non-PDF signatures", () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
    expect(() =>
      validatePdfUpload(
        { name: "resume.png", type: "image/png", size: pngBytes.length },
        pngBytes
      )
    ).toThrowError(PdfValidationError);

    try {
      validatePdfUpload(
        { name: "fake.pdf", type: "application/pdf", size: pngBytes.length },
        pngBytes
      );
      expect.unreachable("Expected magic byte check to throw");
    } catch (error) {
      expect(error).toBeInstanceOf(PdfValidationError);
      expect((error as PdfValidationError).status).toBe(400);
    }
  });

  it("rejects scanned/image-only PDFs with fewer than 80 selectable chars (422)", () => {
    expect(() => assertSufficientPdfText("   Alex \n 2026  ")).toThrowError(
      PdfValidationError
    );

    try {
      assertSufficientPdfText("   ");
      expect.unreachable("Expected 422 scanned PDF rejection");
    } catch (error) {
      expect(error).toBeInstanceOf(PdfValidationError);
      expect((error as PdfValidationError).status).toBe(422);
    }

    const validText =
      "Alex Example - Software Developer. Built Offline Gallery Android application with Kotlin, Jetpack Compose, Hilt, Room, and Next.js TypeScript web dashboard.";
    const checked = assertSufficientPdfText(validText);
    expect(checked.nonWhitespaceChars).toBeGreaterThanOrEqual(80);
  });
});

describe("Firebase Auth Guard & Protected Route 401 Responses", () => {
  it("extracts Bearer tokens and rejects missing/malformed headers with 401", async () => {
    expect(
      extractBearerToken(new Request("http://localhost/api/test"))
    ).toBeNull();
    expect(
      extractBearerToken(
        new Request("http://localhost/api/test", {
          headers: { authorization: "Basic abc123" },
        })
      )
    ).toBeNull();
    expect(
      extractBearerToken(
        new Request("http://localhost/api/test", {
          headers: { authorization: "Bearer valid.jwt.token" },
        })
      )
    ).toBe("valid.jwt.token");

    await expect(
      verifyAuthenticatedRequest(new Request("http://localhost/api/test"))
    ).rejects.toMatchObject({ name: "AuthError", status: 401 });

    await expect(
      verifyAuthenticatedRequest(
        new Request("http://localhost/api/test", {
          headers: { authorization: "Bearer bad-token" },
        }),
        {
          verifyToken: async () => {
            throw new Error("Token expired");
          },
        }
      )
    ).rejects.toMatchObject({ name: "AuthError", status: 401 });

    const errorRes = apiErrorResponse(new AuthError("Unauthorized", 401));
    expect(errorRes.status).toBe(401);
  });

  it("rejects anonymous tokens with 401 and syncs verified Google/Email profiles", async () => {
    await expect(
      verifyAuthenticatedRequest(
        new Request("http://localhost/api/test", {
          headers: { authorization: "Bearer anon-token" },
        }),
        {
          verifyToken: async () =>
            ({
              uid: "anon-uid-1",
              firebase: { sign_in_provider: "anonymous" },
            }) as unknown as DecodedIdToken,
          syncProfile: async () => MOCK_PROFILE,
        }
      )
    ).rejects.toMatchObject({ name: "AuthError", status: 401 });

    const authUser = await verifyAuthenticatedRequest(
      new Request("http://localhost/api/test", {
        headers: { authorization: "Bearer good-member-token" },
      }),
      {
        verifyToken: async () =>
          ({
            uid: "member-uid-1",
            email: "member@example.com",
            name: "Member User",
            firebase: { sign_in_provider: "google.com" },
          }) as unknown as DecodedIdToken,
        syncProfile: async (input) => ({
          ...MOCK_PROFILE,
          id: input.uid,
          email: input.email,
          full_name: input.fullName ?? "",
          is_guest: false,
        }),
      }
    );

    expect(authUser.uid).toBe("member-uid-1");
    expect(authUser.email).toBe("member@example.com");
  });

  it("returns 401 from all protected API route handlers when unauthenticated", async () => {
    const unauthGet = (url: string) => new Request(url, { method: "GET" });
    const unauthPost = (url: string) => new Request(url, { method: "POST" });

    const sampleId = "11111111-1111-4111-8111-111111111111";
    const responses = await Promise.all([
      getMasterBank(unauthGet("http://localhost/api/master-bank")),
      getResumes(unauthGet("http://localhost/api/resumes")),
      postResumes(unauthPost("http://localhost/api/resumes")),
      getResumeById(unauthGet(`http://localhost/api/resumes/${sampleId}`), {
        params: Promise.resolve({ id: sampleId }),
      }),
      postTailor(unauthPost("http://localhost/api/tailor")),
      parsePdf(unauthPost("http://localhost/api/parse-pdf")),
      ingestResumeRoute(unauthPost("http://localhost/api/ingest-resume")),
      postOnboarding(unauthPost("http://localhost/api/onboarding")),
    ]);

    for (const res of responses) {
      expect(res.status).toBe(401);
    }
  });

  it("GET /api/health degrades gracefully when Supabase env vars are absent", async () => {
    const res = await getHealth(new Request("http://localhost/api/health"));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; timestamp: string };
    expect(body.status).toBe("ok");
    expect(typeof body.timestamp).toBe("string");
  });

  it("Smart Auto Fit expands moderately short resumes within 10-12pt typography and 12-20mm margins", () => {
    const vars = new Map<string, string>();
    const mockEl = {
      clientWidth: 794,
      scrollWidth: 794,
      style: {
        minHeight: "1123px",
        setProperty: (k: string, v: string) => vars.set(k, v),
        removeProperty: (k: string) => vars.delete(k),
      },
      get scrollHeight() {
        const bodyPt = Number.parseFloat(vars.get("--rb-body-size") ?? "10.5");
        const marginMm = Number.parseFloat(vars.get("--rb-pad-top") ?? "14");
        const sectionGap = Number.parseFloat(vars.get("--rb-section-gap") ?? "15");
        const entryGap = Number.parseFloat(vars.get("--rb-item-gap") ?? "10");
        const bulletGap = Number.parseFloat(vars.get("--rb-bullet-gap") ?? "4");
        const lineHeight = Number.parseFloat(vars.get("--rb-line-height") ?? "1.42");
        // Model a ~760px resume expanding cleanly via readable font, margins, and rhythm
        return Math.round(
          760 +
            (bodyPt - 10.5) * 110 +
            (marginMm - 14) * 18 +
            (sectionGap - 15) * 5.5 +
            (entryGap - 10) * 4 +
            (bulletGap - 4) * 5 +
            (lineHeight - 1.42) * 320
        );
      },
    } as unknown as HTMLElement;

    const finalHeight = solveAndApplyAutoFit(mockEl);
    const bodyPt = Number.parseFloat(vars.get("--rb-body-size") ?? "10.5");
    const fontScale = Number.parseFloat(vars.get("--rb-font-scale") ?? "1");
    const pagePadY = Number.parseFloat(vars.get("--rb-page-pad-y") ?? "32");
    const sectionGap = Number.parseFloat(vars.get("--rb-section-gap") ?? "16");
    const lineHeight = Number.parseFloat(vars.get("--rb-line-height") ?? "1.42");

    expect(bodyPt).toBeGreaterThanOrEqual(10);
    expect(bodyPt).toBeLessThanOrEqual(12);
    expect(fontScale).toBeGreaterThanOrEqual(1);
    expect(fontScale).toBeLessThanOrEqual(1.12);
    expect(pagePadY).toBeGreaterThanOrEqual(22);
    expect(pagePadY).toBeLessThanOrEqual(52);
    expect(sectionGap).toBeLessThanOrEqual(54);
    expect(lineHeight).toBeLessThanOrEqual(1.64);
    expect(finalHeight).toBeGreaterThanOrEqual(1040);
    expect(finalHeight).toBeLessThanOrEqual(1118);
  });

  it("resolveEffectiveSpacing applies Auto Fit on pre-migration standard rows unless manually overridden", () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
    };

    try {
      const baseResume: TailoredResume = {
        id: "res-spacing-1",
        user_id: MOCK_PROFILE.id,
        title: "Product Management Associate",
        template_id: "classic",
        spacing_mode: "standard",
        tailored_content: buildBaseResumeContent(MOCK_PROFILE, MOCK_ITEMS),
        diff_items: [],
        ats_score_before: 65,
        ats_score_after: 82,
        missing_skills: [],
        created_at: "2026-12-02T00:00:00.000Z",
        updated_at: "2026-12-02T00:00:00.000Z",
      };

      expect(resolveEffectiveSpacing(baseResume).spacing_mode).toBe("auto");

      recordManualSpacingPreference(baseResume.id, "standard");
      expect(resolveEffectiveSpacing(baseResume).spacing_mode).toBe("standard");

      recordAutoSpacingPreference(baseResume.id);
      expect(resolveEffectiveSpacing(baseResume).spacing_mode).toBe("auto");

      const compactResume: TailoredResume = {
        ...baseResume,
        id: "res-spacing-2",
        spacing_mode: "compact",
      };
      expect(resolveEffectiveSpacing(compactResume).spacing_mode).toBe("compact");
    } finally {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });

  it("supports volunteer and publication diffs in DiffSectionSchema and applyDiffDecisionsToContent", () => {
    expect(DiffSectionSchema.parse("volunteer")).toBe("volunteer");
    expect(DiffSectionSchema.parse("publication")).toBe("publication");

    const base = buildBaseResumeContent(MOCK_PROFILE, [
      ...MOCK_ITEMS,
      {
        ...MOCK_ITEMS[0],
        id: "44444444-4444-4444-8444-444444444444",
        item_type: "volunteer",
        title: "Code Mentor",
        bullets: ["Helped students debug JavaScript exercises."],
      },
    ]);
    const updated = applyDiffDecisionsToContent(base, [
      {
        id: "d-vol-1",
        section: "volunteer",
        source_item_id: "44444444-4444-4444-8444-444444444444",
        bullet_index: 0,
        original_text: "Helped students debug JavaScript exercises.",
        suggested_text: "Mentored students in debugging JavaScript exercises.",
        matched_keywords: [],
        rationale: "Active phrasing",
        status: "accepted",
      },
    ]);
    expect(updated.volunteer?.[0]?.bullets[0]).toBe(
      "Mentored students in debugging JavaScript exercises."
    );
  });
});
