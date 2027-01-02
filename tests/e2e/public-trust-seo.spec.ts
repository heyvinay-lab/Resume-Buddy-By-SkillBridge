import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR =
  "C:/Users/vinay/.gemini/antigravity/brain/0723d7f8-49f4-40d5-8a98-7983b3a41668/public-trust-seo";
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

const VIEWPORTS_14 = [
  320, 360, 375, 390, 412, 430, 768, 820, 1024, 1280, 1366, 1440, 1920, 2560,
] as const;

const INDEXABLE_ROUTES = [
  "/",
  "/how-it-works",
  "/about",
  "/privacy",
  "/terms",
  "/contact",
  "/preview",
  "/resume-examples",
  "/guides",
  "/guides/how-to-write-your-first-resume",
  "/guides/resume-without-work-experience",
  "/guides/ats-friendly-resume",
  "/guides/how-to-tailor-a-resume",
  "/guides/how-to-write-project-descriptions",
  "/guides/resume-vs-cv",
  "/guides/one-page-vs-two-page-resume",
  "/guides/how-to-check-resume-pdf",
  "/help",
] as const;

test.describe("Public Website Intelligence, SEO, AEO, GEO & Trust Audit", () => {
  test("verifies all public routes, 1 H1 per page, canonicals, JSON-LD, broken links, robots/sitemap/llms, and zero-AI interactive demo", async ({
    page,
    request,
    baseURL,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const unexpectedApiHits: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("request", (req) => {
      const url = new URL(req.url());
      if (url.pathname.startsWith("/api/")) {
        unexpectedApiHits.push(`${req.method()} ${url.pathname}`);
      }
    });

    // 1. Verify /templates permanent redirect, robots.txt, sitemap.xml, and llms.txt
    const templatesRes = await request.get("/templates", { maxRedirects: 0 });
    expect([307, 308]).toContain(templatesRes.status());
    expect(templatesRes.headers()["location"]).toContain("/preview");

    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    const robotsTxt = await robotsRes.text();
    expect(robotsTxt).toContain("Disallow: /dashboard");
    expect(robotsTxt).toContain("Disallow: /api/");
    expect(robotsTxt).toContain("OAI-SearchBot");
    expect(robotsTxt).toContain("Sitemap:");

    const sitemapRes = await request.get("/sitemap.xml");
    expect(sitemapRes.status()).toBe(200);
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain("/how-it-works");
    expect(sitemapXml).toContain("/guides/ats-friendly-resume");
    expect(sitemapXml).toContain("/resume-examples");
    expect(sitemapXml).not.toContain("/dashboard");

    const llmsRes = await request.get("/llms.txt");
    expect(llmsRes.status()).toBe(200);
    expect(await llmsRes.text()).toContain("Resume Buddy by SkillBridge");

    // 2. Visit every indexable public route cleanly & validate semantic SEO + internal links
    const internalLinksToCheck = new Set<string>();
    const origin = baseURL ?? "http://localhost:3000";

    for (const route of INDEXABLE_ROUTES) {
      const response = await page.goto(route, { waitUntil: "load" });
      expect(response?.status(), `${route} HTTP 200`).toBe(200);

      const seoAudit = await page.evaluate(() => {
        const h1s = [...document.querySelectorAll("h1")];
        const title = document.title.trim();
        const metaDesc =
          document.querySelector('meta[name="description"]')?.getAttribute("content")?.trim() ?? "";
        const canonical =
          document.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? "";
        const ldScripts = [...document.querySelectorAll('script[type="application/ld+json"]')];
        const parsedLd = ldScripts.map((s) => JSON.parse(s.textContent || "{}"));
        const links = [...document.querySelectorAll("a[href]")].map(
          (a) => a.getAttribute("href") ?? ""
        );
        return {
          h1Count: h1s.length,
          h1Text: h1s[0]?.textContent?.trim() ?? "",
          hasMain: Boolean(document.querySelector("main")),
          title,
          metaDesc,
          canonical,
          ldCount: ldScripts.length,
          parsedLd,
          links,
        };
      });

      expect(seoAudit.h1Count, `${route} exact H1 count`).toBe(1);
      expect(seoAudit.h1Text.length, `${route} non-empty H1`).toBeGreaterThan(3);
      expect(seoAudit.hasMain, `${route} has <main>`).toBe(true);
      expect(seoAudit.title.length, `${route} title`).toBeGreaterThan(10);
      expect(seoAudit.metaDesc.length, `${route} meta description`).toBeGreaterThan(40);
      expect(seoAudit.canonical, `${route} non-localhost canonical`).not.toContain("localhost");
      expect(seoAudit.canonical, `${route} canonical matches path`).toContain(
        route === "/" ? "https://" : route
      );
      expect(seoAudit.ldCount, `${route} JSON-LD present`).toBeGreaterThanOrEqual(1);

      for (const href of seoAudit.links) {
        if (href.startsWith("/") && !href.startsWith("/#") && !href.startsWith("/r/")) {
          internalLinksToCheck.add(href.split("#")[0]);
        }
      }
    }

    // 3. Verify every discovered internal link responds cleanly (< 400 after redirects)
    for (const linkPath of internalLinksToCheck) {
      const res = await request.get(new URL(linkPath, origin).href);
      expect(res.status(), `Internal link ${linkPath} HTTP status`).toBeLessThan(400);
    }

    // 4. Test interactive Homepage Tailoring Demo & capture desktop + mobile screenshots (Light & Dark)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "load" });
    await expect(
      page.getByRole("heading", { name: "Build a resume that fits the job.", level: 1 })
    ).toBeVisible();

    await page.getByRole("tab", { name: "Product Coordinator" }).click();
    await expect(page.getByText(/Junior Product Operations Coordinator/i)).toBeVisible();
    await page.getByRole("button", { name: /Accepted \(click to revert\)/i }).first().click();
    await expect(page.getByRole("button", { name: /Original kept \(click to accept\)/i })).toBeVisible();
    await page.locator("#how-it-works").scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "home-demo-desktop-1440-light.png") });

    // Measure basic Core Web Vitals on production build `/`
    const perfMetrics = await page.evaluate(
      () =>
        new Promise<{ lcpMs: number; cls: number; ttfbMs: number }>((resolve) => {
          let lcpMs = 0;
          let cls = 0;
          try {
            new PerformanceObserver((list) => {
              const entries = list.getEntries();
              const last = entries[entries.length - 1];
              if (last) lcpMs = last.startTime;
            }).observe({ type: "largest-contentful-paint", buffered: true });
            new PerformanceObserver((list) => {
              for (const entry of list.getEntries() as Array<PerformanceEntry & { hadRecentInput?: boolean; value?: number }>) {
                if (!entry.hadRecentInput && typeof entry.value === "number") {
                  cls += entry.value;
                }
              }
            }).observe({ type: "layout-shift", buffered: true });
          } catch {
            // Observer optional
          }
          const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
          setTimeout(() => {
            resolve({
              lcpMs: Math.round(lcpMs),
              cls: Math.round(cls * 10000) / 10000,
              ttfbMs: Math.round(nav ? nav.responseStart - nav.requestStart : 0),
            });
          }, 300);
        })
    );
    console.log("HOME_PERF_METRICS:", JSON.stringify(perfMetrics));
    expect(perfMetrics.cls).toBeLessThan(0.1);

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "home-desktop-1440-light.png") });

    await page.getByRole("radio", { name: "Dark" }).click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "home-desktop-1440-dark.png") });
    await page.getByRole("radio", { name: "Light" }).click();
    await page.waitForTimeout(200);

    await page.goto("/guides/ats-friendly-resume", { waitUntil: "load" });
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "guide-ats-desktop-1440-light.png") });

    await page.goto("/about", { waitUntil: "load" });
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "about-desktop-1440-light.png") });

    // 5. Responsive 14-viewport verification across key public routes
    for (const width of VIEWPORTS_14) {
      await page.setViewportSize({ width, height: 844 });
      for (const route of ["/", "/how-it-works", "/guides/ats-friendly-resume", "/resume-examples", "/about"]) {
        await page.goto(route, { waitUntil: "load" });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth
        );
        expect(overflow, `Overflow on ${route} at ${width}px`).toBe(false);
      }
    }

    // Mobile screenshots at 390px Light & Dark
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/", { waitUntil: "load" });
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "home-mobile-390-light.png") });
    await page.getByRole("radio", { name: "Dark" }).click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "home-mobile-390-dark.png") });
    await page.getByRole("radio", { name: "Light" }).click();

    await page.goto("/resume-examples", { waitUntil: "load" });
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "examples-mobile-390-light.png") });

    // Zero private/AI API requests should occur anywhere on public routes
    expect(unexpectedApiHits).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("renders full readable content on `/` and `/guides/ats-friendly-resume` cleanly when JavaScript is disabled", async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();

    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: "Build a resume that fits the job.", level: 1 })
    ).toBeVisible();
    await expect(
      page.getByText(/Built paginated Spring Boot REST endpoints/i).first()
    ).toBeVisible();
    await expect(page.getByText(/Frequently asked questions/i)).toBeVisible();

    await page.goto("/guides/ats-friendly-resume", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: /What Makes a Resume Truly ATS-Friendly/i, level: 1 })
    ).toBeVisible();
    await expect(page.getByText(/Direct answer/i)).toBeVisible();

    await context.close();
  });
});
