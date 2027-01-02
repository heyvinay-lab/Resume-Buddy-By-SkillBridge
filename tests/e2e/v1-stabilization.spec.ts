import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { inspectPdfBuffer } from "../../src/lib/pdf/inspect-pdf";
import { computeResumeAnalysis, attachAnalysisSnapshot } from "../../src/lib/resume/analysis-engine";
import { validateExtractedResumePdf } from "../../src/lib/resume/pdf-validator";
import type { MasterBankItem, Profile, TailoredResume, TailoredResumeContent } from "../../src/types/resume";

const AFTER_DIR =
  "C:/Users/vinay/.gemini/antigravity/brain/0723d7f8-49f4-40d5-8a98-7983b3a41668/stabilization-after";
fs.mkdirSync(AFTER_DIR, { recursive: true });

const UID = "stab-e2e-user-1";
const EMAIL = "vinay.stab@example.test";
const DISPLAY_NAME = "Vinay Kumar";
const RESUME_BPO_ID = "11111111-1111-4111-8111-111111111111";
const RESUME_BASE_ID = "22222222-2222-4222-8222-222222222222";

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

function makeItem(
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
    created_at: "2026-12-01T00:00:00.000Z",
    updated_at: "2026-12-01T00:00:00.000Z",
    ...opts,
  };
}

// Slightly overflowing realistic CS resume (~12-16 lines overflow in standard mode; auto-fits cleanly)
const DENSE_CS_CONTENT: TailoredResumeContent = {
  contact: {
    full_name: "Vinay Kumar",
    email: "vinay.kumar@example.test",
    phone: "+91 62040 78366",
    location: "Kolkata, West Bengal, India",
    linkedin_url: "https://linkedin.com/in/heyvinay",
    github_url: "https://github.com/heyvinay-lab",
    portfolio_url: "https://portfolio.heyvinay.in",
    social_links: [],
  },
  qr_target_url: "https://portfolio.heyvinay.in",
  summary:
    "Final-year B.Tech Computer Science undergraduate building TypeScript, Next.js, Kotlin, and PostgreSQL software with deterministic A4 PDF workflows and grounded AI tooling.",
  experience: [
    makeItem("20000000-0000-4000-8000-000000000001", "experience", "Software Engineering Intern", {
      subtitle: "SkillBridge Labs",
      location: "Remote",
      start_date: "May 2025",
      end_date: "Nov 2025",
      bullets: [
        "Engineered an ATS-compatible A4/Letter resume rendering pipeline with deterministic typography across web and print PDFs.",
        "Implemented strict Zod validation schemas for grounded LLM outputs preventing hallucinated experience or metrics.",
        "Built Firebase Auth verification with Supabase PostgreSQL queries, quota limits, and revocable share links.",
        "Reduced dashboard latency with summary projections and IndexedDB offline local draft recovery.",
      ],
      tags: ["TypeScript", "Next.js", "PostgreSQL", "Zod"],
    }),
    makeItem("20000000-0000-4000-8000-000000000002", "experience", "Campus Open Source Maintainer", {
      subtitle: "BBIT Developers Club",
      location: "Kolkata, India",
      start_date: "Jan 2024",
      end_date: "Apr 2025",
      bullets: [
        "Maintained student documentation portals and accessibility checks across 6 open-source web templates.",
        "Mentored 40+ engineering students in Git branching workflows, React debugging, and semantic HTML.",
        "Organized weekly peer code reviews improving responsive mobile layout coverage.",
      ],
      tags: ["React", "TypeScript", "Git"],
    }),
  ],
  projects: [
    makeItem("20000000-0000-4000-8000-000000000003", "project", "Resume Buddy — AI Resume Platform", {
      subtitle: "Full-Stack Product",
      start_date: "2025",
      end_date: "Present",
      is_current: true,
      bullets: [
        "Built split-pane resume studio with vector PDF export, DOCX generation, and structured evidence-grounded JD matching.",
        "Implemented post-export PDF validation checking text layer extractability, embedded links, and logical reading order.",
        "Added mobile bottom navigation shell, pinch-zoom preview canvas, and light/dark appearance polish.",
      ],
      tags: ["Next.js", "React", "Supabase", "Playwright"],
      metadata: { live_url: "https://resume-buddy-sand.vercel.app/" },
    }),
    makeItem("20000000-0000-4000-8000-000000000004", "project", "SwipePix — Android Media Organizer", {
      subtitle: "Offline Kotlin Application",
      start_date: "2024",
      end_date: "2025",
      bullets: [
        "Developed offline gallery triage app with swipe gestures, MediaStore trash recovery, and zero telemetry.",
        "Integrated Jetpack Compose virtualized grids and Hilt DI for smooth 60fps scrolling on mobile hardware.",
      ],
      tags: ["Kotlin", "Jetpack Compose", "Media3"],
    }),
    makeItem("20000000-0000-4000-8000-000000000005", "project", "DocuGuard — PDF Regression Harness", {
      subtitle: "Automated Layout Verifier",
      start_date: "2025",
      end_date: "2025",
      bullets: [
        "Built automated Chromium print-to-PDF geometry audits verifying A4 margins, page counts, and clip detection.",
      ],
      tags: ["Playwright", "PDF", "CSS Paged Media"],
    }),
  ],
  education: [
    makeItem("20000000-0000-4000-8000-000000000006", "education", "B.Tech — Computer Science and Engineering", {
      subtitle: "Budge Budge Institute of Technology (MAKAUT)",
      start_date: "2023",
      end_date: "2027",
      is_current: true,
      metadata: { gpa_or_score: "8.14/10", year_label: "2027" },
    }),
    makeItem("20000000-0000-4000-8000-000000000007", "education", "Class XII (Higher Secondary)", {
      subtitle: "R.P.S. College, Patna",
      start_date: "2021",
      end_date: "2023",
      metadata: { gpa_or_score: "78.4%", year_label: "2023" },
    }),
  ],
  skills: [
    makeItem("20000000-0000-4000-8000-000000000008", "skill", "Languages", {
      tags: ["TypeScript", "JavaScript", "Kotlin", "Python", "SQL", "Java"],
    }),
    makeItem("20000000-0000-4000-8000-000000000009", "skill", "Frameworks", {
      tags: ["Next.js", "React", "Tailwind CSS", "Node.js", "Jetpack Compose"],
    }),
    makeItem("20000000-0000-4000-8000-000000000010", "skill", "Databases & QA", {
      tags: ["PostgreSQL", "Supabase", "Firebase Auth", "Playwright", "Vitest", "Git"],
    }),
  ],
  certifications: [
    makeItem("20000000-0000-4000-8000-000000000011", "certification", "Kushal Yuva Program", {
      subtitle: "Bihar Skill Development Mission",
      bullets: ["BS-CIT: 82.11%", "BS-CLS: 92.67%"],
      metadata: { year_label: "2023" },
    }),
  ],
  achievements: [
    makeItem("20000000-0000-4000-8000-000000000012", "achievement", "Finalist — Eastern India Hackathon", {
      subtitle: "Top 5 of 120 student engineering teams",
    }),
  ],
  languages: [
    { name: "English", proficiency: "Fluent" },
    { name: "Hindi", proficiency: "Native" },
  ],
  volunteer: [],
  publications: [],
  layout: {
    section_order: [],
    hidden_sections: [],
    font: "default",
    font_size: 10.5,
    accent_color: "#047857",
    margin_mm: 14,
    section_gap: 16,
    line_height: 1.42,
    entry_gap: 10,
    paragraph_gap: 4,
    heading_scale: 1,
    fit_mode: "manual",
    paper_size: "a4",
  },
};

const COMPACT_SINGLE_CONTENT: TailoredResumeContent = {
  ...DENSE_CS_CONTENT,
  experience: [DENSE_CS_CONTENT.experience[0]],
  projects: [DENSE_CS_CONTENT.projects[0]],
  certifications: [],
  achievements: [],
  layout: {
    ...DENSE_CS_CONTENT.layout!,
    fit_mode: "smart",
  },
};

const BPO_JD = `US Inbound Voice BPO Executive
Requirements:
- 3+ years of US Inbound Voice BPO process experience mandatory
- Handle inbound customer escalations and CSAT KPI tracking
- Experience with Cisco Finesse and Salesforce Service Cloud CTI`;

async function assertNoHorizontalOverflow(page: Page, label: string) {
  const dims = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    cw: document.documentElement.clientWidth,
  }));
  expect(dims.sw, `${label}: ${dims.sw} > ${dims.cw}`).toBeLessThanOrEqual(dims.cw + 1);
}

test.describe("V1 Stabilization E2E — Sync, Device-Independent Overflow, Mobile Studio & Vector PDF", () => {
  test.use({ actionTimeout: 6000 });
  test.setTimeout(90_000);
  test("verifies Dashboard <-> Studio sync, unambiguous ATS panel, mobile UX across viewports/themes, and vector PDF", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error") consoleErrors.push(m.text());
    });
    page.on("pageerror", (e) => pageErrors.push(e.message));

    const fakeJwt = makeFakeJwt(UID, EMAIL, DISPLAY_NAME);
    const store = new Map<string, TailoredResume>();

    const bpoAnalysis = computeResumeAnalysis({
      resumeId: RESUME_BPO_ID,
      resumeVersion: 3,
      content: DENSE_CS_CONTENT,
      templateId: "classic",
      spacingMode: "standard",
      jobDescription: BPO_JD,
    });
    store.set(RESUME_BPO_ID, {
      id: RESUME_BPO_ID,
      user_id: UID,
      title: "US Inbound Voice BPO Executive — Support Corp",
      kind: "tailored",
      revision: 3,
      job_title: "US Inbound Voice BPO Executive",
      job_description: BPO_JD,
      analysis_source: DENSE_CS_CONTENT,
      published: false,
      publication_mode: null,
      published_updated_at: null,
      template_id: "classic",
      spacing_mode: "standard",
      tailored_content: attachAnalysisSnapshot(DENSE_CS_CONTENT, bpoAnalysis),
      diff_items: [
        {
          id: "diff-1",
          section: "summary",
          source_item_id: null,
          bullet_index: null,
          original_text: DENSE_CS_CONTENT.summary,
          suggested_text:
            "Computer Science undergraduate highlighting remote communication and documented technical support experience.",
          edited_text: null,
          matched_keywords: ["documented", "remote"],
          rationale: "Emphasizes verified remote collaboration without claiming BPO experience.",
          status: "pending",
        },
      ],
      ats_score_before: 18,
      ats_score_after: bpoAnalysis.jobMatch!.score,
      missing_skills: [],
      created_at: "2026-12-01T10:00:00.000Z",
      updated_at: "2026-12-22T06:00:00.000Z",
    });

    const baseAnalysis = computeResumeAnalysis({
      resumeId: RESUME_BASE_ID,
      resumeVersion: 1,
      content: COMPACT_SINGLE_CONTENT,
      templateId: "classic",
      spacingMode: "auto",
      jobDescription: "",
    });
    store.set(RESUME_BASE_ID, {
      id: RESUME_BASE_ID,
      user_id: UID,
      title: "Vinay Kumar — Base 1-Page",
      kind: "base",
      revision: 1,
      job_title: null,
      job_description: "",
      analysis_source: null,
      published: false,
      publication_mode: null,
      published_updated_at: null,
      template_id: "classic",
      spacing_mode: "auto",
      tailored_content: attachAnalysisSnapshot(COMPACT_SINGLE_CONTENT, baseAnalysis),
      diff_items: [],
      ats_score_before: null,
      ats_score_after: baseAnalysis.atsCompatibility.score,
      missing_skills: [],
      created_at: "2026-12-01T10:00:00.000Z",
      updated_at: "2026-12-22T05:00:00.000Z",
    });

    const profile: Profile = {
      id: UID,
      email: EMAIL,
      full_name: DISPLAY_NAME,
      phone: "+91 62040 78366",
      location: "Kolkata, India",
      linkedin_url: "https://linkedin.com/in/heyvinay",
      github_url: "https://github.com/heyvinay-lab",
      portfolio_url: "https://portfolio.heyvinay.in",
      social_links: [],
      summary: DENSE_CS_CONTENT.summary,
      languages: DENSE_CS_CONTENT.languages,
      is_guest: false,
      created_at: "2026-12-01T00:00:00.000Z",
      updated_at: "2026-12-22T06:00:00.000Z",
    };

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

    await page.route("**/api/onboarding**", async (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          needs_onboarding: false,
          completed: true,
          dismissed: false,
          resume_count: store.size,
          profile,
          items: [],
        }),
      })
    );

    await page.route("**/api/master-bank**", async (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", profile, items: [] }),
      })
    );

    await page.route("**/api/resumes?view=summary", async (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          resumes: [...store.values()].map((r) => ({
            id: r.id,
            user_id: r.user_id,
            title: r.title,
            kind: r.kind,
            revision: r.revision,
            job_title: r.job_title,
            published: r.published,
            publication_mode: r.publication_mode,
            published_updated_at: r.published_updated_at,
            template_id: r.template_id,
            spacing_mode: r.spacing_mode,
            ats_score_after: r.ats_score_after,
            analysis_snapshot: r.tailored_content.analysis_snapshot ?? null,
            created_at: r.created_at,
            updated_at: r.updated_at,
            preview_snippet: {
              full_name: r.tailored_content.contact.full_name,
              contact_line: r.tailored_content.contact.location ?? "",
              summary: r.tailored_content.summary.slice(0, 120),
              primary_role: r.tailored_content.experience[0]?.title ?? null,
              primary_bullet: r.tailored_content.experience[0]?.bullets[0] ?? null,
              skill_tags: r.tailored_content.skills[0]?.tags.slice(0, 5) ?? [],
              accent_color: r.tailored_content.layout?.accent_color ?? "#047857",
            },
          })),
        }),
      })
    );

    await page.route("**/api/resumes/*", async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.pathname.includes("/publication")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ status: "ok", publication: null, shareAvailable: true }),
        });
      }
      const parts = url.pathname.split("/").filter(Boolean);
      const id = parts[parts.length - 1];
      const existing = store.get(id);
      if (!existing) {
        return route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ error: "Not found" }),
        });
      }
      if (req.method() === "PATCH") {
        const body = req.postDataJSON() as Partial<TailoredResume>;
        const nextContent = body.tailored_content ?? existing.tailored_content;
        const fresh = computeResumeAnalysis({
          resumeId: existing.id,
          resumeVersion: (existing.revision ?? 0) + 1,
          content: nextContent,
          templateId: body.template_id ?? existing.template_id,
          spacingMode: body.spacing_mode ?? existing.spacing_mode,
          jobDescription: existing.job_description,
          baselineContent: existing.analysis_source,
        });
        const nextRow: TailoredResume = {
          ...existing,
          title: body.title ?? existing.title,
          template_id: body.template_id ?? existing.template_id,
          spacing_mode: body.spacing_mode ?? existing.spacing_mode,
          diff_items: body.diff_items ?? existing.diff_items,
          tailored_content: attachAnalysisSnapshot(nextContent, fresh),
          ats_score_after: fresh.jobMatch?.score ?? fresh.atsCompatibility.score,
          revision: (existing.revision ?? 0) + 1,
          updated_at: new Date().toISOString(),
        };
        store.set(id, nextRow);
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ status: "ok", resume: nextRow }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", resume: existing }),
      });
    });

    // Sign in -> /dashboard (1440x900 Desktop Light)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/sign-in?next=%2Fdashboard", { waitUntil: "load" });
    await page.getByLabel("Email address").fill(EMAIL);
    await page.getByLabel("Password", { exact: true }).fill("TestPassword123!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.waitForURL(/\/dashboard/, { timeout: 25000 });
    await expect(page.getByText(`ATS compatibility ${bpoAnalysis.atsCompatibility.score}/100`).first()).toBeVisible({
      timeout: 15000,
    });
    await expect(page.getByText(`Job match ${bpoAnalysis.jobMatch!.score}/100`)).toBeVisible();
    await expect(page.getByText(`Resume quality ${baseAnalysis.resumeQuality.score}/100`)).toBeVisible();
    await assertNoHorizontalOverflow(page, "Dashboard 1440");
    await page.screenshot({ path: path.join(AFTER_DIR, "after-dashboard-desktop-light.png") });

    // Open Tailored BPO resume in Studio (Desktop 1440x900 Light & Dark)
    await page.goto(`/resumes/${RESUME_BPO_ID}`, { waitUntil: "load" });
    await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
    await page.waitForSelector('[data-rb-renderer="true"][data-rb-ready="true"]', { timeout: 15000 });

    const desktopFitLabel = await page
      .locator("text=/pages · A4|pages · US Letter/")
      .first()
      .textContent();
    expect(desktopFitLabel).toBeTruthy();

    await page.getByRole("button", { name: /^ATS/i }).first().click();
    await expect(page.getByRole("heading", { name: "ATS Compatibility" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Job Match" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Document Health" })).toBeVisible();
    // Exact agreement with Dashboard (+/- 0) and zero "Estimated job match" contradiction
    expect(await page.locator("body").textContent()).not.toContain("Estimated job match");
    await expect(
      page
        .locator("section[aria-label='ATS Compatibility and Resume Quality']")
        .getByText(`${bpoAnalysis.atsCompatibility.score}/100`)
        .first()
    ).toBeVisible();
    await expect(
      page
        .locator("section[aria-label='Job Match and Candidate Eligibility']")
        .getByText(`${bpoAnalysis.jobMatch!.score}/100`)
        .first()
    ).toBeVisible();
    await page.screenshot({ path: path.join(AFTER_DIR, "after-studio-ats-desktop-light.png") });

    // Toggle Dark mode cleanly & verify
    await page.getByRole("button", { name: /Account menu/i }).click();
    await page
      .getByRole("group", { name: "Account appearance preference" })
      .getByRole("button", { name: "Dark" })
      .click();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(AFTER_DIR, "after-studio-ats-desktop-dark.png") });
    await page.getByRole("button", { name: /Account menu/i }).click();
    await page
      .getByRole("group", { name: "Account appearance preference" })
      .getByRole("button", { name: "Light" })
      .click();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);

    // Responsive Matrix + Canonical Overflow Parity Check across Viewports
    const responsiveViewports = [
      { name: "mobile-320", width: 320, height: 568 },
      { name: "mobile-360", width: 360, height: 780 },
      { name: "mobile-390", width: 390, height: 844 },
      { name: "mobile-430", width: 430, height: 932 },
      { name: "tablet-768", width: 768, height: 1024 },
      { name: "tablet-1024", width: 1024, height: 768 },
      { name: "desktop-1280", width: 1280, height: 720 },
      { name: "desktop-1920", width: 1920, height: 1080 },
    ];

    for (const vp of responsiveViewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(250);
      await assertNoHorizontalOverflow(page, vp.name);

      if (vp.width < 1024) {
        const mobileNav = page.getByRole("navigation", { name: "Mobile Studio Navigation" });
        await expect(mobileNav).toBeVisible();
        const headerBox = await page.locator("header").first().boundingBox();
        expect(headerBox!.height).toBeLessThanOrEqual(72);

        const navBtns = mobileNav.locator("button");
        const count = await navBtns.count();
        expect(count).toBe(5);
        for (let i = 0; i < count; i++) {
          const box = await navBtns.nth(i).boundingBox();
          expect(box!.height, `${vp.name} nav button ${i} >= 44px`).toBeGreaterThanOrEqual(44);
        }

        // Verify Edit input >= 16px on mobile (< 640px)
        if (vp.width < 640) {
          await mobileNav.getByRole("button", { name: "Edit" }).click();
          const fontPx = await page.locator("#editor-workspace input").first().evaluate((el) =>
            Number.parseFloat(getComputedStyle(el).fontSize)
          );
          expect(fontPx, `${vp.name} input font >= 16px`).toBeGreaterThanOrEqual(16);
        }

        // Switch to Preview tab on mobile -> check EXACT SAME overflow line count as Desktop!
        await mobileNav.getByRole("button", { name: "Preview" }).click();
        await page.waitForTimeout(450);
        const mobileFitLabel = await page
          .locator("text=/pages · A4|pages · US Letter/")
          .first()
          .textContent();
        expect(mobileFitLabel).toBe(desktopFitLabel);

        if (vp.name === "mobile-390") {
          const studioScaleCheck = await page.evaluate(() => {
            const s = document.querySelector("[data-rb-renderer=true]");
            const v = document.querySelector(".resume-viewport");
            const l = document.querySelector(".resume-paper-layer");
            const transform = l ? getComputedStyle(l).transform : "";
            const match = transform.match(/matrix\(([^,]+),/);
            return {
              sw: s?.clientWidth ?? 0,
              vw: v?.getBoundingClientRect().width ?? 0,
              scale: match ? Number.parseFloat(match[1]) : 1,
            };
          });
          expect(studioScaleCheck.sw).toBeGreaterThan(300);
          expect(studioScaleCheck.vw).toBeLessThanOrEqual(studioScaleCheck.sw + 2);
          expect(studioScaleCheck.scale).toBeGreaterThan(0.35);
          expect(studioScaleCheck.scale).toBeLessThan(0.55);
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.waitForTimeout(150);
          await page.screenshot({ path: path.join(AFTER_DIR, "after-studio-preview-mobile-light.png") });
          // Verify Mobile Fullscreen Toggle & Exit Button
          await page.getByRole("button", { name: /Fullscreen preview/i }).click();
          await expect(page.getByRole("button", { name: "Exit fullscreen", exact: true })).toBeVisible();
          await page.getByRole("button", { name: "Exit fullscreen", exact: true }).click();
          await expect(mobileNav).toBeVisible();

          // Verify Zoom + & Page Stepper
          const prevZoom = await page.locator("span[title*='Current preview zoom']").textContent();
          await page.getByRole("button", { name: "Zoom in preview" }).click();
          const nextZoom = await page.locator("span[title*='Current preview zoom']").textContent();
          expect(nextZoom).not.toBe(prevZoom);
          await page.getByRole("button", { name: /Switch to Fit whole page|Switch to Fit page width/i }).or(page.locator("button:has-text('Fit page'), button:has-text('Fit width')")).first().click();

          await mobileNav.getByRole("button", { name: "Edit" }).click();
          await page.waitForTimeout(200);
          await page.screenshot({ path: path.join(AFTER_DIR, "after-studio-edit-mobile-light.png") });
          await mobileNav.getByRole("button", { name: "ATS" }).click();
          await page.waitForTimeout(200);
          await page.screenshot({ path: path.join(AFTER_DIR, "after-studio-ats-mobile-light.png") });

          // Capture Mobile 390px Dark Mode via mobile overflow menu & restore Light
          const mobileOverflow = page.locator("header button[aria-haspopup]").last();
          await mobileOverflow.click();
          await page.getByRole("button", { name: "Dark", exact: true }).click();
          await page.keyboard.press("Escape");
          await page.waitForTimeout(220);
          await page.screenshot({ path: path.join(AFTER_DIR, "after-studio-ats-mobile-dark.png") });
          await mobileOverflow.click();
          await page.getByRole("button", { name: "Light", exact: true }).click();
          await page.keyboard.press("Escape");
          await page.waitForTimeout(150);

          await mobileNav.getByRole("button", { name: "AI" }).click();
          await expect(page.getByText(/1 proposal\(s\)|Review & suggest edits/i).first()).toBeVisible();
          const navBoxAfterSwitch = await mobileNav.boundingBox();
          expect(Math.round(navBoxAfterSwitch!.y + navBoxAfterSwitch!.height)).toBeGreaterThanOrEqual(
            vp.height - 2
          );
          await page.waitForTimeout(150);
          await page.screenshot({ path: path.join(AFTER_DIR, "after-studio-ai-mobile-light.png") });
        }
      }
    }

    // Verify Vector Print-to-PDF Export Parity on clean 1-page Base Resume
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/resumes/${RESUME_BASE_ID}`, { waitUntil: "load" });
    await page.waitForSelector('[data-rb-renderer="true"][data-rb-ready="true"]', { timeout: 15000 });
    const renderedPages = await page.getAttribute('[data-rb-renderer="true"]', "data-rb-pages");
    expect(renderedPages).toBe("1");

    await page.emulateMedia({ media: "print" });
    const pdfBytes = await page.pdf({
      preferCSSPageSize: true,
      printBackground: true,
    });
    await page.emulateMedia({ media: "screen" });
    fs.writeFileSync(path.join(AFTER_DIR, "after-base-1page.pdf"), pdfBytes);

    const inspected = await inspectPdfBuffer(new Uint8Array(pdfBytes));
    expect(inspected.totalPages).toBe(1);
    expect(inspected.totalVisibleChars).toBeGreaterThan(200);
    expect(inspected.streamText.toLowerCase()).toContain("vinay kumar");
    expect(inspected.streamText).toContain("Software Engineering Intern");

    const validation = validateExtractedResumePdf(COMPACT_SINGLE_CONTENT, inspected, {
      templateId: "classic",
      expectedPaperSize: "a4",
    });
    expect(validation.isSelectableText).toBe(true);
    expect(validation.estimatedParsingCompatibility).toBeGreaterThanOrEqual(85);
    expect(validation.readingOrder.passed).toBe(true);

    // Edit content live in Studio -> autosave PATCH -> return to Dashboard & confirm live synced update
    await page.goto(`/resumes/${RESUME_BPO_ID}`, { waitUntil: "load" });
    await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
    await page.waitForSelector("#editor-workspace input", { timeout: 15000 });
    await page.getByLabel("Full name").fill("Vinay Kumar Updated");

    // Verify local IndexedDB offline/recovery cache captures draft immediately before server flush (T14)
    await expect
      .poll(
        () =>
          page.evaluate(
            ({ targetUid, targetResumeId }) =>
              new Promise<string | null>((resolve) => {
                const req = indexedDB.open("rb_workspace_drafts_v1");
                req.onerror = () => resolve(null);
                req.onsuccess = () => {
                  const db = req.result;
                  if (!db.objectStoreNames.contains("resume_drafts")) {
                    db.close();
                    return resolve(null);
                  }
                  const tx = db.transaction("resume_drafts", "readonly");
                  const allReq = tx.objectStore("resume_drafts").getAll();
                  allReq.onsuccess = () => {
                    const rows = (allReq.result ?? []) as Array<{
                      uid: string;
                      resumeId: string;
                      updatedAtMs?: number;
                      draft?: { tailored_content?: { contact?: { full_name?: string } } };
                    }>;
                    const match = rows
                      .filter((r) => r.uid === targetUid && r.resumeId === targetResumeId)
                      .sort((a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0))[0];
                    const name = match?.draft?.tailored_content?.contact?.full_name ?? null;
                    db.close();
                    resolve(name);
                  };
                  allReq.onerror = () => {
                    db.close();
                    resolve(null);
                  };
                };
              }),
            { targetUid: UID, targetResumeId: RESUME_BPO_ID }
          ),
        { timeout: 3000 }
      )
      .toBe("Vinay Kumar Updated");

    await page.waitForTimeout(1400);
    await expect(page.getByRole("status").filter({ hasText: /saved/i })).toBeVisible({
      timeout: 10000,
    });
    expect(store.get(RESUME_BPO_ID)?.tailored_content.contact.full_name).toBe("Vinay Kumar Updated");

    await page.goto("/dashboard", { waitUntil: "load" });
    await expect(page.getByText(`ATS compatibility ${bpoAnalysis.atsCompatibility.score}/100`).first()).toBeVisible({
      timeout: 15000,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(AFTER_DIR, "after-dashboard-mobile-light.png") });

    // Verify Sign Out wipes user-scoped IndexedDB draft cache cleanly (T17)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(
      (uid) =>
        new Promise<void>((resolve) => {
          const req = indexedDB.open("rb_workspace_drafts_v1");
          req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains("resume_drafts")) {
              const s = db.createObjectStore("resume_drafts", { keyPath: "key" });
              s.createIndex("by_uid", "uid", { unique: false });
            }
          };
          req.onerror = () => resolve();
          req.onsuccess = () => {
            const db = req.result;
            const tx = db.transaction("resume_drafts", "readwrite");
            tx.objectStore("resume_drafts").put({
              key: `${uid}:signout-verify`,
              uid,
              resumeId: "signout-verify",
              baseRevision: 1,
              dirty: true,
              payloadHash: "dirty",
              updatedAtMs: Date.now(),
              draft: {},
            });
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
          };
        }),
      UID
    );
    await page.getByRole("button", { name: /Account menu/i }).click();
    await page.getByRole("menuitem", { name: /Sign Out/i }).click();
    await page.waitForTimeout(500);
    const remainingKeys = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const req = indexedDB.open("rb_workspace_drafts_v1");
          req.onerror = () => resolve(0);
          req.onsuccess = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains("resume_drafts")) {
              db.close();
              return resolve(0);
            }
            const tx = db.transaction("resume_drafts", "readonly");
            const countReq = tx.objectStore("resume_drafts").count();
            countReq.onsuccess = () => {
              db.close();
              resolve(countReq.result);
            };
            countReq.onerror = () => {
              db.close();
              resolve(0);
            };
          };
        })
    );
    expect(remainingKeys).toBe(0);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
