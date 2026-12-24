import { expect, test, type Page } from "@playwright/test";

const VIEWPORTS_ALL_15 = [
  { width: 320, height: 568, kind: "mobile" },
  { width: 360, height: 800, kind: "mobile" },
  { width: 375, height: 812, kind: "mobile" },
  { width: 390, height: 844, kind: "mobile" },
  { width: 412, height: 915, kind: "mobile" },
  { width: 430, height: 932, kind: "mobile" },
  { width: 768, height: 1024, kind: "tablet" },
  { width: 820, height: 1180, kind: "tablet" },
  { width: 1024, height: 768, kind: "tablet" },
  { width: 1280, height: 720, kind: "desktop" },
  { width: 1366, height: 768, kind: "desktop" },
  { width: 1440, height: 900, kind: "desktop" },
  { width: 1536, height: 864, kind: "desktop" },
  { width: 1920, height: 1080, kind: "desktop" },
  { width: 2560, height: 1440, kind: "desktop" },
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

function makeResumeFixture(
  id: string,
  title: string,
  kind: "base" | "tailored",
  published: boolean,
  atsScore: number,
  updatedOffsetHours: number
) {
  const uid = "synthetic-user-vinay";
  const updated = new Date(Date.now() - updatedOffsetHours * 3600 * 1000).toISOString();
  const created = new Date(Date.now() - 48 * 3600 * 1000).toISOString();
  return {
    id,
    user_id: uid,
    title,
    kind,
    revision: 2,
    job_title: kind === "tailored" ? "Product Manager" : "Base Career Profile",
    job_description: "TypeScript, Next.js, Product Engineering",
    published,
    template_id: "classic",
    spacing_mode: "auto",
    tailored_content: {
      contact: {
        full_name: "Vinay Kumar",
        email: "vinay@example.test",
        phone: "+91 62040 78366",
        location: "Kolkata, India",
        linkedin_url: "https://linkedin.com/in/heyvinay",
        github_url: "https://github.com/heyvinay-lab",
        portfolio_url: "https://portfolio.heyvinay.in",
        social_links: [],
      },
      qr_target_url: "https://portfolio.heyvinay.in",
      summary: "Computer Science engineer focused on resilient product workflows.",
      experience: [
        {
          id: `exp-${id}`,
          user_id: uid,
          item_type: "experience",
          title: "Product Engineering Intern",
          subtitle: "SkillBridge Labs",
          location: "Bengaluru, India",
          start_date: "Jan 2024",
          end_date: "Present",
          is_current: true,
          bullets: ["Shipped clean A4 PDF export workflows."],
          tags: ["TypeScript", "Next.js"],
          metadata: {},
          sort_order: 0,
          created_at: created,
          updated_at: updated,
        },
      ],
      projects: [],
      education: [],
      skills: [],
      certifications: [],
      achievements: [],
      languages: [],
      volunteer: [],
      publications: [],
      custom_sections: [],
    },
    diff_items: [],
    ats_score_before: 70,
    ats_score_after: atsScore,
    missing_skills: [],
    created_at: created,
    updated_at: updated,
  };
}

async function setupAuthenticatedDashboard(
  page: Page,
  options: {
    displayName?: string;
    resumes?: ReturnType<typeof makeResumeFixture>[];
  } = {}
) {
  const uid = "synthetic-user-vinay";
  const email = "vinay@example.test";
  const displayName = options.displayName ?? "Vinay Kumar";
  const resumes = options.resumes ?? [
    makeResumeFixture(
      "res-1",
      "Associate - Product Management — Recruit CRM",
      "tailored",
      true,
      93,
      2
    ),
    makeResumeFixture("res-2", "Software Engineer — Full-Stack", "tailored", false, 88, 24),
  ];
  const fakeJwt = makeFakeJwt(uid, email, displayName);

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
          displayName,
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
              displayName,
              emailVerified: true,
              validSince: "1700000000",
              lastLoginAt: String(Date.now()),
              createdAt: "1700000000000",
              providerUserInfo: [
                {
                  providerId: "password",
                  displayName,
                  email,
                  federatedId: email,
                  rawId: email,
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
        user_id: uid,
        project_id: "demo-resume-buddy",
      }),
    })
  );

  await page.route("**/api/onboarding*", async (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: "ok",
        needs_onboarding: false,
        completed: true,
        dismissed: false,
        resume_count: resumes.length,
        profile: {
          id: uid,
          email,
          full_name: displayName,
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

  await page.route("**/api/resumes*", async (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: "ok",
        resumes,
      }),
    })
  );

  await page.goto("/sign-in?next=%2Fdashboard", { waitUntil: "networkidle" });
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("synthetic-pass-42");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  await page.getByRole("heading", { name: "My Resumes", level: 1 }).waitFor({ state: "visible" });
}

test.describe("My Resumes Dashboard Layout Optimization", () => {
  test("desktop single-row header geometry, dark/light stability, filtering, searching, sorting, and /published + /preview preservation", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await setupAuthenticatedDashboard(page);
    await expect(page.getByText("Associate - Product Management — Recruit CRM")).toBeVisible();

    const measureDesktop = async () =>
      page.evaluate(() => {
        const box = (el: Element | null) => {
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return {
            x: r.x,
            y: r.y,
            width: r.width,
            height: r.height,
            right: r.right,
            bottom: r.bottom,
            midY: r.y + r.height / 2,
          };
        };
        const header = document.querySelector("header");
        const pageHeader = document.querySelector('[data-testid="dashboard-page-header"]');
        const h1 = document.querySelector("h1");
        const greeting = pageHeader?.querySelector("p") ?? null;
        const filterNav = document.querySelector('nav[aria-label="Filter resumes"]');
        const searchInput = document.querySelector('input[type="search"]');
        const sortSelect = document.querySelector('select[aria-label="Sort resumes"]');
        const cardGrid = document.querySelector('[data-testid="dashboard-card-grid"]');
        return {
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          header: box(header),
          pageHeader: box(pageHeader),
          h1: box(h1),
          leftBlock: box(pageHeader?.firstElementChild ?? null),
          greeting: box(greeting),
          filterNav: box(filterNav),
          searchInput: box(searchInput),
          sortSelect: box(sortSelect),
          cardGrid: box(cardGrid),
          greetingText: greeting?.textContent ?? "",
        };
      });

    const light = await measureDesktop();
    expect(light.scrollWidth).toBe(1440);
    expect(light.greetingText).toBe("Your base drafts, tailored versions, and shared links.");
    expect(light.header?.height).toBe(74);

    // Single horizontal row: Left block (H1+Greeting) < Center (Filters) < Right (Search < Sort)
    expect(light.leftBlock!.right).toBeLessThan(light.filterNav!.x);
    expect(light.filterNav!.right).toBeLessThan(light.searchInput!.x);
    expect(light.searchInput!.right).toBeLessThan(light.sortSelect!.x);

    // Vertical midline alignment across Filter Pill, Search, Sort, and Left block
    expect(Math.abs(light.filterNav!.midY - light.pageHeader!.midY)).toBeLessThanOrEqual(4);
    expect(Math.abs(light.searchInput!.midY - light.filterNav!.midY)).toBeLessThanOrEqual(4);
    expect(Math.abs(light.sortSelect!.midY - light.searchInput!.midY)).toBeLessThanOrEqual(4);

    // Card grid raised above the fold (significantly lower y than legacy 243px)
    expect(light.cardGrid!.y).toBeLessThanOrEqual(190);
    expect(light.cardGrid!.y - light.pageHeader!.bottom).toBeGreaterThanOrEqual(16);
    expect(light.cardGrid!.y - light.pageHeader!.bottom).toBeLessThanOrEqual(28);

    // Redundant corner floating theme widget stays hidden on signed-in dashboard; switch via Account Menu
    await expect(page.getByRole("radiogroup", { name: "Color theme" })).toHaveCount(0);
    const accountTrigger = page.getByRole("button", { name: /Account menu/i });
    await accountTrigger.click();
    const appearanceGroup = page.getByRole("group", { name: "Account appearance preference" });
    await appearanceGroup.getByRole("button", { name: "Dark" }).click();
    await page.waitForTimeout(200);
    await expect(page.locator("html")).toHaveClass(/dark/);
    const dark = await measureDesktop();
    expect(Math.abs(dark.cardGrid!.y - light.cardGrid!.y)).toBeLessThanOrEqual(2);
    await appearanceGroup.getByRole("button", { name: "Light" }).click();
    await page.keyboard.press("Escape");

    // Interactive search + focus preservation + Clear search button
    const searchInput = page.getByPlaceholder("Find a resume");
    await searchInput.focus();
    await searchInput.fill("Recruit");
    await expect(page.getByText("Associate - Product Management — Recruit CRM")).toBeVisible();
    await expect(page.getByText("Software Engineer — Full-Stack")).toHaveCount(0);
    await expect(searchInput).toBeFocused();

    // Resize across tablet & mobile without dropping focus
    await page.setViewportSize({ width: 768, height: 1024 });
    await expect(searchInput).toBeFocused();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(searchInput).toBeFocused();
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(searchInput).toBeFocused();

    await page.getByTestId("dashboard-page-header").getByRole("button", { name: "Clear search" }).click();
    await expect(searchInput).toHaveValue("");
    await expect(searchInput).toBeFocused();
    await expect(page.getByText("Software Engineer — Full-Stack")).toBeVisible();

    // Keyboard navigation moves cleanly across Filter Pill -> Search -> Sort
    await page.keyboard.press("Tab");
    await expect(page.getByLabel("Sort resumes")).toBeFocused();

    // Filter pill state transitions
    const filterNav = page.getByRole("navigation", { name: "Filter resumes" });
    await filterNav.getByRole("button", { name: /Base\s*0/ }).click();
    await expect(page.getByText("No base resumes yet")).toBeVisible();
    await filterNav.getByRole("button", { name: /All\s*2/ }).click();
    await expect(page.getByText("Associate - Product Management — Recruit CRM")).toBeVisible();

    // Sort interaction (A-Z vs ATS)
    await page.getByLabel("Sort resumes").selectOption("title");
    await expect(page.getByText("Associate - Product Management — Recruit CRM")).toBeVisible();

    // Published filter updates in-place URL cleanly without navigating to a standalone /published page
    await filterNav.getByRole("button", { name: /Published\s*1/ }).click();
    await page.waitForURL("**/dashboard?filter=published");
    await expect(page.getByRole("heading", { name: "My Resumes", level: 1 })).toBeVisible();
    await expect(page.locator("nav[aria-label='Breadcrumb']")).toHaveCount(0);
    await expect(
      page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("link", {
        name: "Published Resumes",
      })
    ).toHaveCount(0);

    // Templates /preview remains untouched and uses Templates nav label
    await page.goto("/preview", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Templates", level: 1 })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("responsive 15-viewport alignment, mobile 3-row order, tablet 2-row order, zero horizontal overflow", async ({
    page,
  }) => {
    await setupAuthenticatedDashboard(page);
    await expect(page.getByText("Associate - Product Management — Recruit CRM")).toBeVisible();

    for (const vp of VIEWPORTS_ALL_15) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(100);

      const layout = await page.evaluate(() => {
        const box = (el: Element | null) => {
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { x: r.x, y: r.y, right: r.right, bottom: r.bottom, midY: r.y + r.height / 2, width: r.width, height: r.height };
        };
        return {
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          h1: box(document.querySelector("h1")),
          leftBlock: box(document.querySelector('[data-testid="dashboard-page-header"]')?.firstElementChild ?? null),
          filterNav: box(document.querySelector('nav[aria-label="Filter resumes"]')),
          searchInput: box(document.querySelector('input[type="search"]')),
          sortSelect: box(document.querySelector('select[aria-label="Sort resumes"]')),
        };
      });

      expect(layout.scrollWidth, `No horizontal overflow at ${vp.width}x${vp.height}`).toBe(
        vp.width
      );

      if (vp.kind === "desktop") {
        // 1-row desktop layout
        expect(layout.leftBlock!.right, `Left < Center at ${vp.width}`).toBeLessThan(layout.filterNav!.x);
        expect(layout.filterNav!.right, `Center < Right at ${vp.width}`).toBeLessThan(
          layout.searchInput!.x
        );
        expect(
          Math.abs(layout.filterNav!.midY - layout.searchInput!.midY),
          `Single row vertical alignment at ${vp.width}`
        ).toBeLessThanOrEqual(4);
      } else if (vp.kind === "tablet") {
        // 2-row tablet layout: Row 1 Heading + Search/Sort, Row 2 Filter pill
        expect(layout.h1!.right, `Row 1 Left < Right at ${vp.width}`).toBeLessThan(
          layout.searchInput!.x
        );
        expect(
          Math.abs(layout.searchInput!.midY - layout.sortSelect!.midY),
          `Search & Sort aligned at ${vp.width}`
        ).toBeLessThanOrEqual(4);
        expect(layout.filterNav!.y, `Filter pill below Row 1 at ${vp.width}`).toBeGreaterThan(
          layout.searchInput!.bottom - 2
        );
      } else {
        // Mobile layout (UI-390-01): Heading -> full-width Search -> Sort (+ Select) -> Filter pill
        expect(layout.searchInput!.y, `Search below Heading at ${vp.width}`).toBeGreaterThan(
          layout.h1!.bottom
        );
        expect(layout.searchInput!.width, `Full-width Search at ${vp.width}`).toBeGreaterThanOrEqual(
          vp.width - 48
        );
        expect(layout.sortSelect!.y, `Sort below Search at ${vp.width}`).toBeGreaterThan(
          layout.searchInput!.bottom - 2
        );
        expect(layout.filterNav!.y, `Filter pill below Sort at ${vp.width}`).toBeGreaterThan(
          layout.sortSelect!.bottom - 2
        );
      }
    }
  });

  test("handles missing name fallback, long username truncation, 0 resumes, and 120 resumes with 3-digit counts", async ({
    browser,
  }) => {
    // Missing displayName + 0 resumes in an isolated context
    const ctx1 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page1 = await ctx1.newPage();
    await setupAuthenticatedDashboard(page1, { displayName: "", resumes: [] });
    const header = page1.getByTestId("dashboard-page-header");
    await expect(header).toContainText("Your base drafts, tailored versions, and shared links.");
    await expect(header).not.toContainText("vinay@example.test");
    await expect(
      page1.getByRole("navigation", { name: "Filter resumes" }).getByRole("button", { name: /All\s*0/ })
    ).toBeVisible();
    await expect(page1.getByRole("heading", { name: "Create your first resume" })).toBeVisible();
    await ctx1.close();

    // Long single-token username + 120 resumes in a fresh context
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await ctx2.newPage();
    const manyResumes = Array.from({ length: 120 }, (_, i) =>
      makeResumeFixture(
        `res-${i + 1}`,
        `Target Role ${i + 1}`,
        i < 10 ? "base" : "tailored",
        i >= 110,
        85,
        i + 1
      )
    );
    await setupAuthenticatedDashboard(page, {
      displayName: "BartholomewMaximilianVonFeatherstone",
      resumes: manyResumes,
    });

    await expect(page.getByRole("navigation", { name: "Filter resumes" })).toContainText("120");
    const desktopOverlap = await page.evaluate(() => {
      const pageHeader = document.querySelector('[data-testid="dashboard-page-header"]')!;
      const leftBlock = pageHeader.firstElementChild!.getBoundingClientRect();
      const filters = document.querySelector('nav[aria-label="Filter resumes"]')!.getBoundingClientRect();
      const search = document.querySelector('input[type="search"]')!.getBoundingClientRect();
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        leftToFilters: filters.x - leftBlock.right,
        filtersToSearch: search.x - filters.right,
      };
    });
    expect(desktopOverlap.scrollWidth).toBe(1280);
    expect(desktopOverlap.leftToFilters).toBeGreaterThan(0);
    expect(desktopOverlap.filtersToSearch).toBeGreaterThan(0);

    // Narrow 320px mobile with 3-digit counts never causes page horizontal overflow
    await page.setViewportSize({ width: 320, height: 568 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await ctx2.close();
  });
});
