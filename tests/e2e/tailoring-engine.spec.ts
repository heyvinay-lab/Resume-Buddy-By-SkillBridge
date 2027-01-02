import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import type { TailoringResponseBundle } from "../../src/features/tailoring/schemas";
import { buildCareerEvidencePool } from "../../src/features/tailoring/services/evidenceBuilder";
import {
  buildEligibilityAnalysis,
  classifyTailoringStrategy,
  matchRequirementsToEvidence,
} from "../../src/features/tailoring/services/evidenceMatcher";
import { calculateExperienceMetrics } from "../../src/features/tailoring/services/experienceEngine";
import { analyzeJobDescriptionDeterministic } from "../../src/features/tailoring/services/jobIntelligence";
import { generateFollowUpQuestions } from "../../src/features/tailoring/services/questionEngine";
import { optimizeSkillsAndEntryOrdering } from "../../src/features/tailoring/services/skillAndBudgetOptimizer";
import { inspectPdfBuffer } from "../../src/lib/pdf/inspect-pdf";
import { analyzeResume } from "../../src/lib/resume/analysis";
import { buildBaseResumeContent } from "../../src/lib/resume/base-resume";
import type {
  MasterBankItem,
  Profile,
  TailoredResume,
  TailoredResumeContent,
} from "../../src/types/resume";

const ARTIFACT_DIR =
  "C:/Users/vinay/.gemini/antigravity/brain/0723d7f8-49f4-40d5-8a98-7983b3a41668/tailoring-audit";
fs.mkdirSync(ARTIFACT_DIR, { recursive: true });

const UID = "tailor-e2e-user-1";
const EMAIL = "rohan.verma@example.test";
const DISPLAY_NAME = "Rohan Verma";

function makeFakeJwt(uid: string, email: string, displayName: string) {
  const b64 = (obj: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(obj))
      .toString("base64")
      .replace(/=/g, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");
  const now = Math.floor(Date.now() / 1000);
  const header = b64({ alg: "RS256", kid: "test-key", typ: "JWT" });
  const payload = b64({
    iss: "https://securetoken.google.com/demo-resume-buddy",
    aud: "demo-resume-buddy",
    auth_time: now,
    user_id: uid,
    sub: uid,
    iat: now,
    exp: now + 3600,
    email,
    email_verified: true,
    name: displayName,
    firebase: { identities: { email: [email] }, sign_in_provider: "password" },
  });
  return `${header}.${payload}.test-signature`;
}

const SYNTHETIC_PROFILE: Profile = {
  id: UID,
  email: EMAIL,
  full_name: DISPLAY_NAME,
  phone: "+91 90000 11111",
  location: "Bengaluru, India",
  linkedin_url: "https://linkedin.com/in/rohan-verma-demo",
  github_url: "https://github.com/rohan-verma-demo",
  portfolio_url: "https://rohan-demo.example.test",
  social_links: [],
  summary:
    "Final-year AI/ML & Computer Science undergraduate building LLM evaluation systems, PyTorch models, and Next.js web tools.",
  languages: [
    { name: "English", proficiency: "Fluent" },
    { name: "Hindi", proficiency: "Native" },
  ],
  is_guest: false,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

function item(
  id: string,
  item_type: MasterBankItem["item_type"],
  title: string,
  opts: Partial<MasterBankItem> = {}
): MasterBankItem {
  return {
    id,
    user_id: UID,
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

const BANK_ITEMS: MasterBankItem[] = [
  item("10000000-0000-4000-8000-000000000001", "experience", "AI/ML Engineering Intern", {
    subtitle: "PulseFlow AI (San Francisco, US Remote)",
    start_date: "May 2025",
    end_date: "Aug 2025",
    bullets: [
      "Built LLM prompt evaluation pipelines in Python and FastAPI for US engineering teams.",
      "Documented troubleshooting steps and issue resolutions in internal SOP runbooks.",
    ],
    tags: ["Python", "FastAPI", "LLM"],
    sort_order: 0,
  }),
  item("10000000-0000-4000-8000-000000000002", "experience", "Freelance Automation Consultant", {
    subtitle: "US SMB Clients",
    start_date: "Jun 2025",
    end_date: "Oct 2025",
    bullets: [
      "Resolved client workflow issues over video and written support updates with US clients.",
      "Maintained structured client records and weekly status documentation across 4 accounts.",
    ],
    tags: ["Automation", "SQL", "Python"],
    sort_order: 1,
  }),
  item("10000000-0000-4000-8000-000000000003", "project", "VisionDefect Transformer", {
    subtitle: "PyTorch & CUDA Defect Classifier",
    start_date: "2024",
    end_date: "2025",
    bullets: [
      "Trained vision transformer model achieving 94% precision on validation dataset.",
    ],
    tags: ["PyTorch", "CUDA", "Transformers"],
    sort_order: 2,
  }),
  item("10000000-0000-4000-8000-000000000004", "skill", "Programming Languages", {
    tags: ["Python", "JavaScript", "TypeScript", "SQL", "Agile Methodologies"],
    sort_order: 3,
  }),
  item("10000000-0000-4000-8000-000000000005", "skill", "ML Frameworks", {
    tags: ["PyTorch", "Transformers", "LangChain"],
    sort_order: 4,
  }),
  item("10000000-0000-4000-8000-000000000006", "education", "B.Tech in Artificial Intelligence & ML", {
    subtitle: "Engineering Institute",
    start_date: "2023",
    end_date: "2027",
    is_current: true,
    metadata: { gpa_or_score: "8.4/10", year_label: "2027" },
    sort_order: 5,
  }),
];

const BPO_JD = `US Inbound Voice BPO Executive
- No freshers
- No career gaps
- 2-4 years of US Voice BPO experience
- 3+ years of US inbound voice process experience
- Handle inbound calls from US clients, provide accurate resolutions, maintain call quality and customer satisfaction scores
- Update records and follow standard operating procedures
- Excellent spoken English
- Personal laptop and Wi-Fi
- Six working days, rotational weekly off, permanent work from home, work from anywhere in India`;

async function assertNoHorizontalOverflow(page: Page, label: string) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    overflow.scrollWidth,
    `${label}: horizontal overflow ${overflow.scrollWidth} > ${overflow.clientWidth}`
  ).toBeLessThanOrEqual(overflow.clientWidth + 1);
}

function runPureAnalysis(
  jobDescription: string,
  followUpAnswers: Array<{
    questionId: string;
    requirementId: string;
    status: "answered" | "skipped" | "not_applicable";
    yesNo?: boolean;
  }> = []
) {
  const baseContent = buildBaseResumeContent(SYNTHETIC_PROFILE, BANK_ITEMS);
  const jobAnalysis = analyzeJobDescriptionDeterministic(jobDescription);
  const { evidence } = buildCareerEvidencePool({
    profile: SYNTHETIC_PROFILE,
    careerProfileItems: BANK_ITEMS,
    baseContent,
  });
  const experienceReport = calculateExperienceMetrics(evidence, {
    targetDomain: jobAnalysis.department ?? jobAnalysis.industry ?? undefined,
    summary: baseContent.summary,
  });
  const evidenceMatches = matchRequirementsToEvidence({
    jobAnalysis,
    evidencePool: evidence,
    experienceReport,
    followUpAnswers,
  });
  const { strategy, compatibilityWarning } = classifyTailoringStrategy({
    jobAnalysis,
    matches: evidenceMatches,
    experienceReport,
    evidencePool: evidence,
  });
  const eligibility = buildEligibilityAnalysis({
    content: baseContent,
    templateId: "classic",
    jobAnalysis,
    matches: evidenceMatches,
    experienceReport,
    evidencePool: evidence,
    strategy,
  });
  const followUpQuestions = generateFollowUpQuestions({
    jobAnalysis,
    matches: evidenceMatches,
  });
  return {
    jobAnalysis,
    evidenceMatches,
    experienceReport,
    eligibility,
    strategy,
    compatibilityWarning,
    followUpQuestions,
    evidencePool: evidence,
    mergedSourceContent: baseContent,
    diagnostics: {
      correlationId: "e2e-diag-1",
      selectedResumeId: null,
      baseResumeVersion: null,
      jobDescriptionLength: jobDescription.length,
      inputSectionCount: evidence.length,
      selectedEvidenceCount: evidence.length,
      aiProviderStatus: "deterministic_fallback" as const,
      modelIdentifier: null,
      responseDurationMs: 12,
      structuredValidationStatus: "skipped" as const,
      changedSectionCount: 0,
      addedBulletCount: 0,
      removedBulletCount: 0,
      reorderedItemCount: 0,
      rejectedClaimCount: 0,
      fallbackReason: null,
      databasePersistenceStatus: "not_persisted" as const,
      renderedDocumentVersion: null,
      finalPageCount: null,
      tokenUsage: { aiRequestCount: 0 },
    },
  };
}

test.describe("Intelligent Resume Tailoring E2E — Step 1..5, Light/Dark, Responsive & Vector PDF", () => {
  test("verifies full US Voice BPO tailoring flow, mismatch warnings, conditional Qs, side-by-side & mobile compare, undo/edit, independent save, and A4 PDF", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("response", (res) => {
      if (res.status() >= 400) {
        consoleErrors.push(`HTTP ${res.status()} ${res.url()}`);
      }
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const fakeJwt = makeFakeJwt(UID, EMAIL, DISPLAY_NAME);
    const savedResumes = new Map<string, TailoredResume>();
    const baseResumeId = "base-resume-e2e-1";
    const initialBaseAnalysis = runPureAnalysis(BPO_JD);

    const baseContent = structuredClone(initialBaseAnalysis.mergedSourceContent);
    const baseResumeRow: TailoredResume = {
      id: baseResumeId,
      user_id: UID,
      title: "Rohan Verma — Base Resume",
      kind: "base",
      template_id: "classic",
      spacing_mode: "auto",
      tailored_content: baseContent,
      diff_items: [],
      missing_skills: [],
      ats_score_before: null,
      ats_score_after: null,
      revision: 1,
      published: false,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    };
    savedResumes.set(baseResumeId, baseResumeRow);

    await page.route("https://identitytoolkit.googleapis.com/**", async (route) => {
      const url = route.request().url();
      if (url.includes("accounts:signInWithPassword")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            kind: "identitytoolkit#VerifyPasswordResponse",
            localId: UID,
            email: EMAIL,
            displayName: DISPLAY_NAME,
            idToken: fakeJwt,
            registered: true,
            refreshToken: "fake-refresh",
            expiresIn: "3600",
          }),
        });
      }
      if (url.includes("accounts:lookup")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            kind: "identitytoolkit#GetAccountInfoResponse",
            users: [
              {
                localId: UID,
                email: EMAIL,
                displayName: DISPLAY_NAME,
                emailVerified: true,
                providerUserInfo: [{ providerId: "password", email: EMAIL, displayName: DISPLAY_NAME }],
              },
            ],
          }),
        });
      }
      return route.continue();
    });

    await page.route("https://securetoken.googleapis.com/**", async (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          access_token: fakeJwt,
          expires_in: "3600",
          token_type: "Bearer",
          refresh_token: "fake-refresh",
          id_token: fakeJwt,
          user_id: UID,
          project_id: "demo-resume-buddy",
        }),
      })
    );

    await page.route("**/api/account", async (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          isAnonymous: false,
          emailVerified: true,
          providers: ["password"],
          hasPassword: true,
          publishedLinksCount: 0,
        }),
      })
    );

    await page.route("**/api/master-bank**", async (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          profile: SYNTHETIC_PROFILE,
          items: BANK_ITEMS,
        }),
      })
    );

    await page.route("**/api/onboarding**", async (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          profile: SYNTHETIC_PROFILE,
          items: BANK_ITEMS,
        }),
      })
    );

    await page.route("**/api/resumes**", async (route) => {
      const reqUrl = new URL(route.request().url());
      const pathname = reqUrl.pathname;
      if (pathname === "/api/resumes") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            status: "ok",
            resumes: Array.from(savedResumes.values()).map((r) => ({
              id: r.id,
              title: r.title,
              kind: r.kind,
              template_id: r.template_id,
              spacing_mode: r.spacing_mode,
              job_title: r.job_title ?? null,
              ats_score_before: r.ats_score_before ?? null,
              ats_score_after: r.ats_score_after ?? null,
              revision: r.revision,
              is_published: Boolean(r.published),
              created_at: r.created_at,
              updated_at: r.updated_at,
            })),
          }),
        });
      }
      if (pathname.endsWith("/publication")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ status: "ok", publication: null }),
        });
      }
      const id = pathname.split("/").pop() ?? "";
      const row = savedResumes.get(id);
      if (!row) {
        return route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
      }
      if (route.request().method() === "PATCH") {
        const patch = JSON.parse(route.request().postData() ?? "{}") as Partial<TailoredResume>;
        const updated = { ...row, ...patch };
        savedResumes.set(id, updated);
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ status: "ok", resume: updated }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", resume: row }),
      });
    });

    await page.route("**/api/tailor/analyze", async (route) => {
      const reqBody = JSON.parse(route.request().postData() ?? "{}") as {
        job_description: string;
        follow_up_answers?: Array<{
          questionId: string;
          requirementId: string;
          status: "answered" | "skipped" | "not_applicable";
          yesNo?: boolean;
        }>;
      };
      const result = runPureAnalysis(
        reqBody.job_description,
        reqBody.follow_up_answers ?? []
      );
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", ...result }),
      });
    });

    const newTailoredId = "tailored-resume-e2e-2";
    await page.route("**/api/tailor", async (route) => {
      const reqBody = JSON.parse(route.request().postData() ?? "{}") as {
        job_description: string;
        persist?: boolean;
        approved_content?: TailoredResumeContent;
      };

      if (reqBody.persist && reqBody.approved_content) {
        const before = analyzeResume(baseContent, "classic", reqBody.job_description);
        const after = analyzeResume(reqBody.approved_content, "classic", reqBody.job_description);
        const saved: TailoredResume = {
          id: newTailoredId,
          user_id: UID,
          title: "US Inbound Voice BPO Executive",
          kind: "tailored",
          template_id: "classic",
          spacing_mode: "auto",
          tailored_content: reqBody.approved_content,
          analysis_source: baseContent,
          job_title: "US Inbound Voice BPO Executive",
          job_description: reqBody.job_description,
          ats_score_before: before.score,
          ats_score_after: after.score,
          diff_items: [],
          missing_skills: [],
          revision: 1,
          published: false,
          created_at: "2026-12-22T08:50:00.000Z",
          updated_at: "2026-12-22T08:50:00.000Z",
        };
        savedResumes.set(newTailoredId, saved);
        return route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({ status: "ok", persisted: true, resume: saved }),
        });
      }

      const analysis = runPureAnalysis(reqBody.job_description);

      const opt = optimizeSkillsAndEntryOrdering({
        sourceContent: baseContent,
        selectedBySection: {
          experience: [BANK_ITEMS[1], BANK_ITEMS[0]],
          projects: [],
          skills: [BANK_ITEMS[3], BANK_ITEMS[4]],
        },
        aiSkillOrders: [],
        jobAnalysis: analysis.jobAnalysis,
        strategy: analysis.strategy,
        userId: UID,
      });

      const rewrittenSummary =
        "Computer Science undergraduate with remote US SMB client support, structured SOP runbook documentation, and written/video issue resolution experience.";
      const proposedContent: TailoredResumeContent = {
        ...opt.content,
        summary: rewrittenSummary,
      };

      const summaryChange = {
        id: "rewrite-summary",
        section: "summary",
        entryId: null,
        bulletIndex: null,
        action: "rewrite" as const,
        originalText: baseContent.summary,
        proposedText: rewrittenSummary,
        editedText: null,
        matchedKeywords: ["US", "documentation", "resolution"],
        evidenceIds: ["ev-summary"],
        requirementIds: [],
        reason:
          "Highlights genuine US SMB client collaboration and SOP documentation without fabricating inbound call-center experience.",
        status: "accepted" as const,
      };

      const before = analyzeResume(baseContent, "classic", analysis.jobAnalysis.normalizedText);
      const after = analyzeResume(proposedContent, "classic", analysis.jobAnalysis.normalizedText);
      const bundle: TailoringResponseBundle = {
        strategy: analysis.strategy,
        generationStatus: "partial",
        statusMessage:
          "Tailored using your verified transferable strengths, while preserving mandatory compatibility warnings.",
        jobAnalysis: analysis.jobAnalysis,
        evidenceMatches: analysis.evidenceMatches,
        experienceReport: analysis.experienceReport,
        eligibility: analysis.eligibility,
        compatibilityWarning: analysis.compatibilityWarning,
        followUpQuestions: analysis.followUpQuestions,
        originalContent: baseContent,
        proposedContent,
        changes: [summaryChange, ...opt.changes],
        unmatchedRequirements: analysis.evidenceMatches
          .filter((m) => m.status === "UNVERIFIED")
          .map((m) => m.requirement),
        unresolvedQuestions: analysis.followUpQuestions.map((q) => q.prompt),
        rejectedClaims: [],
        warnings: [analysis.compatibilityWarning.message],
        meaningfulChangeSummary: {
          hasMeaningfulChange: true,
          score: 7,
          summaryChanged: true,
          bulletRewriteCount: 0,
          skillReorderedCount: 1,
          skillReclassifiedCount: 1,
          sectionReorderedCount: 1,
          excludedItemCount: 2,
          includedItemCount: 0,
          noOpReasons: [],
        },
        diagnostics: analysis.diagnostics,
      };

      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          persisted: false,
          provider_used: "gemini",
          model_used: "gemini-3.5-flash-lite",
          recommended_spacing_mode: "auto",
          ats_score_before: before.score,
          ats_score_after: after.score,
          matched_keywords: after.matched,
          missing_skills: [],
          tailoring: bundle,
          resume: {
            id: "preview-draft",
            title: "Preview",
            kind: "tailored",
            template_id: "classic",
            spacing_mode: "auto",
            tailored_content: proposedContent,
            diff_items: [],
            missing_skills: [],
            ats_score_before: before.score,
            ats_score_after: after.score,
          },
        }),
      });
    });

    // Sign in cleanly via existing Login UI -> /tailor
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/sign-in?next=%2Ftailor", { waitUntil: "load" });
    await page.getByLabel("Password", { exact: true }).fill("TestPassword123!");
    await expect(async () => {
      await page.getByRole("button", { name: "Show password" }).click({ timeout: 1000 });
      await expect(page.getByRole("button", { name: "Hide password" })).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await page.getByLabel("Email address").fill(EMAIL);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/tailor/, { timeout: 25_000 });
    await expect(page.getByRole("heading", { name: /Tailor for a job/i })).toBeVisible({
      timeout: 15_000,
    });

    // Step 1 Input
    await assertNoHorizontalOverflow(page, "Step 1 Desktop 1440");
    await page.getByLabel(/Job description/i).fill(BPO_JD);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "step1-input-1440-light.png") });

    await page.getByRole("button", { name: /Analyze job fit/i }).click();

    // Step 2: Critical Compatibility Warning + Contradictions + Experience Reality Check
    await expect(
      page.getByText(/Your profile does not currently demonstrate the required US inbound voice experience/i)
    ).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/6 mo \(non-overlapping\)/i)).toBeVisible();
    await expect(page.getByText(/1 \(non-employment\)/i)).toBeVisible();
    await expect(page.getByText(/Conflicting experience thresholds/i)).toBeVisible();
    await assertNoHorizontalOverflow(page, "Step 2 Desktop 1440");
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "step2-mismatch-1440-light.png") });

    // Verify Dark Mode on Step 2 via AccountMenu Appearance selector (floating pill is hidden on signed-in workspace pages)
    await page.getByRole("button", { name: /Account menu/i }).click();
    await page.getByRole("group", { name: "Account appearance preference" }).getByRole("button", { name: "Dark" }).click();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "step2-mismatch-1440-dark.png") });
    await page.getByRole("button", { name: /Account menu/i }).click();
    await page.getByRole("group", { name: "Account appearance preference" }).getByRole("button", { name: "Light" }).click();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(350);

    // Step 3: Conditional Follow-up Question (Mobile 390x844 check too!)
    await page.getByRole("button", { name: /Answer clarifying questions/i }).click();
    await expect(
      page.getByText(/Have you handled inbound calls from US customers/i)
    ).toBeVisible();

    // Consent checkbox MUST be unchecked by default
    const consentCheckbox = page.getByRole("checkbox", {
      name: /Save confirmed information to my Career Profile/i,
    });
    await expect(consentCheckbox).not.toBeChecked();

    // Clicking Yes on the inbound voice question reveals conditional sub-questions; clicking No hides them cleanly
    const inboundCard = page
      .locator(".rounded-2xl")
      .filter({ hasText: /Have you handled inbound calls from US customers/i })
      .first();
    await inboundCard.getByRole("button", { name: "Yes", exact: true }).click();
    await expect(page.getByText(/Which organization or client did you support/i)).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await assertNoHorizontalOverflow(page, "Step 3 Mobile 390");
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "step3-questions-390-light.png") });

    await inboundCard.getByRole("button", { name: "No", exact: true }).click();
    await expect(page.getByText(/Which organization or client did you support/i)).toHaveCount(0);

    // Step 4 & 5: Generate Tailored Preview
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("button", { name: /Generate tailored resume/i }).click();
    await expect(page.getByText(/Original Base Snapshot/i)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/Tailored Resume \(Live\)/i)).toBeVisible();
    await expect(page.getByRole("button", { name: "experience", exact: true }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "experienc", exact: true })).toHaveCount(0);
    await assertNoHorizontalOverflow(page, "Step 5 Desktop 1440");
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "step5-compare-1440-light.png") });

    // Verify Dark Mode on Step 5 via AccountMenu Appearance selector
    await page.getByRole("button", { name: /Account menu/i }).click();
    await page.getByRole("group", { name: "Account appearance preference" }).getByRole("button", { name: "Dark" }).click();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "step5-compare-1440-dark.png") });
    await page.getByRole("button", { name: /Account menu/i }).click();
    await page.getByRole("group", { name: "Account appearance preference" }).getByRole("button", { name: "Light" }).click();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(350);

    // Interactive Edit -> Undo -> Reject -> Accept flow in Desktop Change Rail
    await page.getByRole("button", { name: "Edit", exact: true }).first().click();
    const editBox = page.locator("article textarea").first();
    await editBox.fill(
      "CS undergraduate with direct US client collaboration and SOP runbook documentation experience."
    );
    await page.getByRole("button", { name: /Save edit/i }).click();
    await expect(
      page.getByText(/direct US client collaboration and SOP runbook documentation/i)
    ).toBeVisible();

    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect(page.getByRole("button", { name: "Undo", exact: true })).toHaveCount(0);

    // Responsive check across all key widths (2560, 768, 390, 320)
    await page.setViewportSize({ width: 2560, height: 1440 });
    await assertNoHorizontalOverflow(page, "Step 5 Desktop 2560");

    await page.setViewportSize({ width: 768, height: 1024 });
    await assertNoHorizontalOverflow(page, "Step 5 Tablet 768");

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("tab", { name: "tailored", exact: true }).click();
    await expect(page.getByText(/Tailored Resume \(Live\)/i)).toBeVisible();
    await assertNoHorizontalOverflow(page, "Step 5 Mobile 390");
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "step5-compare-mobile-390-light.png") });

    await page.setViewportSize({ width: 320, height: 568 });
    await assertNoHorizontalOverflow(page, "Step 5 Mobile 320");
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "step5-compare-320-light.png") });

    // Save as New Independent Tailored Resume & Inspect Exported A4 Vector PDF
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("button", { name: /Save tailored resume/i }).click();
    await expect(page).toHaveURL(new RegExp(`/resumes/${newTailoredId}`), {
      timeout: 15_000,
    });
    await expect(page.locator(".resume-page-sheet").first()).toBeVisible({ timeout: 15_000 });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "tailored-resume-editor-preview.png") });

    // Assert base resume remained completely untouched
    expect(savedResumes.get(baseResumeId)?.tailored_content.summary).toBe(SYNTHETIC_PROFILE.summary);
    expect(savedResumes.get(newTailoredId)?.kind).toBe("tailored");

    // Generate genuine vector A4 print PDF and verify selectable text with pdfjs-dist / inspectPdfBuffer
    await page.emulateMedia({ media: "print" });
    const pdfBuf = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
    });
    fs.writeFileSync(path.join(ARTIFACT_DIR, "tailored-resume-output.pdf"), pdfBuf);
    const pdfInspection = await inspectPdfBuffer(new Uint8Array(pdfBuf));
    expect(pdfInspection.totalPages).toBeGreaterThanOrEqual(1);
    expect(pdfInspection.totalVisibleChars).toBeGreaterThan(200);
    expect(pdfInspection.maxImageCoverage).toBeLessThan(0.25);
    expect(pdfInspection.replacementCharCount).toBe(0);
    expect(pdfInspection.streamText).toMatch(/Rohan\s+Verma/i);
    expect(pdfInspection.streamText).toMatch(/Methodologies/i);
    // Ensure internal tailoring metadata / compatibility warnings never leak into PDF document
    expect(pdfInspection.streamText).not.toContain("Domain & Qualification Mismatch");
    expect(pdfInspection.streamText).not.toContain("TailorDiag");

    expect(pageErrors, `Uncaught page errors: ${pageErrors.join("; ")}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join("; ")}`).toEqual([]);
  });
});
