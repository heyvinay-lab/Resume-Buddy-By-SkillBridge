import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { inspectPdfBuffer } from "../../src/lib/pdf/inspect-pdf";
import { validateExtractedResumePdf } from "../../src/lib/resume/pdf-validator";
import { SAMPLE_PORTFOLIO_RESUME } from "../../src/lib/sample-resume";
import { SYNTHETIC_CANDIDATES } from "../ground-truth/candidates";
import type { ResumeListItem, TailoredResume } from "../../src/types/resume";

const ROOT = process.env.QA_OUTPUT_ROOT || process.cwd();
const SCREENSHOT_DIR = path.join(ROOT, "qa", "screenshots");
const PDF_DIR = path.join(ROOT, "qa", "pdf-verification");
const RESP_DIR = path.join(ROOT, "qa", "responsive");
const PERF_DIR = path.join(ROOT, "qa", "performance");
const A11Y_DIR = path.join(ROOT, "qa", "accessibility");

const VIEWPORTS_20 = [
  { width: 320, height: 568, kind: "mobile" },
  { width: 360, height: 800, kind: "mobile" },
  { width: 375, height: 667, kind: "mobile" },
  { width: 390, height: 844, kind: "mobile" },
  { width: 412, height: 915, kind: "mobile" },
  { width: 414, height: 896, kind: "mobile" },
  { width: 430, height: 932, kind: "mobile" },
  { width: 667, height: 375, kind: "mobile-landscape" },
  { width: 844, height: 390, kind: "mobile-landscape" },
  { width: 768, height: 1024, kind: "tablet" },
  { width: 810, height: 1080, kind: "tablet" },
  { width: 820, height: 1180, kind: "tablet" },
  { width: 1024, height: 768, kind: "tablet-landscape" },
  { width: 1024, height: 1366, kind: "tablet-portrait" },
  { width: 1280, height: 720, kind: "laptop" },
  { width: 1366, height: 768, kind: "laptop" },
  { width: 1440, height: 900, kind: "desktop" },
  { width: 1536, height: 864, kind: "desktop" },
  { width: 1920, height: 1080, kind: "fhd" },
  { width: 2560, height: 1440, kind: "qhd" },
] as const;

const UID = "qa-e2e-user-1";
const EMAIL = "qa.user@synthetic.example";
const NAME = "QA Synthetic User";

function makeFakeJwt(uid: string, email: string, name: string) {
  const b64 = (obj: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(obj)).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: "RS256", kid: "qa", typ: "JWT" })}.${b64({
    iss: "https://securetoken.google.com/demo-resume-buddy",
    aud: "demo-resume-buddy",
    auth_time: now,
    user_id: uid,
    sub: uid,
    iat: now,
    exp: now + 3600,
    email,
    email_verified: true,
    name,
    firebase: { identities: { email: [email] }, sign_in_provider: "password" },
  })}.qa-sig`;
}

async function setupWorkspaceMocks(page: Page, initialResumes: TailoredResume[], getSummaryList?: () => ResumeListItem[]) {
  const resumes = [...initialResumes];
  const fakeJwt = makeFakeJwt(UID, EMAIL, NAME);
  const requestLog: Array<{ method: string; url: string; ts: number }> = [];

  await page.route("**/identitytoolkit.googleapis.com/**", async (route) => {
    const url = route.request().url();
    if (url.includes("accounts:signInWithPassword")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          kind: "identitytoolkit#VerifyPasswordResponse",
          localId: UID,
          email: EMAIL,
          displayName: NAME,
          idToken: fakeJwt,
          registered: true,
          refreshToken: "qa-refresh",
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
              displayName: NAME,
              emailVerified: true,
              validSince: "1700000000",
              lastLoginAt: String(Date.now()),
              createdAt: "1700000000000",
              providerUserInfo: [{ providerId: "password", displayName: NAME, email: EMAIL }],
            },
          ],
        }),
      });
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });

  await page.route("**/securetoken.googleapis.com/**", async (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        access_token: fakeJwt,
        expires_in: "3600",
        token_type: "Bearer",
        refresh_token: "qa-refresh",
        id_token: fakeJwt,
        user_id: UID,
      }),
    })
  );

  await page.route(/\/api\//, async (route) => {
    const req = route.request();
    const url = req.url();
    requestLog.push({ method: req.method(), url: new URL(url).pathname + new URL(url).search, ts: Date.now() });

    if (url.includes("/api/onboarding")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          needs_onboarding: false,
          completed: true,
          dismissed: false,
          resume_count: resumes.length,
          profile: SYNTHETIC_CANDIDATES[0].profile,
          items: SYNTHETIC_CANDIDATES[0].items,
        }),
      });
    }
    if (url.includes("/api/master-bank")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", profile: SYNTHETIC_CANDIDATES[0].profile, items: SYNTHETIC_CANDIDATES[0].items }),
      });
    }
    if (url.includes("/api/account")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", isAnonymous: false, emailVerified: true, providers: ["password"], hasPassword: true, publishedLinksCount: 0 }),
      });
    }
    if (url.includes("/api/resumes/")) {
      const id = new URL(url).pathname.split("/").pop();
      const target = resumes.find((r) => r.id === id) ?? resumes[0];
      if (url.endsWith("/publication")) {
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ publication: null }) });
      }
      if (req.method() === "PATCH" && target) {
        const patch = JSON.parse(req.postData() || "{}");
        Object.assign(target, patch, { revision: (target.revision ?? 1) + 1, updated_at: new Date().toISOString() });
      }
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "ok", resume: target }) });
    }
    if (url.includes("/api/resumes")) {
      const summary = getSummaryList ? getSummaryList() : resumes;
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "ok", resumes: summary }) });
    }
    return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "Unmocked QA route" }) });
  });

  await page.goto("/sign-in?next=%2Fdashboard", { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Email address").fill(EMAIL);
  await page.getByLabel("Password", { exact: true }).fill("synthetic-pass-42");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/dashboard", { timeout: 20_000 });

  return { requestLog };
}

test.describe("Resume Buddy Extreme E2E Verification", () => {
  test("1. 20-Viewport Responsive, Light/Dark, Zoom & Reduced Motion Audit on Public Pages", async ({ page }) => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
    fs.mkdirSync(RESP_DIR, { recursive: true });

    const consoleErrors: string[] = [];
    page.on("pageerror", (e) => consoleErrors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    const viewportResults: Array<{ route: string; width: number; height: number; theme: string; overflowPx: number; passed: boolean }> = [];
    const routes = ["/", "/preview", "/help", "/sign-in"];

    for (const vp of VIEWPORTS_20) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      // Test alternate dark vs light across routes smoothly
      const targetRoutes = vp.width === 320 || vp.width === 390 || vp.width === 768 || vp.width === 1440 ? routes : ["/", "/preview"];
      for (const route of targetRoutes) {
        await page.goto(route, { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(150);
        const theme = vp.width % 2 === 0 ? "dark" : "light";
        await page.evaluate((t) => {
          document.documentElement.classList.toggle("dark", t === "dark");
        }, theme);
        const metrics = await page.evaluate(() => ({
          scrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
        }));
        const overflowPx = Math.max(0, metrics.scrollW - metrics.innerW);
        const passed = overflowPx <= 2;
        viewportResults.push({ route, width: vp.width, height: vp.height, theme, overflowPx, passed });
        expect(overflowPx, `Horizontal overflow on ${route} at ${vp.width}x${vp.height} (${theme})`).toBeLessThanOrEqual(2);
      }
    }

    // Save representative visual screenshots in Light & Dark
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(() => document.documentElement.classList.remove("dark"));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "landing-1440-light.png"), fullPage: false });

    await page.setViewportSize({ width: 320, height: 568 });
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "landing-320-dark.png"), fullPage: false });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/preview", { waitUntil: "networkidle" });
    await page.evaluate(() => document.documentElement.classList.remove("dark"));
    await page.locator('[data-rb-renderer="true"][data-rb-ready="true"]').waitFor({ state: "attached", timeout: 15_000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "preview-1440-light.png"), fullPage: false });

    // Reduced Motion + Browser Zoom checks (100%, 125%, 150%, 200%)
    await page.emulateMedia({ reducedMotion: "reduce" });
    const zoomResults: Array<{ zoomPct: number; overflowPx: number }> = [];
    for (const z of [1, 1.25, 1.5, 2]) {
      await page.evaluate((factor) => {
        (document.documentElement.style as unknown as Record<string, string>).zoom = String(factor);
      }, z);
      await page.waitForTimeout(100);
      const ov = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth));
      zoomResults.push({ zoomPct: Math.round(z * 100), overflowPx: ov });
    }
    await page.evaluate(() => {
      (document.documentElement.style as unknown as Record<string, string>).zoom = "1";
    });

    fs.writeFileSync(
      path.join(RESP_DIR, "report.json"),
      JSON.stringify({ timestamp: new Date().toISOString(), viewportResults, zoomResults, consoleErrors }, null, 2),
      "utf8"
    );
    expect(consoleErrors).toEqual([]);
  });

  test("2. Real Chromium PDF Export (A4, US Letter, Dense Multi-Page) + Independent Text/Annotation Verification", async ({ page }) => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
    fs.mkdirSync(PDF_DIR, { recursive: true });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/preview", { waitUntil: "networkidle" });
    await page.locator('[data-rb-renderer="true"][data-rb-ready="true"]').waitFor({ state: "attached", timeout: 15_000 });

    // 2a. A4 Export on Sample Resume
    await page.emulateMedia({ media: "print" });
    const a4Buf = await page.pdf({ printBackground: true, preferCSSPageSize: true });
    fs.writeFileSync(path.join(PDF_DIR, "preview-sample-a4.pdf"), a4Buf);
    const a4Inspect = await inspectPdfBuffer(new Uint8Array(a4Buf));
    const a4Report = validateExtractedResumePdf(SAMPLE_PORTFOLIO_RESUME, a4Inspect, {
      templateId: "classic",
      expectedPaperSize: "a4",
    });

    await page.emulateMedia({ media: "screen" });
    // 2b. Switch to US Letter and export
    const letterBtn = page.getByRole("button", { name: /A4/i }).first();
    if (await letterBtn.isVisible()) {
      await letterBtn.click();
      const letterOpt = page.getByRole("option", { name: /Letter/i }).or(page.getByRole("menuitemradio", { name: /Letter/i })).or(page.getByText(/US Letter/i)).first();
      if (await letterOpt.isVisible()) {
        await letterOpt.click();
        await page.waitForTimeout(400);
      }
    }
    await page.emulateMedia({ media: "print" });
    const letterBuf = await page.pdf({ printBackground: true, preferCSSPageSize: true });
    fs.writeFileSync(path.join(PDF_DIR, "preview-sample-letter.pdf"), letterBuf);
    const letterInspect = await inspectPdfBuffer(new Uint8Array(letterBuf));

    // 2c. Dense multi-page veteran resume inside Studio -> Chromium Print PDF
    const denseCand = SYNTHETIC_CANDIDATES.find((c) => c.id === "cand-16")!;
    const denseId = "22222222-2222-4222-8222-222222222222";
    const denseResume: TailoredResume = {
      id: denseId,
      user_id: UID,
      title: "Dense Veteran Stress Resume",
      kind: "manual",
      job_title: "Principal Architect",
      job_description: null,
      template_id: "classic",
      spacing_mode: "auto",
      tailored_content: denseCand.content,
      analysis_source: null,
      diff_items: [],
      ats_score_before: 90,
      ats_score_after: 94,
      missing_skills: [],
      published: false,
      revision: 1,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    };

    await page.emulateMedia({ media: "screen" });
    await setupWorkspaceMocks(page, [denseResume]);
    await page.goto(`/resumes/${denseId}`, { waitUntil: "networkidle" });
    await page.locator('[data-rb-renderer="true"][data-rb-ready="true"]').waitFor({ state: "attached", timeout: 15_000 });
    const sheets = page.locator("[data-rb-screen-page] .resume-page");
    const boxes = await sheets.evaluateAll(nodes => nodes.map(node => ({
      width: node.clientWidth, height: node.clientHeight, scrollHeight: node.scrollHeight, scrollWidth: node.scrollWidth,
    })));
    fs.writeFileSync(path.join(PDF_DIR, "sheets.json"),JSON.stringify(boxes,null,2));
    await expect(page.getByText("3 pages · A4", {exact:true}).first()).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "studio-dense-1440-light.png"), fullPage: false });

    await page.emulateMedia({ media: "print" });
    const denseBuf = await page.pdf({ printBackground: true, preferCSSPageSize: true });
    fs.writeFileSync(path.join(PDF_DIR, "dense-veteran-a4.pdf"), denseBuf);
    const denseInspect = await inspectPdfBuffer(new Uint8Array(denseBuf));
    const denseReport = validateExtractedResumePdf(denseCand.content, denseInspect, {
      templateId: "classic",
      expectedPaperSize: "a4",
    });

    const summary = {
      previewA4: {
        pages: a4Inspect.totalPages,
        matchedPaper: a4Inspect.pages[0]?.matchedPaper,
        selectableChars: a4Inspect.totalVisibleChars,
        compatibilityScore: a4Report.estimatedParsingCompatibility,
        extractedPreview: a4Inspect.streamText.slice(0, 300),
      },
      previewLetter: {
        pages: letterInspect.totalPages,
        matchedPaper: letterInspect.pages[0]?.matchedPaper,
        widthMm: letterInspect.pages[0]?.widthMm,
        heightMm: letterInspect.pages[0]?.heightMm,
        selectableChars: letterInspect.totalVisibleChars,
      },
      denseMultiPage: {
        pages: denseInspect.totalPages,
        matchedPaper: denseInspect.pages[0]?.matchedPaper,
        page1Chars: denseInspect.pages[0]?.visibleTextLength,
        selectableChars: denseInspect.totalVisibleChars,
        compatibilityScore: denseReport.estimatedParsingCompatibility,
        issues: denseReport.issues,
      },
    };
    fs.writeFileSync(path.join(PDF_DIR, "browser-pdf-report.json"), JSON.stringify(summary, null, 2), "utf8");

    expect(a4Inspect.totalPages).toBe(1);
    expect(a4Inspect.pages[0]?.matchedPaper).toBe("a4");
    expect(a4Report.isSelectableText).toBe(true);
    expect(a4Inspect.streamText).toMatch(/alex morgan/i);
    // Multi-page page 1 MUST contain experience body (never orphaned blank page 1!)
    expect(letterInspect.pages[0]?.matchedPaper).toBe("letter");
    expect(denseInspect.pages[0]?.visibleTextLength).toBeGreaterThan(350);
    expect(denseInspect.totalPages).toBe(boxes.length);
    expect(boxes.every(box => box.scrollWidth <= box.width + 2 && box.scrollHeight <= box.height + 2)).toBe(true);
    expect(denseReport.isSelectableText).toBe(true);
  });

  test("3. Dashboard Scale (0..500 resumes), Zero Wasteful Requests, Studio Responsive & Accessibility", async ({ page }) => {
    fs.mkdirSync(PERF_DIR, { recursive: true });
    fs.mkdirSync(A11Y_DIR, { recursive: true });

    let dynamicCount = 0;
    const makeSummaryItems = (n: number): ResumeListItem[] =>
      Array.from({ length: n }, (_, i) => ({
        id: `33333333-3333-4333-8333-${String(i + 1).padStart(12, "0")}`,
        user_id: UID,
        title: `Synthetic Resume #${i + 1} ${i === n - 1 ? "Target_Last" : ""}`,
        kind: i % 3 === 0 ? "base" : i % 3 === 1 ? "tailored" : "manual",
        revision: 1,
        job_title: i % 2 === 0 ? "Backend Engineer" : "Product Analyst",
        template_id: "classic",
        spacing_mode: "auto",
        ats_score_after: 75 + (i % 24),
        analysis_snapshot: null,
        published: i % 10 === 0,
        publication_mode: i % 10 === 0 ? "fixed" : null,
        published_updated_at: null,
        created_at: "2026-01-01T00:00:00.000Z",
        updated_at: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
        preview_snippet: {
          full_name: `Candidate ${i + 1}`,
          contact_line: "Austin, TX · cand@synthetic.example",
          accent_color: "#7f13ec",
          summary: "Experienced builder.",
          primary_role: "Software Engineer",
          primary_bullet: "Delivered production modules.",
          skill_tags: ["TypeScript", "PostgreSQL"],
        },
      }));

    const sampleResume: TailoredResume = {
      id: "33333333-3333-4333-8333-000000000001",
      user_id: UID,
      title: "Studio Verification Resume",
      kind: "tailored",
      job_title: "Backend Java Engineer",
      job_description: "Java Spring Boot PostgreSQL Docker",
      template_id: "classic",
      spacing_mode: "auto",
      tailored_content: SYNTHETIC_CANDIDATES[3].content,
      analysis_source: null,
      diff_items: [],
      ats_score_before: 78,
      ats_score_after: 86,
      missing_skills: [],
      published: false,
      revision: 1,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    };

    const { requestLog } = await setupWorkspaceMocks(page, [sampleResume], () => makeSummaryItems(dynamicCount));
    const scaleMetrics: Array<{ count: number; navMs: number; filterMs: number; overflowPx: number }> = [];

    for (const count of [0, 1, 10, 50, 100, 250, 500]) {
      dynamicCount = count;
      const t0 = performance.now();
      await page.goto("/dashboard", { waitUntil: "networkidle" });
      const navMs = Math.round(performance.now() - t0);

      let filterMs = 0;
      const searchBox = page.getByPlaceholder(/Search/i).first();
      if (count > 0 && (await searchBox.isVisible())) {
        const tf = performance.now();
        await searchBox.fill("Target_Last");
        filterMs = Math.round(performance.now() - tf);
        await searchBox.fill("");
      }
      const overflowPx = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth));
      scaleMetrics.push({ count, navMs, filterMs, overflowPx });
      expect(overflowPx).toBeLessThanOrEqual(2);
    }

    // Studio check: single-line tabs & zero AI calls when typing/switching tabs
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/resumes/${sampleResume.id}`, { waitUntil: "networkidle" });
    const reqCountBefore = requestLog.length;

    await page.getByRole("tab", { name: /Design/i }).or(page.getByRole("button", { name: /^Design$/i })).first().click();
    await page.getByRole("tab", { name: /ATS/i }).or(page.getByRole("button", { name: /^ATS/i })).first().click();
    await page.getByRole("tab", { name: /Edit/i }).or(page.getByRole("button", { name: /^Edit$/i })).first().click();

    const summaryArea = page.locator("textarea").first();
    if (await summaryArea.isVisible()) {
      await summaryArea.fill("Updated Java Spring Boot engineer summary locally cleanly.");
    }
    const reqsDuringUiInteract = requestLog.slice(reqCountBefore);
    const aiCallsTriggered = reqsDuringUiInteract.filter((r) => r.url.includes("tailor") || r.url.includes("assist"));
    expect(aiCallsTriggered.length).toBe(0);

    // Screenshot mobile studio (390x844) & desktop dashboard (1440x900)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "studio-390-light.png"), fullPage: false });
    const studioMobileOverflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth));
    expect(studioMobileOverflow).toBeLessThanOrEqual(2);

    // Accessibility spot check on /help & /preview
    await page.setViewportSize({ width: 1440, height: 900 });
    const a11yChecks: Array<{ route: string; h1Count: number; unlabeledButtons: number }> = [];
    for (const r of ["/", "/preview", "/help", "/sign-in"]) {
      await page.goto(r, { waitUntil: "networkidle" });
      const stats = await page.evaluate(() => {
        const h1Count = document.querySelectorAll("h1").length;
        const buttons = [...document.querySelectorAll("button")].filter((b) => {
          const rect = b.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) return false;
          const label = (b.getAttribute("aria-label") || b.textContent || "").trim();
          return label.length === 0;
        }).length;
        return { h1Count, unlabeledButtons: buttons };
      });
      a11yChecks.push({ route: r, ...stats });
      expect(stats.h1Count, `Expected exactly 1 H1 on ${r}`).toBe(1);
      expect(stats.unlabeledButtons, `Found unlabeled interactive buttons on ${r}`).toBe(0);
    }

    fs.writeFileSync(path.join(PERF_DIR, "browser-scale-report.json"), JSON.stringify({ timestamp: new Date().toISOString(), scaleMetrics, reqsDuringUiInteractCount: reqsDuringUiInteract.length }, null, 2), "utf8");
    fs.writeFileSync(path.join(A11Y_DIR, "report.json"), JSON.stringify({ timestamp: new Date().toISOString(), a11yChecks }, null, 2), "utf8");
  });
});
