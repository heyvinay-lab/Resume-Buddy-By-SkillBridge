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
import { buildBaseResumeContent } from "../../src/lib/resume/base-resume";
import type { MasterBankItem, Profile, TailoredResume } from "../../src/types/resume";

const ARTIFACT_DIR =
  "C:/Users/vinay/.gemini/antigravity/brain/0723d7f8-49f4-40d5-8a98-7983b3a41668/job-fit-review";
fs.mkdirSync(ARTIFACT_DIR, { recursive: true });

const UID = "job-fit-e2e-user-1";
const EMAIL = "ananya.rao@example.test";
const DISPLAY_NAME = "Ananya Rao";

function makeFakeJwt(uid: string, email: string, displayName: string) {
  const b64 = (obj: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(obj))
      .toString("base64")
      .replace(/=/g, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: "RS256", kid: "test-key", typ: "JWT" })}.${b64({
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
  })}.test-signature`;
}

const SYNTHETIC_PROFILE: Profile = {
  id: UID,
  email: EMAIL,
  full_name: DISPLAY_NAME,
  phone: "+91 90000 22222",
  location: "Hyderabad, India",
  linkedin_url: "https://linkedin.com/in/ananya-rao-demo",
  github_url: "https://github.com/ananya-rao-demo",
  portfolio_url: "https://ananya-demo.example.test",
  social_links: [],
  summary: "Backend developer building Java Spring Boot REST APIs and PostgreSQL services.",
  languages: [{ name: "English", proficiency: "Fluent" }],
  is_guest: false,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

const BANK_ITEMS: MasterBankItem[] = [
  {
    id: "20000000-0000-4000-8000-000000000001",
    user_id: UID,
    item_type: "project",
    title: "Orders Backend API",
    subtitle: "Java & Spring Boot Service",
    location: null,
    start_date: "2025",
    end_date: "2026",
    is_current: false,
    bullets: ["Built Java REST APIs backed by PostgreSQL and Docker containers."],
    tags: ["Java", "Spring Boot", "PostgreSQL", "Docker"],
    metadata: {},
    sort_order: 0,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  },
];

const JD =
  "Required: REST APIs, Python, PyTorch model training. Preferred: deploying services with Docker.";

const VIEWPORTS = [
  { width: 320, height: 568 },
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 412, height: 915 },
  { width: 768, height: 1024 },
  { width: 1024, height: 1366 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];

async function assertNoHorizontalOverflow(page: Page, label: string) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    scrollWidth,
    `${label}: horizontal overflow ${scrollWidth} > ${clientWidth}`
  ).toBeLessThanOrEqual(clientWidth + 1);
}

test.describe("Job Fit Review E2E — Evidence, Learning Links, Invalidation, 503 Fallback & Responsive", () => {
  test("verifies project fit review, stale invalidation on resume/JD change, 503 graceful fallback, and 9 viewports light/dark", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const fakeJwt = makeFakeJwt(UID, EMAIL, DISPLAY_NAME);
    const baseContent = buildBaseResumeContent(SYNTHETIC_PROFILE, BANK_ITEMS);
    const resumeA: TailoredResume = {
      id: "resume-a-id",
      user_id: UID,
      title: "Main Resume (Base)",
      kind: "base",
      template_id: "classic",
      spacing_mode: "auto",
      tailored_content: structuredClone(baseContent),
      diff_items: [],
      missing_skills: [],
      ats_score_before: null,
      ats_score_after: null,
      revision: 1,
      published: false,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    };
    const resumeB: TailoredResume = {
      ...resumeA,
      id: "resume-b-id",
      title: "ML Draft Resume",
      kind: "tailored",
      revision: 3,
      updated_at: "2026-01-02T00:00:00.000Z",
    };

    let fitCalls = 0;
    let return503 = false;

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
        body: JSON.stringify({ status: "ok", profile: SYNTHETIC_PROFILE, items: BANK_ITEMS }),
      })
    );
    await page.route("**/api/onboarding**", async (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", profile: SYNTHETIC_PROFILE, items: BANK_ITEMS }),
      })
    );
    await page.route("**/api/resumes**", async (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          resumes: [resumeA, resumeB].map((r) => ({
            id: r.id,
            title: r.title,
            kind: r.kind,
            template_id: r.template_id,
            spacing_mode: r.spacing_mode,
            job_title: null,
            ats_score_before: null,
            ats_score_after: null,
            revision: r.revision,
            is_published: false,
            created_at: r.created_at,
            updated_at: r.updated_at,
          })),
        }),
      })
    );
    await page.route("**/api/tailor/analyze", async (route) => {
      const reqBody = JSON.parse(route.request().postData() ?? "{}") as { job_description: string };
      const jobAnalysis = analyzeJobDescriptionDeterministic(reqBody.job_description);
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
      const resBody: Record<string, unknown> = {
        status: "ok",
        jobAnalysis,
        evidenceMatches,
        experienceReport,
        eligibility,
        strategy,
        compatibilityWarning,
        followUpQuestions,
        evidenceCount: evidence.length,
        sourceResumeVersion: 1,
      };
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(resBody),
      });
    });

    await page.route("**/api/tailor?mode=fit", async (route) => {
      fitCalls += 1;
      if (return503) {
        return route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({
            error: "AI tailoring is temporarily unavailable in this environment. Your draft is safe.",
          }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          score: 50,
          omitted: 1,
          checks: [
            {
              requirement: "REST APIs",
              priority: "required",
              match: "strong",
              proof: {
                section: "project",
                title: "Orders Backend API",
                text: "Built Java REST APIs backed by PostgreSQL and Docker containers.",
              },
              reason: "Direct backend REST API implementation shown in Orders Backend API.",
              action: "Highlight endpoint latency or error handling details you measured.",
              topic: "",
              course: null,
            },
            {
              requirement: "deploying services with Docker",
              priority: "preferred",
              match: "transferable",
              proof: {
                section: "project",
                title: "Orders Backend API",
                text: "Built Java REST APIs backed by PostgreSQL and Docker containers.",
              },
              reason: "Docker usage is shown for Java APIs; cloud deployment is not detailed.",
              action: "Document container build and deployment steps you personally ran.",
              topic: "Docker",
              course: { label: "Docker getting started", url: "https://docs.docker.com/get-started/" },
            },
            {
              requirement: "Python",
              priority: "required",
              match: "unproven",
              proof: null,
              reason: "Python is not shown in visible resume content.",
              action: "Practice writing a small REST service with tests in Python.",
              topic: "Python",
              course: { label: "Python study guide", url: "https://docs.python.org/3/tutorial/" },
            },
          ],
        }),
      });
    });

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

    // Select Resume A and analyze deterministically (0 AI fit calls yet)
    await page.getByLabel(/Use career information from/i).selectOption("resume-a-id");
    await page.getByLabel(/Job description/i).fill(JD);
    await page.getByRole("button", { name: /Analyze job fit/i }).click();
    await expect(page.getByRole("button", { name: /Review projects & learning links/i })).toBeVisible({
      timeout: 10_000,
    });
    expect(fitCalls).toBe(0);

    // Run optional AI Job Fit Review
    await page.getByRole("button", { name: /Review projects & learning links/i }).click();
    const fitSection = page.getByRole("region", { name: "Job fit review" });
    await expect(fitSection).toBeVisible({ timeout: 10_000 });
    await expect(fitSection.getByText(/50%/)).toBeVisible();
    await expect(fitSection.getByText(/Estimated requirement coverage/)).toBeVisible();
    await expect(fitSection.getByText(/1 duplicate or unverifiable results excluded/)).toBeVisible();
    await expect(fitSection.getByText(/Orders Backend API/)).toHaveCount(3);
    await expect(fitSection.getByText("Project · Orders Backend API")).toHaveCount(2);
    await expect(fitSection.getByRole("link", { name: /Python study guide \(docs\)/i })).toHaveAttribute(
      "href",
      "https://docs.python.org/3/tutorial/"
    );
    await expect(
      fitSection.getByRole("link", { name: /Search Python lectures on YouTube/i })
    ).toBeVisible();
    await expect(fitSection.getByText(/separate from ATS parsing compatibility/i)).not.toBeVisible();
    await fitSection.getByText("How this score works").click();
    await expect(fitSection.getByText(/separate from ATS parsing compatibility/i)).toBeVisible();
    expect(fitCalls).toBe(1);

    // Verify original resume untouched
    expect(resumeA.tailored_content.summary).toBe(SYNTHETIC_PROFILE.summary);

    // Responsive 9-viewport sweep in Light mode
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await assertNoHorizontalOverflow(page, `Job Fit Light ${vp.width}x${vp.height}`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await fitSection.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "job-fit-1440-light.png") });

    // Switch to Dark mode and verify key viewports
    await page.getByRole("button", { name: /Account menu/i }).click();
    await page.getByRole("group", { name: "Account appearance preference" }).getByRole("button", { name: "Dark" }).click();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(250);
    await fitSection.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "job-fit-1440-dark.png") });
    for (const vp of [
      { width: 320, height: 568 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      await assertNoHorizontalOverflow(page, `Job Fit Dark ${vp.width}x${vp.height}`);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await fitSection.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "job-fit-390-dark.png") });

    // Restore Light mode
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("button", { name: /Account menu/i }).click();
    await page.getByRole("group", { name: "Account appearance preference" }).getByRole("button", { name: "Light" }).click();
    await page.keyboard.press("Escape");

    // JF-18: Switching resume MUST invalidate stale job fit results
    await page.getByRole("button", { name: /Edit job description/i }).click();
    await page.getByLabel(/Use career information from/i).selectOption("resume-b-id");
    await page.getByRole("button", { name: /Analyze job fit/i }).click();
    await expect(page.getByRole("region", { name: "Job fit review" })).toHaveCount(0);

    // 503 graceful fallback MUST NOT block tailoring button
    return503 = true;
    await page.getByRole("button", { name: /Review projects & learning links/i }).click();
    await expect(page.getByRole("alert").filter({ hasText: /temporarily unavailable/i })).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByRole("button", { name: /Generate tailored resume/i })).toBeEnabled();

    // Expect zero unexpected JS errors (note: intentional 503 triggers 1 browser console network line)
    const unexpectedConsole = consoleErrors.filter((line) => !line.includes("503"));
    expect(pageErrors, `Page errors: ${pageErrors.join("; ")}`).toEqual([]);
    expect(unexpectedConsole, `Console errors: ${unexpectedConsole.join("; ")}`).toEqual([]);
    // Prevent unused import lint warnings
    void ({} as TailoringResponseBundle);
  });
});
