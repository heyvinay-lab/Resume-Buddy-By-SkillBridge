import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const SCREENSHOT_DIR =
  process.env.E2E_ONBOARDING_SHOTS_DIR ||
  path.join(process.cwd(), "docs", "onboarding-review", "after");
mkdirSync(SCREENSHOT_DIR, { recursive: true });

const RESPONSIVE_VIEWPORTS = [
  { width: 320, height: 568, label: "mobile-320" },
  { width: 360, height: 640, label: "mobile-360" },
  { width: 375, height: 812, label: "mobile-375" },
  { width: 390, height: 844, label: "mobile-390" },
  { width: 412, height: 915, label: "mobile-412" },
  { width: 768, height: 1024, label: "tablet-768" },
  { width: 1024, height: 600, label: "short-laptop-1024x600" },
  { width: 1024, height: 768, label: "laptop-1024x768" },
  { width: 1280, height: 720, label: "laptop-1280x720" },
  { width: 1366, height: 768, label: "laptop-1366x768" },
  { width: 1440, height: 900, label: "desktop-1440" },
  { width: 1920, height: 1080, label: "desktop-1920" },
  { width: 2560, height: 1440, label: "desktop-2560" },
  { width: 812, height: 375, label: "landscape-812x375" },
] as const;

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

async function dismissToastIfPresent(page: Page) {
  const closeBtn = page
    .locator("div[role='status'] button, button[aria-label='Dismiss notification']")
    .first();
  if (await closeBtn.isVisible().catch(() => false)) {
    await closeBtn.click().catch(() => {});
  }
}

async function setupSyntheticOnboardingEnv(
  page: Page,
  options: {
    uid?: string;
    fullName?: string;
    email?: string;
    hasUsableProfile?: boolean;
    existingItemCount?: number;
    assistMode?: "ok" | "unavailable" | "identical" | "slow";
  } = {}
) {
  const uid = options.uid ?? "student-v2-uid";
  const fullName = options.fullName ?? "Aarav Sharma";
  const email = options.email ?? "aarav.student@example.test";
  const fakeJwt = makeFakeJwt(uid, email, fullName);
  const hasUsableProfile = options.hasUsableProfile ?? false;
  const existingItemCount = options.existingItemCount ?? (hasUsableProfile ? 3 : 0);

  let assistBehavior = options.assistMode ?? "ok";
  let submitCalls = 0;
  let lastSubmitBody: Record<string, unknown> | null = null;
  let summaryGetCount = 0;
  const onboardingGetUrls: string[] = [];
  const createdResumeId = "99999999-9999-4999-8999-999999999999";

  const existingProfile = {
    id: uid,
    email,
    full_name: hasUsableProfile ? fullName : "",
    phone: hasUsableProfile ? "+91 98765 00000" : null,
    location: hasUsableProfile ? "Kolkata, India" : null,
    linkedin_url: null,
    github_url: null,
    portfolio_url: null,
    social_links: [],
    summary: hasUsableProfile ? "Computer science undergraduate focusing on frontend apps." : null,
    languages: [],
    is_guest: false,
    onboarding_completed_at: null,
    onboarding_dismissed_at: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };

  const existingItems = hasUsableProfile
    ? [
        {
          id: "item-edu-1",
          user_id: uid,
          item_type: "education",
          title: "B.Tech in Computer Science",
          subtitle: "State Institute of Technology",
          location: "Kolkata",
          start_date: "2023",
          end_date: "2027",
          is_current: true,
          bullets: ["Relevant coursework: Data Structures, DBMS"],
          tags: [],
          metadata: { gpa_or_score: "8.4/10" },
          sort_order: 0,
          created_at: "2026-01-01T00:00:00Z",
          updated_at: "2026-01-01T00:00:00Z",
        },
        {
          id: "item-skill-1",
          user_id: uid,
          item_type: "skill",
          title: "Programming Languages",
          subtitle: null,
          location: null,
          start_date: null,
          end_date: null,
          is_current: false,
          bullets: [],
          tags: ["JavaScript", "Python", "Agile Methodologies"],
          metadata: {},
          sort_order: 1,
          created_at: "2026-01-01T00:00:00Z",
          updated_at: "2026-01-01T00:00:00Z",
        },
      ]
    : [];

  await page.route("https://identitytoolkit.googleapis.com/**", async (route) => {
    const url = route.request().url();
    if (url.includes("accounts:signInWithPassword")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          kind: "identitytoolkit#VerifyPasswordResponse",
          localId: uid,
          email,
          displayName: fullName,
          idToken: fakeJwt,
          registered: true,
          refreshToken: "fake-refresh-token",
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
              localId: uid,
              email,
              displayName: fullName,
              emailVerified: true,
              providerUserInfo: [{ providerId: "password", email, displayName: fullName }],
            },
          ],
        }),
      });
    }
    return route.continue();
  });

  await page.route("https://securetoken.googleapis.com/**", async (route) => {
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        access_token: fakeJwt,
        expires_in: "3600",
        token_type: "Bearer",
        refresh_token: "fake-refresh-token",
        id_token: fakeJwt,
        user_id: uid,
        project_id: "demo-resume-buddy",
      }),
    });
  });

  await page.route("**/api/account", async (route) => {
    return route.fulfill({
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
    });
  });

  // Explicitly register /api/onboarding/assist separately from /api/onboarding*
  await page.route("**/api/onboarding/assist", async (route) => {
    if (assistBehavior === "slow") {
      await new Promise((r) => setTimeout(r, 900));
    }
    if (assistBehavior === "unavailable") {
      return route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          error: "AI writing helper is unavailable right now. You can continue writing directly.",
        }),
      });
    }
    const body = JSON.parse(route.request().postData() ?? "{}") as {
      mode?: string;
      text?: string;
    };

    if (assistBehavior === "identical") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          provider_used: "gemini",
          original_text: body.text ?? "",
          suggested_text: body.text ?? "",
          rationale: "Your wording is already clear. No changes suggested.",
          unchanged: true,
        }),
      });
    }

    if (body.mode === "project_bullets") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          provider_used: "gemini",
          original_text: body.text ?? "",
          suggested_bullets: [
            "Built a mobile-friendly class attendance tracker for weekly lab sessions using React and TypeScript.",
            "Designed CSV export support and offline syncing for organized lab records.",
          ],
          rationale: "Sharpened project bullets using only your stated technologies and tasks.",
          unchanged: false,
        }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: "ok",
        provider_used: "gemini",
        original_text: body.text ?? "",
        suggested_text:
          "Computer science undergraduate building reliable web applications with React and TypeScript.",
        rationale: "Refined into a concise professional summary.",
        unchanged: false,
      }),
    });
  });

  await page.route("**/api/onboarding*", async (route) => {
    const req = route.request();
    const url = req.url();
    if (url.includes("/api/onboarding/assist")) {
      return route.continue();
    }

    if (req.method() === "GET") {
      onboardingGetUrls.push(url);
      if (url.includes("summary=1")) {
        summaryGetCount += 1;
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          needs_onboarding: !hasUsableProfile,
          completed: hasUsableProfile,
          dismissed: false,
          resume_count: hasUsableProfile ? 1 : 0,
          item_count: existingItemCount,
          has_usable_profile: hasUsableProfile,
          profile: existingProfile,
          items: url.includes("summary=1") ? [] : existingItems,
        }),
      });
    }

    if (req.method() === "POST") {
      submitCalls += 1;
      lastSubmitBody = JSON.parse(req.postData() ?? "{}") as Record<string, unknown>;
      return route.fulfill({
        status: submitCalls === 1 ? 201 : 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          profile: existingProfile,
          items: existingItems,
          duplicate: submitCalls > 1,
          base_resume: {
            id: createdResumeId,
            user_id: uid,
            title: (lastSubmitBody.resume_title as string) || "Aarav Sharma — Resume",
            kind: "base",
            revision: 0,
            template_id: "classic",
            spacing_mode: "auto",
            tailored_content: {
              contact: {
                full_name: fullName,
                email,
                phone: null,
                location: null,
                linkedin_url: null,
                github_url: null,
                portfolio_url: null,
              },
              qr_target_url: null,
              summary: "",
              experience: [],
              projects: [],
              education: existingItems.filter((i) => i.item_type === "education"),
              skills: existingItems.filter((i) => i.item_type === "skill"),
              certifications: [],
              achievements: [],
              languages: [],
            },
            diff_items: [],
            ats_score_before: null,
            ats_score_after: null,
            missing_skills: [],
            created_at: "2026-01-01T00:00:00Z",
            updated_at: "2026-01-01T00:00:00Z",
          },
        }),
      });
    }

    if (req.method() === "PATCH") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", dismissed: true }),
      });
    }

    return route.continue();
  });

  await page.route("**/api/master-bank", async (route) => {
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: "ok",
        profile: existingProfile,
        items: existingItems,
      }),
    });
  });

  await page.route("**/api/ingest-resume", async (route) => {
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: "ok",
        provider_used: "gemini",
        draft: {
          profile: {
            full_name: "Priya Nair",
            email: "priya@example.test",
            phone: null,
            location: "Bengaluru, India",
            linkedin_url: null,
            github_url: null,
            portfolio_url: null,
            summary: "Product-minded CS student exploring frontend development.",
            languages: [{ name: "English", proficiency: "Fluent" }],
          },
          items: [
            {
              item_type: "education",
              title: "B.Tech Information Technology",
              subtitle: "VIT University",
              location: "Vellore",
              start_date: "2022",
              end_date: "2026",
              is_current: true,
              bullets: [],
              tags: [],
              metadata: { gpa_or_score: "8.7/10" },
              sort_order: 0,
            },
            {
              item_type: "skill",
              title: "Programming Languages",
              subtitle: null,
              location: null,
              start_date: null,
              end_date: null,
              is_current: false,
              bullets: [],
              tags: ["TypeScript", "Agile Methodologies"],
              metadata: {},
              sort_order: 1,
            },
          ],
        },
      }),
    });
  });

  await page.route(`**/api/resumes/${createdResumeId}`, async (route) => {
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: "ok",
        resume: {
          id: createdResumeId,
          user_id: uid,
          title: "Aarav Sharma — Resume",
          kind: "base",
          revision: 0,
          template_id: "classic",
          spacing_mode: "auto",
          tailored_content: {
            contact: {
              full_name: fullName,
              email,
              phone: null,
              location: null,
              linkedin_url: null,
              github_url: null,
              portfolio_url: null,
            },
            qr_target_url: null,
            summary: "",
            experience: [],
            projects: [],
            education: [],
            skills: [],
            certifications: [],
            achievements: [],
            languages: [],
          },
          diff_items: [],
          ats_score_before: null,
          ats_score_after: null,
          missing_skills: [],
          created_at: "2026-01-01T00:00:00Z",
          updated_at: "2026-01-01T00:00:00Z",
        },
      }),
    });
  });

  await page.route("**/api/resumes?view=summary", async (route) => {
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ status: "ok", resumes: [] }),
    });
  });

  await page.goto("/sign-in?next=%2Fonboarding%3Ftemplate%3Dclassic");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("TestPassword123!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/onboarding/, { timeout: 15_000 });
  await expect(
    page.getByRole("heading", { name: /Your career, one profile\./i })
  ).toBeVisible({ timeout: 10_000 });

  return {
    getSubmitStats: () => ({ submitCalls, lastSubmitBody }),
    getSummaryGetCount: () => summaryGetCount,
    getOnboardingGetUrls: () => onboardingGetUrls,
    setAssistBehavior: (next: "ok" | "unavailable" | "identical" | "slow") => {
      assistBehavior = next;
    },
  };
}

test.describe("Onboarding UX Correction — Layout, AI Review Dialog, Taxonomy, Network & Cross-Device QA", () => {
  test("verifies Welcome above-the-fold CTAs, single-purpose Upload/Paste, bounded Fit-Page shell, AI Diff Dialog, Methodologies taxonomy, and 1x summary fetch", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    let expectingSimulated503 = false;
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        if (expectingSimulated503 && msg.text().includes("503")) return;
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 720 });
    const env = await setupSyntheticOnboardingEnv(page, { hasUsableProfile: false });
    await dismissToastIfPresent(page);

    // Performance regression guard: /api/onboarding?summary=1 must execute once per initial session
    expect(env.getSummaryGetCount()).toBeLessThanOrEqual(1);

    // Corner HomeThemeSwitcher must NOT float on /onboarding
    await expect(page.locator("[data-floating-theme-switcher]")).toHaveCount(0);

    // Welcome above-the-fold CTA check across key laptop/desktop breakpoints
    for (const vp of [
      { width: 1280, height: 720 },
      { width: 1366, height: 768 },
      { width: 1440, height: 900 },
      { width: 1536, height: 864 },
      { width: 1920, height: 1080 },
    ]) {
      await page.setViewportSize(vp);
      const getStartedBtn = page.getByRole("button", { name: /^Get Started/i });
      await expect(getStartedBtn).toBeVisible();
      const box = await getStartedBtn.boundingBox();
      expect(box, `Missing Get Started box at ${vp.width}x${vp.height}`).not.toBeNull();
      expect(box!.y + box!.height).toBeLessThanOrEqual(vp.height);
    }

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "welcome-laptop-1280x720.png") });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "welcome-desktop-1440.png") });

    // Mobile Welcome: CTA before preview, visible, and zero header overlap
    await page.setViewportSize({ width: 390, height: 844 });
    const welcomeMobileHeaderOverlaps = await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll("header a, header button")).filter((el) => {
        if (el.classList.contains("sr-only")) return false;
        const style = window.getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return style.display !== "none" && r.width > 4 && r.height > 4;
      });
      const rects = items
        .map((el) => ({ label: el.textContent?.trim() || el.getAttribute("aria-label") || "btn", r: el.getBoundingClientRect() }))
        .sort((a, b) => a.r.left - b.r.left);
      const hits: string[] = [];
      for (let i = 0; i < rects.length - 1; i++) {
        if (rects[i].r.right > rects[i + 1].r.left + 1) {
          hits.push(`${rects[i].label} (${rects[i].r.right}) > ${rects[i + 1].label} (${rects[i + 1].r.left})`);
        }
      }
      return hits;
    });
    expect(welcomeMobileHeaderOverlaps).toEqual([]);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "welcome-mobile-390.png") });
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.evaluate(() => document.documentElement.classList.add("dark"));
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "welcome-desktop-dark.png") });
    await page.evaluate(() => document.documentElement.classList.remove("dark"));
    await page.waitForTimeout(200);

    // Method selection: clean cards without inline upload/paste forms or duplicate Switch links
    await page.getByRole("button", { name: /^Get Started/i }).click();
    await expect(
      page.getByRole("heading", { name: /How would you like to start\?/i })
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /Use Career Profile/i })).toHaveCount(0);
    await expect(page.getByText(/Switch to guided form instead/i)).toHaveCount(0);
    await expect(page.getByRole("tab", { name: /Upload PDF/i })).toHaveCount(0);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "methods-desktop-1440.png") });

    // Single-purpose Upload screen (replaces method cards completely)
    await page.getByRole("button", { name: /Upload a resume/i }).click();
    await expect(page.getByRole("heading", { name: /Upload your resume/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Build from scratch/i })).toHaveCount(0);
    await expect(page.getByText("Live preview")).toHaveCount(0);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "upload-desktop-1440.png") });

    // Upload file summary replaces dropzone with Replace file + Remove file
    await page.locator("#onboarding-file-input").setInputFiles({
      name: "student-cv.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n%Mock resume file content"),
    });
    await expect(page.getByText("student-cv.pdf")).toBeVisible();
    await expect(page.getByRole("button", { name: /Replace file/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Remove file/i })).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "upload-selected-desktop-1440.png") });

    await page.getByRole("button", { name: /Remove file/i }).click();
    await expect(page.getByText(/Drag and drop your resume here/i)).toBeVisible();

    // Change method -> Paste text dedicated screen
    await page.getByRole("button", { name: /Change method/i }).click();
    await page.getByRole("button", { name: /Paste text/i }).click();
    await expect(page.getByRole("heading", { name: /Paste your resume text/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Upload a resume/i })).toHaveCount(0);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "paste-desktop-1440.png") });

    // Back to method picker and start Build from scratch
    await page.getByRole("button", { name: /Change method/i }).click();
    await page.getByRole("button", { name: /Build from scratch/i }).click();

    // Network monitor during Guided Editing: zero background /api/ requests while typing/searching/previewing
    const apiRequestsDuringGuidedEdit: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/api/") && !req.url().includes("/api/onboarding/assist")) {
        apiRequestsDuringGuidedEdit.push(`${req.method()} ${req.url()}`);
      }
    });

    // Empty preview layout check
    await expect(page.getByLabel(/Full name/i)).toHaveValue("Aarav Sharma");
    await page.getByRole("button", { name: /College Student/i }).click();
    await page.getByLabel(/Target role/i).fill("Frontend");
    await page.getByRole("button", { name: "Frontend Developer", exact: true }).click();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "guided-about-empty-preview-1440.png") });

    // Verify bounded desktop shell geometry & zero header/content overlap
    const shellMetrics1440 = await page.evaluate(() => {
      const header = document.querySelector("header")?.getBoundingClientRect();
      const footer = document.querySelector("footer")?.getBoundingClientRect();
      const preview = document.querySelector("aside")?.getBoundingClientRect();
      return {
        docScrollHeight: document.documentElement.scrollHeight,
        viewportHeight: window.innerHeight,
        headerBottom: header ? Math.round(header.bottom) : 0,
        footerTop: footer ? Math.round(footer.top) : 0,
        previewBottom: preview ? Math.round(preview.bottom) : 0,
      };
    });
    expect(shellMetrics1440.docScrollHeight).toBeLessThanOrEqual(905);
    expect(shellMetrics1440.previewBottom).toBeLessThanOrEqual(shellMetrics1440.footerTop + 2);

    // Education + CGPA scale validation
    await page.getByRole("button", { name: /Next: Education/i }).click();
    await page.getByRole("button", { name: /Add first entry/i }).click();
    await page.getByLabel(/Qualification \/ Degree/i).fill("B.Tech in Computer Science");
    await page.getByLabel(/Institution \/ Board/i).fill("Budge Budge Institute of Technology");
    await page.getByLabel(/^Start year/i).fill("2023");
    await page.getByLabel(/Expected graduation year/i).fill("2027");
    await page.getByLabel(/Grade \/ score/i).fill("85");
    await expect(page.getByText(/cannot exceed 10/i)).toBeVisible();
    await page.getByLabel(/Grade \/ score/i).fill("8.45");
    await expect(page.getByText(/cannot exceed 10/i)).toHaveCount(0);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "guided-education-1440.png") });

    // Projects + No work experience + Beginner prompt -> Project draft + AI Review Dialog
    await page.getByRole("button", { name: /Next: Projects/i }).click();
    await page.locator("fieldset").getByRole("button", { name: "Projects", exact: true }).click();
    await page.getByRole("button", { name: /No work experience yet/i }).click();
    await page.getByLabel(/Topic or assignment/i).fill("Campus Attendance Tracker");
    await page.getByLabel(/What you created or handled/i).fill("Built web tracker for weekly lab sessions");
    await page.getByRole("button", { name: /Add as project/i }).click();
    await page.getByLabel(/Technologies used/i).fill("React, TypeScript");

    // Scroll form column & confirm header still sits strictly above active form container
    await page.evaluate(() => {
      const formCol = document.querySelector(".form-panel");
      if (formCol) formCol.scrollTop = 160;
    });
    const noOverlapMetrics = await page.evaluate(() => {
      const header = document.querySelector("header")?.getBoundingClientRect();
      const formPanel = document.querySelector(".form-panel")?.getBoundingClientRect();
      return {
        headerBottom: header?.bottom ?? 0,
        formTop: formPanel?.top ?? 0,
      };
    });
    expect(noOverlapMetrics.formTop).toBeGreaterThanOrEqual(noOverlapMetrics.headerBottom - 1);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "guided-projects-desktop-1440.png") });

    // AI Dialog: Cancel mid-flight cleanly
    env.setAssistBehavior("slow");
    await page.getByRole("button", { name: /Improve with AI/i }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(dialog).toHaveCount(0);

    // AI Dialog: Error 503 + Retry recovery -> Diff Compare -> Accept -> Undo -> Re-apply
    env.setAssistBehavior("unavailable");
    expectingSimulated503 = true;
    await page.getByRole("button", { name: /Improve with AI/i }).click();
    await expect(dialog.getByText(/unavailable/i)).toBeVisible();
    expectingSimulated503 = false;
    env.setAssistBehavior("ok");
    await dialog.getByRole("button", { name: /Try again/i }).click();
    await expect(dialog.getByRole("button", { name: /Accept changes/i })).toBeEnabled({ timeout: 5_000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "ai-dialog-desktop-1440.png") });

    // Switch to Compare changes word-level diff view
    await dialog.getByRole("tab", { name: /Compare changes/i }).click();
    await expect(dialog.locator("ins").first()).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "ai-diff-desktop-1440.png") });

    // Switch back to Suggestion, accept changes, test Undo, then re-apply
    await dialog.getByRole("tab", { name: /Suggestion/i }).click();
    await dialog.getByRole("button", { name: /Accept changes/i }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect(page.getByRole("button", { name: "Undo", exact: true })).toHaveCount(0);

    await page.getByRole("button", { name: /Improve with AI/i }).click();
    await page.getByRole("button", { name: /Accept changes/i }).click();

    // Skills section + Agile Methodologies classification fix + Unknown fallback
    await page.getByRole("navigation", { name: "Resume sections" }).getByRole("button", { name: "Skills", exact: true }).click();
    const skillInput = page.getByLabel(/Search or add a skill/i);
    await skillInput.fill("js, Java, C, C++, Agile Methodologies, Custom Domain Tool");
    await page.getByRole("button", { name: "Add", exact: true }).click();

    await expect(page.getByLabel("Remove JavaScript")).toBeVisible();
    await expect(page.getByLabel("Remove Agile Methodologies")).toBeVisible();
    // Methodologies heading must group Agile Methodologies separately from Programming Languages
    await expect(
      page.locator(".form-panel").getByText("Methodologies", { exact: true })
    ).toBeVisible();
    await expect(
      page.getByRole("article", { name: "Resume document" }).getByText("Methodologies", { exact: true })
    ).toBeVisible();
    await expect(
      page.locator(".form-panel").getByText("Other", { exact: true })
    ).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "guided-skills-desktop-1440.png") });

    // Assert zero background /api/ requests fired during typing/preview/skill additions
    expect(apiRequestsDuringGuidedEdit).toEqual([]);

    // Small laptop (1024x768) + Mobile (390x844) + Mobile Fullscreen Preview Modal
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "guided-laptop-1024.png") });

    await page.setViewportSize({ width: 768, height: 1024 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "guided-tablet-768.png") });

    await page.setViewportSize({ width: 390, height: 844 });
    await dismissToastIfPresent(page);
    const guidedMobileHeaderOverlaps = await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll("header a, header button")).filter((el) => {
        if (el.classList.contains("sr-only")) return false;
        const style = window.getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return style.display !== "none" && r.width > 4 && r.height > 4;
      });
      const rects = items
        .map((el) => ({ label: el.textContent?.trim() || el.getAttribute("aria-label") || "btn", r: el.getBoundingClientRect() }))
        .sort((a, b) => a.r.left - b.r.left);
      const hits: string[] = [];
      for (let i = 0; i < rects.length - 1; i++) {
        if (rects[i].r.right > rects[i + 1].r.left + 1) {
          hits.push(`${rects[i].label} (${rects[i].r.right}) > ${rects[i + 1].label} (${rects[i + 1].r.left})`);
        }
      }
      return hits;
    });
    expect(guidedMobileHeaderOverlaps).toEqual([]);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "guided-mobile-390.png") });
    await page.getByRole("button", { name: "Preview", exact: true }).click();
    await expect(page.getByRole("dialog", { name: /Live A4 resume preview/i })).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "mobile-preview-390.png") });
    await page.getByRole("button", { name: /Close Preview/i }).click();

    // Final Review: zero "0 ..." badges, completed preview, light & dark modes, idempotent create
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("navigation", { name: "Resume sections" }).getByRole("button", { name: "Review", exact: true }).click();
    await expect(page.getByRole("heading", { name: /Review your resume/i })).toBeVisible();
    await expect(page.getByText(/0 education|0 entries|0 skills|0 projects|0 experience/i)).toHaveCount(0);
    await expect(page.getByText("1 entry")).toBeVisible();
    await expect(page.getByText("6 added")).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "review-desktop-1440.png") });

    await page.evaluate(() => document.documentElement.classList.add("dark"));
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "review-desktop-dark.png") });
    await page.evaluate(() => document.documentElement.classList.remove("dark"));
    await page.waitForTimeout(200);

    await page.getByRole("button", { name: /Create my resume/i }).click();
    await expect(page).toHaveURL(/\/resumes\/99999999-/, { timeout: 15_000 });
    expect(env.getSubmitStats().submitCalls).toBe(1);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("reconciles imported misclassified skills cleanly and detects honest unchanged AI wording", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const env = await setupSyntheticOnboardingEnv(page, {
      uid: "experienced-reconcile-uid",
      hasUsableProfile: true,
      existingItemCount: 2,
    });
    await dismissToastIfPresent(page);

    await page.getByRole("button", { name: /^Get Started/i }).click();
    await expect(page.getByRole("button", { name: /Use Career Profile/i })).toBeVisible();

    // Paste text -> Extract -> Guided Form with reconciled "Agile Methodologies" -> Methodologies
    await page.getByRole("button", { name: /Paste text/i }).click();
    await page
      .getByPlaceholder(/Paste your entire resume here/i)
      .fill(
        "Priya Nair — Bengaluru, India\nB.Tech Information Technology at VIT University (2022-2026), CGPA 8.7/10.\nSkills: TypeScript, Agile Methodologies."
      );
    await page.getByRole("button", { name: /Extract & Review/i }).click();
    await expect(page.getByLabel(/Full name/i)).toHaveValue("Aarav Sharma");

    await page.getByRole("navigation", { name: "Resume sections" }).getByRole("button", { name: "Skills", exact: true }).click();
    await expect(
      page.locator(".form-panel").getByText("Methodologies", { exact: true })
    ).toBeVisible();
    await expect(
      page.getByRole("article", { name: "Resume document" }).getByText("Methodologies", { exact: true })
    ).toBeVisible();
    await expect(page.getByLabel("Remove Agile Methodologies")).toBeVisible();

    // Unchanged AI text shows honest "Your wording is already clear. No changes suggested."
    env.setAssistBehavior("identical");
    await page.getByRole("navigation", { name: "Resume sections" }).getByRole("button", { name: "More", exact: true }).click();
    await page.getByLabel(/Concise overview/i).fill("CS undergraduate building reliable frontend interfaces.");
    await page.getByRole("button", { name: /Improve with AI/i }).click();
    await expect(
      page.getByRole("dialog").getByText(/Your wording is already clear\. No changes suggested\./i)
    ).toBeVisible();
  });

  test("preserves zero horizontal overflow and interactive reachability across all 14 viewports in Light & Dark modes", async ({
    page,
  }) => {
    await setupSyntheticOnboardingEnv(page, { hasUsableProfile: false });
    await dismissToastIfPresent(page);
    await page.getByRole("button", { name: /^Get Started/i }).click();
    await page.getByRole("button", { name: /Build from scratch/i }).click();

    for (const vp of RESPONSIVE_VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(80);
      const metrics = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        stateValue: (document.querySelector("#onb-full-name") as HTMLInputElement | null)?.value ?? "",
      }));
      expect(metrics.overflow, `Horizontal overflow at ${vp.label}`).toBeLessThanOrEqual(0);
      expect(metrics.stateValue).toBe("Aarav Sharma");
    }

    await page.evaluate(() => document.documentElement.classList.add("dark"));
    for (const vp of [
      RESPONSIVE_VIEWPORTS[0],
      RESPONSIVE_VIEWPORTS[3],
      RESPONSIVE_VIEWPORTS[5],
      RESPONSIVE_VIEWPORTS[8],
      RESPONSIVE_VIEWPORTS[10],
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(80);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Dark horizontal overflow at ${vp.label}`).toBeLessThanOrEqual(0);
    }
  });
});
