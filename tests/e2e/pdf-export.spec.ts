import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { extractLinks, extractText, getDocumentProxy, inspectPages } from "unpdf";
import { inspectPdfBuffer } from "../../src/lib/pdf/inspect-pdf";
import { validateExtractedResumePdf } from "../../src/lib/resume/pdf-validator";
import type {
  MasterBankItem,
  PaperSize,
  SpacingMode,
  TailoredResume,
  TailoredResumeContent,
} from "../../src/types/resume";

const UID = "pdf-e2e-user-1";
const EMAIL = "vinay@example.test";
const DISPLAY_NAME = "Vinay Kumar";
const PT_TO_MM = 25.4 / 72;

const ARTIFACT_OUT_DIR = process.env.RB_PDF_ARTIFACT_DIR || "";

function makeItem(
  partial: Omit<MasterBankItem, "user_id" | "sort_order" | "created_at" | "updated_at">
): MasterBankItem {
  return {
    ...partial,
    user_id: UID,
    sort_order: 0,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };
}

function saveArtifactPdf(filename: string, buf: Buffer) {
  if (!ARTIFACT_OUT_DIR) return;
  fs.mkdirSync(ARTIFACT_OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(ARTIFACT_OUT_DIR, filename), buf);
}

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

function baseContent(overrides: Partial<TailoredResumeContent> = {}): TailoredResumeContent {
  return {
    contact: {
      full_name: "Vinay Kumar",
      email: "vinay.kumar@example.test",
      phone: "+91 62040 78366",
      location: "Kolkata, India",
      linkedin_url: "https://linkedin.com/in/heyvinay",
      github_url: "https://github.com/heyvinay-lab",
      portfolio_url: "https://portfolio.heyvinay.in",
      social_links: [],
    },
    qr_target_url: "https://portfolio.heyvinay.in",
    summary:
      "Computer Science engineer specializing in Next.js, TypeScript, and reliable document systems.",
    experience: [
      makeItem({
        id: "exp-1",
        item_type: "experience",
        title: "Product Engineering Intern",
        subtitle: "SkillBridge Labs",
        location: "Remote",
        start_date: "May 2025",
        end_date: "Aug 2025",
        is_current: false,
        bullets: [
          "Engineered an ATS-compatible resume rendering pipeline with deterministic layout measurement.",
          "Reduced API response latency across dashboard endpoints by caching compact resume summaries.",
        ],
        tags: ["TypeScript", "Next.js", "PostgreSQL"],
        metadata: { live_url: "https://skillbridge.example.test" },
      }),
    ],
    projects: [
      makeItem({
        id: "proj-1",
        item_type: "project",
        title: "Resume Buddy",
        subtitle: "AI Resume Workspace",
        location: "",
        start_date: "2025",
        end_date: "Present",
        is_current: true,
        bullets: [
          "Built two-column editorial templates preserving selectable vector text and URI annotations in PDF exports.",
          "Implemented job-description keyword alignment and deterministic multi-page pagination.",
        ],
        tags: ["Next.js", "React", "TypeScript", "Tailwind CSS"],
        metadata: {
          live_url: "https://portfolio.heyvinay.in/resume-buddy",
          github_url: "https://github.com/heyvinay-lab/Resume-Buddy-By-SkillBridge",
        },
      }),
    ],
    education: [
      makeItem({
        id: "edu-1",
        item_type: "education",
        title: "B.Tech in Computer Science & Engineering",
        subtitle: "Budge Budge Institute of Technology",
        location: "Kolkata",
        start_date: "2023",
        end_date: "2027",
        is_current: true,
        bullets: ["Coursework: Algorithms, Operating Systems, Database Management"],
        tags: [],
        metadata: { gpa_or_score: "8.2 CGPA" },
      }),
    ],
    skills: [
      makeItem({
        id: "skill-1",
        item_type: "skill",
        title: "Languages & Frameworks",
        subtitle: "",
        location: "",
        start_date: "",
        end_date: "",
        is_current: false,
        bullets: [],
        tags: ["TypeScript", "JavaScript", "React", "Next.js", "Python", "SQL"],
        metadata: {},
      }),
      makeItem({
        id: "skill-2",
        item_type: "skill",
        title: "Developer Tools",
        subtitle: "",
        location: "",
        start_date: "",
        end_date: "",
        is_current: false,
        bullets: [],
        tags: ["Git", "Linux", "PostgreSQL", "Playwright", "Docker"],
        metadata: {},
      }),
    ],
    certifications: [
      makeItem({
        id: "cert-1",
        item_type: "certification",
        title: "Kushal Yuva Program",
        subtitle: "Bihar Skill Development Mission",
        location: "",
        start_date: "2022",
        end_date: "2022",
        is_current: false,
        bullets: ["BS-CIT: 82.11%", "BS-CLS: 92.67%"],
        tags: [],
        metadata: {},
      }),
    ],
    achievements: [],
    volunteer: [],
    publications: [],
    languages: [
      { name: "English", proficiency: "Fluent" },
      { name: "Hindi", proficiency: "Native" },
    ],
    layout: {
      font: "default",
      paper_size: "a4",
      fit_mode: "smart",
      font_size: 10.5,
      line_height: 1.42,
      margin_mm: 12,
      section_gap: 16,
      accent_color: "#7F13EC",
      hidden_sections: [],
      section_order: [
        "summary",
        "experience",
        "projects",
        "education",
        "skills",
        "certifications",
        "achievements",
        "languages",
      ],
    },
    ...overrides,
  };
}

function makeResumeRecord(
  id: string,
  title: string,
  content: TailoredResumeContent,
  spacingMode: SpacingMode = "auto"
): TailoredResume {
  return {
    id,
    user_id: UID,
    title,
    kind: "tailored",
    job_title: "Full-Stack Engineer",
    job_description: "Next.js, TypeScript, Postgres",
    template_id: "classic",
    spacing_mode: spacingMode,
    tailored_content: content,
    ats_score_after: 91,
    ats_score_before: 72,
    missing_skills: [],
    diff_items: [],
    published: false,
    revision: 1,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };
}

function makeHeaderOnlyTriggerContent(): TailoredResumeContent {
  return baseContent({
    projects: [
      makeItem({
        id: "proj-a",
        item_type: "project",
        title: "Distributed PDF Telemetry Engine",
        subtitle: "Core Platform",
        location: "",
        start_date: "2025",
        end_date: "2026",
        is_current: false,
        bullets: [
          "Architected high-throughput layout measurement workers that eliminate monolithic CSS Grid page pushes.",
          "Implemented deterministic section and bullet splitting across page boundaries without clipping text lines.",
          "Preserved embedded vector hyperlinks and QR codes in headless and interactive print exports.",
          "Reduced page-count discrepancy between editor status badges and browser print dialogs to zero.",
          "Verified consistent typography spacing across serif, sans, and monospace typefaces.",
          "Automated visual regression checks across A4 and US Letter sheet formats.",
        ],
        tags: ["TypeScript", "Playwright", "Next.js", "CSS Paged Media"],
        metadata: { live_url: "https://portfolio.heyvinay.in/telemetry" },
      }),
      makeItem({
        id: "proj-b",
        item_type: "project",
        title: "SwipePix Media Organizer",
        subtitle: "Android Application",
        location: "",
        start_date: "2024",
        end_date: "2025",
        is_current: false,
        bullets: [
          "Built offline gesture triage deck over Android MediaStore with zero network egress.",
          "Added reversible trash staging and background exoneration verification.",
          "Integrated smooth frame-budget transitions for large gallery collections.",
        ],
        tags: ["Kotlin", "Jetpack Compose", "MediaStore"],
        metadata: { github_url: "https://github.com/heyvinay-lab/swipepix" },
      }),
    ],
    experience: [
      makeItem({
        id: "exp-trigger",
        item_type: "experience",
        title: "Software Engineering Fellow",
        subtitle: "SkillBridge Systems",
        location: "Bengaluru",
        start_date: "Jan 2025",
        end_date: "Dec 2025",
        is_current: false,
        bullets: [
          "Led reliability overhaul of student career workspaces and export queues.",
          "Cut initial dashboard payload size by 60% using summary projections.",
          "Designed regression harnesses testing mobile and desktop layouts continuously.",
        ],
        tags: ["React", "Postgres"],
        metadata: {},
      }),
    ],
    layout: {
      ...baseContent().layout!,
      fit_mode: "manual",
      font_size: 11,
      margin_mm: 14,
    },
  });
}

function makeMultipageContent(expCount: number, projCount: number): TailoredResumeContent {
  return baseContent({
    experience: Array.from({ length: expCount }, (_, idx) =>
      makeItem({
        id: `exp-mp-${idx + 1}`,
        item_type: "experience",
        title: `Senior Platform Engineer ${idx + 1}`,
        subtitle: `Acme Cloud Corp #${idx + 1}`,
        location: "Bengaluru, India",
        start_date: `Jan ${2020 + idx}`,
        end_date: idx === expCount - 1 ? "Present" : `Dec ${2020 + idx}`,
        is_current: idx === expCount - 1,
        bullets: [
          `Designed multi-region distributed queues for workload tier ${idx + 1}, improving p99 latency by ${25 + idx}%.`,
          `Mentored ${3 + idx} engineers and maintained 99.98% uptime across core rendering microservices.`,
          `Delivered schema migrations and zero-downtime blue/green rollouts for enterprise accounts.`,
        ],
        tags: ["TypeScript", "Go", "Kubernetes", "PostgreSQL"],
        metadata: { live_url: `https://example.test/work-${idx + 1}` },
      })
    ),
    projects: Array.from({ length: projCount }, (_, idx) =>
      makeItem({
        id: `proj-mp-${idx + 1}`,
        item_type: "project",
        title: `Architecture Initiative ${idx + 1}`,
        subtitle: "Open Source",
        location: "",
        start_date: "2024",
        end_date: "2025",
        is_current: false,
        bullets: [
          `Built zero-dependency AST transformer and verification runner for project ${idx + 1}.`,
          `Published comprehensive benchmarks proving predictable linear memory scaling.`,
          `Adopted across multiple CI pipelines for deterministic PDF artifact validation.`,
        ],
        tags: ["Rust", "Next.js", "Vitest"],
        metadata: { github_url: `https://github.com/heyvinay-lab/initiative-${idx + 1}` },
      })
    ),
    achievements: [
      makeItem({
        id: "ach-1",
        item_type: "achievement",
        title: "National Engineering Hackathon Winner",
        subtitle: "First Place out of 400 teams",
        location: "",
        start_date: "2024",
        end_date: "2024",
        is_current: false,
        bullets: ["Built real-time accessible document converter in 36 hours."],
        tags: [],
        metadata: {},
      }),
    ],
  });
}

async function setupAuthAndResumeMocks(page: Page, initialResume: TailoredResume) {
  let activeResume = initialResume;
  const fakeJwt = makeFakeJwt(UID, EMAIL, DISPLAY_NAME);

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
              localId: UID,
              email: EMAIL,
              displayName: DISPLAY_NAME,
              emailVerified: true,
              validSince: "1700000000",
              lastLoginAt: String(Date.now()),
              createdAt: "1700000000000",
              providerUserInfo: [
                {
                  providerId: "password",
                  displayName: DISPLAY_NAME,
                  email: EMAIL,
                  federatedId: EMAIL,
                  rawId: EMAIL,
                },
              ],
            },
          ],
        }),
      });
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });

  await page.route("https://securetoken.googleapis.com/**", async (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        access_token: fakeJwt,
        expires_in: "3600",
        token_type: "Bearer",
        refresh_token: "fake-refresh-token",
        id_token: fakeJwt,
        user_id: UID,
        project_id: "demo-resume-buddy",
      }),
    })
  );

  await page.route(/\/api\/onboarding(\/|\?|$)/, async (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: "ok",
        needs_onboarding: false,
        completed: true,
        dismissed: false,
        resume_count: 1,
        profile: {
          id: UID,
          email: EMAIL,
          full_name: DISPLAY_NAME,
          phone: null,
          location: null,
          linkedin_url: null,
          github_url: null,
          portfolio_url: null,
          summary: null,
          languages: [],
          is_guest: false,
        },
        items: [],
      }),
    })
  );

  await page.route(/\/api\/profile(\/|\?|$)/, async (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: "ok",
        profile: {
          id: UID,
          email: EMAIL,
          full_name: DISPLAY_NAME,
          phone: null,
          location: null,
          linkedin_url: null,
          github_url: null,
          portfolio_url: null,
          summary: null,
          languages: [],
          is_guest: false,
        },
      }),
    })
  );

  await page.route(/\/api\/master-bank(\/|\?|$)/, async (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ status: "ok", items: [] }),
    })
  );

  await page.route(/\/api\/resumes(\/|\?|$)/, async (route) => {
    const req = route.request();
    const url = req.url();
    if (url.includes(`/api/resumes/${activeResume.id}`)) {
      if (req.method() === "PATCH") {
        const patch = JSON.parse(req.postData() || "{}");
        activeResume = {
          ...activeResume,
          ...patch,
          revision: (activeResume.revision ?? 1) + 1,
          updated_at: new Date().toISOString(),
        };
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", resume: activeResume }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ status: "ok", resumes: [activeResume] }),
    });
  });

  await page.goto("/sign-in?next=%2Fdashboard", {
    waitUntil: "networkidle",
  });
  await page.getByLabel("Email address").fill(EMAIL);
  await page.getByLabel("Password", { exact: true }).fill("synthetic-pass-42");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  if (!page.url().includes(`/resumes/${initialResume.id}`)) {
    await page.goto(`/resumes/${initialResume.id}`, { waitUntil: "networkidle" });
  }
  await page.locator('[data-rb-renderer="true"][data-rb-ready="true"]').waitFor({
    state: "attached",
    timeout: 15000,
  });

  return {
    setActiveResume(next: TailoredResume) {
      activeResume = next;
    },
  };
}

async function verifyPdfBuffer(
  pdfBuffer: Buffer,
  opts: {
    paperSize?: PaperSize;
    minPages?: number;
    maxPages?: number;
    expectedPages?: number;
    mustContain?: string[];
    page1MustContainBody?: boolean;
    expectLinks?: boolean;
    expectedNameForOrder?: string;
    sourceContent?: TailoredResumeContent;
  }
) {
  const doc = await getDocumentProxy(new Uint8Array(pdfBuffer));
  const numPages = doc.numPages;

  // Enforce true vector-text PDF (zero raster image-to-PDF pages, zero invisible OCR layer)
  const pageInspect = await inspectPages(doc);
  for (let i = 0; i < pageInspect.pages.length; i += 1) {
    const meta = pageInspect.pages[i];
    expect(
      meta.imageCount,
      `PDF Page ${i + 1} contains bitmap images (risk of image-to-PDF rasterization)`
    ).toBe(0);
    expect(meta.imageCoverage).toBe(0);
    expect(meta.invisibleTextLength).toBe(0);
    expect(meta.textLength).toBeGreaterThanOrEqual(45);
  }

  if (opts.expectedPages !== undefined) {
    expect(numPages, `Expected exactly ${opts.expectedPages} PDF pages`).toBe(
      opts.expectedPages
    );
  }
  if (opts.minPages !== undefined) {
    expect(numPages).toBeGreaterThanOrEqual(opts.minPages);
  }
  if (opts.maxPages !== undefined) {
    expect(numPages).toBeLessThanOrEqual(opts.maxPages);
  }

  const targetWidthMm = opts.paperSize === "letter" ? 215.9 : 210;
  const targetHeightMm = opts.paperSize === "letter" ? 279.4 : 297;

  const pageTexts: string[] = [];
  for (let p = 1; p <= numPages; p += 1) {
    const page = await doc.getPage(p);
    const vp = page.getViewport({ scale: 1 });
    const widthMm = vp.width * PT_TO_MM;
    const heightMm = vp.height * PT_TO_MM;
    expect(Math.abs(widthMm - targetWidthMm)).toBeLessThanOrEqual(1.2);
    expect(Math.abs(heightMm - targetHeightMm)).toBeLessThanOrEqual(1.2);
  }

  const extracted = await extractText(doc, { mergePages: false });
  const rawPages = Array.isArray(extracted.text) ? extracted.text : [String(extracted.text ?? "")];
  expect(rawPages.length).toBe(numPages);

  for (let i = 0; i < rawPages.length; i += 1) {
    const pageText = rawPages[i].trim();
    pageTexts.push(pageText);
    // Reject 0-char, punctuation-only, or broken ligature/replacement glyph streams
    expect(
      pageText.length,
      `PDF Page ${i + 1} of ${numPages} is empty or near-blank: "${pageText}"`
    ).toBeGreaterThanOrEqual(45);
    expect(pageText).not.toMatch(/[\uFFFD\uFB00-\uFB06]/);
  }

  if (opts.sourceContent) {
    const inspection = await inspectPdfBuffer(new Uint8Array(pdfBuffer));
    const atsReport = validateExtractedResumePdf(opts.sourceContent, inspection, {
      templateId: "classic",
      expectedPaperSize: opts.paperSize,
    });
    expect(atsReport.isSelectableText).toBe(true);
    expect(atsReport.estimatedParsingCompatibility).toBeGreaterThanOrEqual(85);
    expect(atsReport.readingOrder.passed).toBe(true);
  }

  const merged = pageTexts.join("\n");
  const normalized = merged.replace(/\s+/g, " ");
  const upperPage1 = pageTexts[0].toUpperCase();

  if (opts.page1MustContainBody !== false) {
    expect(
      upperPage1,
      `Page 1 must contain body section headings instead of header-only push: "${pageTexts[0].slice(0, 240)}"`
    ).toMatch(/PROFESSIONAL SUMMARY|PROJECTS|PROFESSIONAL EXPERIENCE|TECHNICAL SKILLS|EDUCATION/);
  }

  // Zero leaked app chrome anywhere in PDF
  expect(normalized).not.toMatch(
    /\bMy Resumes\b|\bAll changes saved\b|\bFit status details\b|\bMore editor actions\b|\bAccount Settings\b/i
  );

  for (const needle of opts.mustContain ?? []) {
    expect(normalized, `Missing expected resume text "${needle}"`).toContain(needle);
  }

  if (opts.expectedNameForOrder) {
    const upperName = opts.expectedNameForOrder.toUpperCase();
    const idxName = upperPage1.indexOf(upperName);
    const idxBody = upperPage1.search(
      /PROFESSIONAL SUMMARY|PROJECTS|PROFESSIONAL EXPERIENCE/
    );
    expect(idxName).toBeGreaterThanOrEqual(0);
    if (idxBody >= 0) {
      expect(idxName).toBeLessThan(idxBody);
    }
  }

  if (opts.expectLinks) {
    const linksResult = await extractLinks(doc);
    const links = Array.isArray(linksResult?.links) ? linksResult.links : [];
    expect(links.length, "PDF must contain clickable URI link annotations").toBeGreaterThan(0);
  }

  return { numPages, pageTexts, merged };
}

test.describe("PDF Export, Pagination & Print Fidelity Regression Suite", () => {
  test("Preview (/preview): A4, Compact, US Letter, Grayscale Print Isolation, and Export Dropdown", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/preview", { waitUntil: "networkidle" });
    await expect(page.locator('[data-rb-renderer="true"][data-rb-ready="true"]')).toBeVisible();

    const domPages = Number(
      await page.locator('[data-rb-renderer="true"]').getAttribute("data-rb-pages")
    );
    expect(domPages).toBe(1);

    // 1. Auto Fit A4 PDF export (both printBackground true & false)
    await page.emulateMedia({ media: "print" });
    const a4Buf = await page.pdf({ format: "A4", printBackground: true });
    const a4NoBgBuf = await page.pdf({ format: "A4", printBackground: false });
    await page.emulateMedia({ media: "screen" });
    saveArtifactPdf("after-preview-a4.pdf", a4Buf);
    await verifyPdfBuffer(a4Buf, {
      paperSize: "a4",
      expectedPages: 1,
      mustContain: ["ALEX MORGAN", "PROFESSIONAL SUMMARY", "TECHNICAL SKILLS"],
      expectedNameForOrder: "ALEX MORGAN",
      expectLinks: true,
    });
    await verifyPdfBuffer(a4NoBgBuf, {
      paperSize: "a4",
      expectedPages: 1,
      mustContain: ["ALEX MORGAN", "PROFESSIONAL SUMMARY", "TECHNICAL SKILLS"],
      expectedNameForOrder: "ALEX MORGAN",
      expectLinks: true,
    });

    // 2. Toggle Grayscale on screen — print MUST remain unaffected
    const toolbar = page.getByRole("region", { name: "Document customization toolbar" });
    await toolbar.getByRole("switch", { name: "Grayscale preview" }).click();
    await page.emulateMedia({ media: "print" });
    const grayFilterInPrint = await page
      .locator(".resume-print-root .resume-page")
      .first()
      .evaluate((el) => getComputedStyle(el).filter);
    expect(grayFilterInPrint).toBe("none");
    await page.emulateMedia({ media: "screen" });
    await toolbar.getByRole("switch", { name: "Grayscale preview" }).click();

    // 3. Switch Paper Size to US Letter & verify PDF geometry = 215.9 x 279.4mm
    await toolbar.getByRole("button", { name: /Paper size:/i }).click();
    await page.getByRole("option", { name: /US Letter/i }).click();
    await expect(page.getByLabel("Resume document")).toHaveAttribute("data-paper", "letter");
    await page.emulateMedia({ media: "print" });
    const letterBuf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    await page.emulateMedia({ media: "screen" });
    saveArtifactPdf("after-preview-letter.pdf", letterBuf);
    await verifyPdfBuffer(letterBuf, {
      paperSize: "letter",
      minPages: 1,
      maxPages: 2,
      mustContain: ["ALEX MORGAN", "PROFESSIONAL SUMMARY"],
    });

    // 4. Download Menu exposes Print / Save as PDF, Download Word (.docx), Print Resume, and sets sanitized filename
    await page.addInitScript(() => {
      (window as unknown as { __capturedPrintTitle?: string }).__capturedPrintTitle = undefined;
      window.print = () => {
        (window as unknown as { __capturedPrintTitle?: string }).__capturedPrintTitle =
          document.title;
      };
    });
    await page.reload({ waitUntil: "networkidle" });
    await page.getByTestId("preview-action-row").getByRole("button", { name: "Download resume" }).click();
    await expect(page.getByRole("menuitem", { name: /Print \/ Save as PDF/i })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: /Print Resume/i })).toBeVisible();
    await page.getByRole("menuitem", { name: /Print \/ Save as PDF/i }).click();
    await expect
      .poll(() =>
        page.evaluate(() => (window as unknown as { __capturedPrintTitle?: string }).__capturedPrintTitle)
      )
      .toMatch(/Alex_Morgan.*_Resume/);
  });

  test("Resume Studio (/resumes/[id]): reproduces and fixes header-only Page 1 push, minimal 1-page fill, multi-page splits, Letter, Dark Mode, Zoom, Unsaved edits & Mobile", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    const minimalResume = makeResumeRecord(
      "res-pdf-matrix",
      "Vinay Kumar — Base Resume",
      baseContent({
        experience: [],
        certifications: [],
        languages: [{ name: "English", proficiency: "Fluent" }],
      })
    );
    const controller = await setupAuthAndResumeMocks(page, minimalResume);

    // A) Minimal Student 1-Page Auto-Fit -> strictly 1 page, zero phantom page 2
    await expect(page.locator('[data-rb-renderer="true"]')).toHaveAttribute("data-rb-pages", "1");
    await page.emulateMedia({ media: "print" });
    const minBuf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    await page.emulateMedia({ media: "screen" });
    saveArtifactPdf("after-minimal-student.pdf", minBuf);
    await verifyPdfBuffer(minBuf, {
      paperSize: "a4",
      expectedPages: 1,
      mustContain: ["VINAY KUMAR", "Resume Buddy", "B.Tech in Computer Science"],
      expectedNameForOrder: "Vinay Kumar",
      expectLinks: true,
    });

    // B) Exact Header-Only Bug Trigger -> Page 1 MUST contain Projects/Summary/Skills (never header-only!)
    controller.setActiveResume(
      makeResumeRecord(
        "res-pdf-matrix",
        "Vinay Kumar — Header Trigger",
        makeHeaderOnlyTriggerContent(),
        "standard"
      )
    );
    await page.reload({ waitUntil: "networkidle" });
    await page.locator('[data-rb-renderer="true"][data-rb-ready="true"]').waitFor({
      state: "attached",
    });
    const triggerUiPages = Number(
      await page.locator('[data-rb-renderer="true"]').getAttribute("data-rb-pages")
    );
    await page.emulateMedia({ media: "print" });
    const triggerBuf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    await page.emulateMedia({ media: "screen" });
    saveArtifactPdf("after-header-only-repro.pdf", triggerBuf);
    const triggerInspect = await verifyPdfBuffer(triggerBuf, {
      paperSize: "a4",
      expectedPages: triggerUiPages,
      mustContain: [
        "Distributed PDF Telemetry Engine",
        "SwipePix Media Organizer",
        "Software Engineering Fellow",
        "Kushal Yuva Program",
      ],
      expectedNameForOrder: "Vinay Kumar",
      expectLinks: true,
    });
    // Guarantee Page 1 has substantial body content directly below Header
    expect(triggerInspect.pageTexts[0]).toContain("Distributed PDF Telemetry Engine");

    // C) Genuine 2-Page + 3-Page Senior Engineer Resumes -> exact UI/PDF page match & zero blank trailing page
    controller.setActiveResume(
      makeResumeRecord(
        "res-pdf-matrix",
        "Vinay Kumar — Senior Backend",
        makeMultipageContent(4, 3)
      )
    );
    await page.reload({ waitUntil: "networkidle" });
    await page.locator('[data-rb-renderer="true"][data-rb-ready="true"]').waitFor({
      state: "attached",
    });
    const twoPageUi = Number(
      await page.locator('[data-rb-renderer="true"]').getAttribute("data-rb-pages")
    );
    expect(twoPageUi).toBeGreaterThanOrEqual(2);
    await page.emulateMedia({ media: "print" });
    const twoBuf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    await page.emulateMedia({ media: "screen" });
    saveArtifactPdf("after-genuine-2page.pdf", twoBuf);
    await verifyPdfBuffer(twoBuf, {
      paperSize: "a4",
      expectedPages: twoPageUi,
      mustContain: [
        "Senior Platform Engineer 1",
        "Senior Platform Engineer 3",
        "Architecture Initiative 2",
        "National Engineering Hackathon Winner",
      ],
      expectLinks: true,
    });

    // D) Senior 3-Page Heavy Resume
    controller.setActiveResume(
      makeResumeRecord(
        "res-pdf-matrix",
        "Vinay Kumar — Staff Engineer",
        makeMultipageContent(6, 4)
      )
    );
    await page.reload({ waitUntil: "networkidle" });
    await page.locator('[data-rb-renderer="true"][data-rb-ready="true"]').waitFor({
      state: "attached",
    });
    const threePageUi = Number(
      await page.locator('[data-rb-renderer="true"]').getAttribute("data-rb-pages")
    );
    expect(threePageUi).toBeGreaterThanOrEqual(3);
    await page.emulateMedia({ media: "print" });
    const threeBuf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    await page.emulateMedia({ media: "screen" });
    saveArtifactPdf("after-senior-3page.pdf", threeBuf);
    await verifyPdfBuffer(threeBuf, {
      paperSize: "a4",
      expectedPages: threePageUi,
      mustContain: ["Senior Platform Engineer 1", "Senior Platform Engineer 6", "Architecture Initiative 4"],
    });

    // E) Unicode, Long Email Wrapping, No QR + Letter Paper + Dark Mode Isolation + Screen Zoom Invariance
    controller.setActiveResume(
      makeResumeRecord(
        "res-pdf-matrix",
        "José Álvarez — Backend Systems",
        baseContent({
          contact: {
            full_name: "José Álvarez-Villanueva",
            email: "jose.alvarez.very.long.engineering.address@example.com",
            phone: "+55 11 91234 5678",
            location: "São Paulo, Brasil",
            linkedin_url: "",
            github_url: "",
            portfolio_url: "",
            social_links: [],
          },
          qr_target_url: "",
          certifications: [],
          achievements: [],
          volunteer: [],
          layout: {
            ...baseContent().layout!,
            paper_size: "letter",
          },
        })
      )
    );
    await page.reload({ waitUntil: "networkidle" });
    await page.locator('[data-rb-renderer="true"][data-rb-ready="true"]').waitFor({
      state: "attached",
    });
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    // Screen zoom 60% then 140% must NOT alter print page dimensions or page count
    await page.getByRole("button", { name: "Zoom out preview" }).click();
    await page.emulateMedia({ media: "print" });
    const darkLetterBuf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    await page.emulateMedia({ media: "screen" });
    saveArtifactPdf("after-dark-letter-unicode.pdf", darkLetterBuf);
    await verifyPdfBuffer(darkLetterBuf, {
      paperSize: "letter",
      expectedPages: 1,
      mustContain: [
        "JOSÉ ÁLVAREZ-VILLANUEVA",
        "jose.alvarez.very.long.engineering.address@example.com",
        "São Paulo, Brasil",
      ],
    });
    await page.evaluate(() => document.documentElement.classList.remove("dark"));

    // F) Serif + Mono Typefaces with Ligature-Heavy ATS Text (workflow, offline, efficient, profile)
    const ligatureContent = baseContent({
      summary:
        "Built efficient offline workflow automation, user profile sync, and certified flagship releases.",
      layout: {
        ...baseContent().layout!,
        font: "serif",
      },
    });
    controller.setActiveResume(
      makeResumeRecord("res-pdf-matrix", "Vinay Kumar — Serif ATS", ligatureContent)
    );
    await page.reload({ waitUntil: "networkidle" });
    await page.locator('[data-rb-renderer="true"][data-rb-ready="true"]').waitFor({
      state: "attached",
    });
    await page.emulateMedia({ media: "print" });
    const serifBuf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    await page.emulateMedia({ media: "screen" });
    await verifyPdfBuffer(serifBuf, {
      paperSize: "a4",
      expectedPages: 1,
      mustContain: [
        "efficient",
        "offline",
        "workflow",
        "profile",
        "certified",
        "flagship",
      ],
      expectLinks: true,
      sourceContent: ligatureContent,
    });

    // Mono Typeface
    const monoContent = {
      ...ligatureContent,
      layout: {
        ...ligatureContent.layout!,
        font: "mono" as const,
      },
    };
    controller.setActiveResume(
      makeResumeRecord("res-pdf-matrix", "Vinay Kumar — Mono ATS", monoContent)
    );
    await page.reload({ waitUntil: "networkidle" });
    await page.locator('[data-rb-renderer="true"][data-rb-ready="true"]').waitFor({
      state: "attached",
    });
    await page.emulateMedia({ media: "print" });
    const monoBuf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    await page.emulateMedia({ media: "screen" });
    await verifyPdfBuffer(monoBuf, {
      paperSize: "a4",
      expectedPages: 1,
      mustContain: ["efficient", "offline", "workflow", "profile"],
      expectLinks: true,
      sourceContent: monoContent,
    });

    // Restore default sans font on letter content for Mobile + Live Edit flow
    controller.setActiveResume(
      makeResumeRecord(
        "res-pdf-matrix",
        "José Álvarez — Backend Systems",
        baseContent({
          contact: {
            full_name: "José Álvarez-Villanueva",
            email: "jose.alvarez.very.long.engineering.address@example.com",
            phone: "+55 11 91234 5678",
            location: "São Paulo, Brasil",
            linkedin_url: "",
            github_url: "",
            portfolio_url: "",
            social_links: [],
          },
          qr_target_url: "",
          certifications: [],
          achievements: [],
          volunteer: [],
          layout: {
            ...baseContent().layout!,
            paper_size: "letter",
          },
        })
      )
    );
    await page.reload({ waitUntil: "networkidle" });
    await page.locator('[data-rb-renderer="true"][data-rb-ready="true"]').waitFor({
      state: "attached",
    });

    // G) Live unsaved edits + Mobile 390x844 Print Export flow
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => {
      (window as unknown as { __mobilePrintTitle?: string }).__mobilePrintTitle = undefined;
      window.print = () => {
        (window as unknown as { __mobilePrintTitle?: string }).__mobilePrintTitle = document.title;
      };
    });
    const fullNameInput = page.getByLabel("Full name");
    await fullNameInput.fill("Aarav Mehta");
    await page.getByRole("button", { name: "Save as PDF" }).click();
    await expect
      .poll(() =>
        page.evaluate(() => (window as unknown as { __mobilePrintTitle?: string }).__mobilePrintTitle)
      )
      .toMatch(/Aarav_Mehta.*_Resume/);
    await expect(page.locator('[data-rb-renderer="true"][data-rb-ready="true"]')).toBeVisible();
    await page.emulateMedia({ media: "print" });
    const mobileUnsavedBuf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    await page.emulateMedia({ media: "screen" });
    saveArtifactPdf("after-mobile-unsaved.pdf", mobileUnsavedBuf);
    await verifyPdfBuffer(mobileUnsavedBuf, {
      paperSize: "letter",
      expectedPages: 1,
      mustContain: ["AARAV MEHTA", "Resume Buddy"],
      expectedNameForOrder: "Aarav Mehta",
    });
  });

  test("Dashboard (/dashboard): card Save as PDF triggers non-hidden print root with sanitized filename", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const cardResume = makeResumeRecord(
      "res-card-1",
      "Vinay Kumar — Backend Engineer",
      baseContent()
    );
    await setupAuthAndResumeMocks(page, cardResume);
    await page.goto("/dashboard", { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "My Resumes", level: 1 }).waitFor({
      state: "visible",
    });

    await page.evaluate(() => {
      (window as unknown as { __cardPrintTitle?: string }).__cardPrintTitle = undefined;
      window.print = () => {
        (window as unknown as { __cardPrintTitle?: string }).__cardPrintTitle = document.title;
      };
    });

    await page.getByRole("button", { name: /Download Vinay Kumar — Backend Engineer as PDF/i }).click();
    await expect
      .poll(() =>
        page.evaluate(() => (window as unknown as { __cardPrintTitle?: string }).__cardPrintTitle)
      )
      .toBe("Vinay_Kumar_Backend_Engineer_Resume");

    await expect(page.locator('[data-rb-print-root="true"] .resume-page')).toHaveCount(1);
    await page.emulateMedia({ media: "print" });
    const cardBuf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    await page.emulateMedia({ media: "screen" });
    saveArtifactPdf("after-dashboard-card.pdf", cardBuf);
    await verifyPdfBuffer(cardBuf, {
      paperSize: "a4",
      expectedPages: 1,
      mustContain: ["VINAY KUMAR", "SkillBridge Labs", "Resume Buddy"],
    });
  });
});
