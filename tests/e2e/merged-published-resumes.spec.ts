import { expect, test, type Page } from "@playwright/test";

const VIEWPORTS_MATRIX = [
  { width: 320, height: 568, kind: "mobile" },
  { width: 375, height: 812, kind: "mobile" },
  { width: 390, height: 844, kind: "mobile" },
  { width: 430, height: 932, kind: "mobile" },
  { width: 768, height: 1024, kind: "tablet" },
  { width: 1024, height: 768, kind: "tablet" },
  { width: 1280, height: 720, kind: "desktop" },
  { width: 1366, height: 768, kind: "desktop" },
  { width: 1440, height: 900, kind: "desktop" },
  { width: 1920, height: 1080, kind: "desktop" },
] as const;

type PublicationState = {
  slug: string;
  published: boolean;
  settings: {
    mode: "fixed" | "live";
    contacts: Array<
      | "full_name"
      | "email"
      | "phone"
      | "location"
      | "linkedin_url"
      | "github_url"
      | "portfolio_url"
      | "social_links"
    >;
    pdf: boolean;
    index: boolean;
  };
  updated_at: string;
};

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

function makeResume(
  id: string,
  title: string,
  kind: "base" | "tailored",
  published: boolean,
  publicationMode: "fixed" | "live" | null,
  atsScore: number,
  updatedOffsetHours: number
) {
  const uid = "synthetic-user-vinay";
  const nowIso = new Date(Date.now() - updatedOffsetHours * 3600 * 1000).toISOString();
  return {
    id,
    user_id: uid,
    title,
    kind,
    revision: 2,
    job_title: kind === "tailored" ? title.split("—")[0]?.trim() || "Engineer" : "Base Career Profile",
    job_description: "TypeScript, Next.js, Product Engineering",
    published,
    publication_mode: published ? publicationMode : null,
    published_updated_at: published ? nowIso : null,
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
          created_at: nowIso,
          updated_at: nowIso,
        },
      ],
      projects: [],
      education: [],
      skills: [
        {
          id: `sk-${id}`,
          user_id: uid,
          item_type: "skill",
          title: "Core Stack",
          subtitle: null,
          location: null,
          start_date: null,
          end_date: null,
          is_current: false,
          bullets: [],
          tags: ["TypeScript", "Next.js", "PostgreSQL"],
          metadata: {},
          sort_order: 0,
          created_at: nowIso,
          updated_at: nowIso,
        },
      ],
      certifications: [],
      achievements: [],
      languages: [{ name: "English", proficiency: "Fluent" }],
      volunteer: [],
      publications: [],
      custom_sections: [],
    },
    diff_items: [],
    ats_score_before: 70,
    ats_score_after: atsScore,
    missing_skills: [],
    created_at: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
    updated_at: nowIso,
  };
}

async function setupUnifiedDashboardApp(page: Page) {
  const uid = "synthetic-user-vinay";
  const email = "vinay@example.test";
  const displayName = "Vinay Kumar";
  const fakeJwt = makeFakeJwt(uid, email, displayName);

  const resumes = [
    makeResume("res-base-pub", "Vinay Base CV", "base", true, "live", 95, 1),
    makeResume("res-tailor-pub", "Product Engineer — Linear", "tailored", true, "fixed", 92, 4),
    makeResume("res-tailor-draft", "Staff Frontend — Vercel", "tailored", false, null, 89, 24),
  ];

  const publications: Record<string, PublicationState> = {
    "res-base-pub": {
      slug: "vinay-base-cv",
      published: true,
      settings: {
        mode: "live",
        contacts: ["full_name", "email", "location", "linkedin_url", "github_url", "portfolio_url"],
        pdf: true,
        index: false,
      },
      updated_at: resumes[0].updated_at,
    },
    "res-tailor-pub": {
      slug: "vinay-linear-pm",
      published: true,
      settings: {
        mode: "fixed",
        contacts: ["full_name", "email", "location", "linkedin_url"],
        pdf: true,
        index: false,
      },
      updated_at: resumes[1].updated_at,
    },
  };

  const state = {
    failNextUnpublish: false,
    failNextRotate: false,
    publicationFetchCounts: {} as Record<string, number>,
    rotationCounter: 1,
  };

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

  await page.route("**/api/resumes/*/publication", async (route) => {
    const reqUrl = new URL(route.request().url());
    const segments = reqUrl.pathname.split("/").filter(Boolean);
    const resumeId = segments[segments.length - 2] ?? "";
    const resume = resumes.find((item) => item.id === resumeId);
    if (!resume) {
      return route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ error: "Resume not found" }),
      });
    }

    if (route.request().method() === "GET") {
      state.publicationFetchCounts[resumeId] = (state.publicationFetchCounts[resumeId] ?? 0) + 1;
      const pub = publications[resumeId] ?? null;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", publication: pub }),
      });
    }

    if (route.request().method() === "PUT") {
      const payload = JSON.parse(route.request().postData() ?? "{}") as {
        action?: string;
        settings?: Partial<PublicationState["settings"]>;
      };
      const action = payload.action;

      if (action === "unpublish") {
        if (state.failNextUnpublish) {
          state.failNextUnpublish = false;
          return route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ error: "Database temporarily unavailable" }),
          });
        }
        const current = publications[resumeId];
        if (current) {
          current.published = false;
          current.updated_at = new Date().toISOString();
        }
        resume.published = false;
        resume.publication_mode = null;
        resume.published_updated_at = null;
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ status: "ok", publication: current ?? null }),
        });
      }

      if (action === "revoke") {
        delete publications[resumeId];
        resume.published = false;
        resume.publication_mode = null;
        resume.published_updated_at = null;
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ status: "ok", publication: null }),
        });
      }

      const existing = publications[resumeId] ?? {
        slug: `${resumeId}-slug`,
        published: true,
        settings: {
          mode: "fixed" as const,
          contacts: ["full_name"] as PublicationState["settings"]["contacts"],
          pdf: false,
          index: false,
        },
        updated_at: new Date().toISOString(),
      };

      const nextSettings = {
        ...existing.settings,
        ...(payload.settings ?? {}),
      };
      const nextSlug =
        action === "rotate"
          ? `${resumeId}-rot-${state.rotationCounter++}`
          : existing.slug;
      const nextPublished = action === "publish" ? true : existing.published;
      const updatedAt = new Date().toISOString();

      publications[resumeId] = {
        slug: nextSlug,
        published: nextPublished,
        settings: nextSettings,
        updated_at: updatedAt,
      };
      resume.published = nextPublished;
      resume.publication_mode = nextPublished ? nextSettings.mode : null;
      resume.published_updated_at = nextPublished ? updatedAt : null;

      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", publication: publications[resumeId] }),
      });
    }

    return route.fallback();
  });

  await page.route("**/api/resumes*", async (route) => {
    const reqUrl = new URL(route.request().url());
    if (reqUrl.pathname === "/api/resumes" && route.request().method() === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", resumes }),
      });
    }
    return route.fallback();
  });

  await page.context().route("**/r/**", async (route) => {
    const reqUrl = new URL(route.request().url());
    const slug = reqUrl.pathname.replace(/^\/r\//, "");
    const match = Object.values(publications).find((pub) => pub.slug === slug && pub.published);
    if (!match) {
      return route.fulfill({
        status: 404,
        contentType: "text/html",
        body: "<html><body><h1>Resume unavailable</h1></body></html>",
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "text/html",
      body: `<html><body><main><h1>Vinay Kumar</h1><p>Public Resume: ${slug}</p></main></body></html>`,
    });
  });

  await page.goto("/sign-in?next=%2Fdashboard", { waitUntil: "networkidle" });
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("synthetic-pass-42");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  await page.getByRole("heading", { name: "My Resumes", level: 1 }).waitFor({ state: "visible" });

  return { state, resumes, publications };
}

test.describe("Merged Published Resumes inside My Resumes", () => {
  test("consolidates navigation, enforces URL/history state, supports Base+Published & Tailored+Published counts, and redirects /published", async ({
    page,
    request,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    const { state } = await setupUnifiedDashboardApp(page);

    // Zero upfront per-card /publication fetches on initial dashboard load
    expect(Object.keys(state.publicationFetchCounts)).toHaveLength(0);

    // Desktop workspace nav: strictly My Resumes, Career Profile, Templates
    const desktopNav = page.getByRole("navigation", { name: "Workspace navigation" });
    await expect(desktopNav.getByRole("link")).toHaveCount(3);
    await expect(desktopNav.getByRole("link", { name: "My Resumes" })).toHaveAttribute(
      "aria-current",
      "page"
    );
    await expect(desktopNav.getByRole("link", { name: "Career Profile" })).toBeVisible();
    await expect(desktopNav.getByRole("link", { name: "Templates" })).toBeVisible();
    await expect(desktopNav.getByRole("link", { name: "Published Resumes" })).toHaveCount(0);
    await expect(page.locator('a[href="/published"]')).toHaveCount(0);

    // Independent filter counts: Base+Published & Tailored+Published both accurate
    const filterNav = page.getByRole("navigation", { name: "Filter resumes" });
    await expect(filterNav.getByRole("button", { name: /All\s*3/ })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await expect(filterNav.getByRole("button", { name: /Base\s*1/ })).toBeVisible();
    await expect(filterNav.getByRole("button", { name: /Tailored\s*2/ })).toBeVisible();
    await expect(filterNav.getByRole("button", { name: /Published\s*2/ })).toBeVisible();

    // Mobile drawer navigation also contains zero Published Resumes entry
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Open workspace navigation" }).click();
    const mobileNav = page.getByRole("navigation", { name: "Mobile workspace navigation" });
    await expect(mobileNav.getByRole("link")).toHaveCount(3);
    await expect(mobileNav.getByRole("link", { name: "Templates" })).toBeVisible();
    await expect(mobileNav.getByRole("link", { name: "Published Resumes" })).toHaveCount(0);
    await page.getByRole("button", { name: "Close Workspace navigation" }).click();
    await page.setViewportSize({ width: 1440, height: 900 });

    // Switch to Published in-place
    await filterNav.getByRole("button", { name: /Published\s*2/ }).click();
    await page.waitForURL("**/dashboard?filter=published");
    await expect(filterNav.getByRole("button", { name: /Published\s*2/ })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await expect(desktopNav.getByRole("link", { name: "My Resumes" })).toHaveAttribute(
      "aria-current",
      "page"
    );
    await expect(page.getByText("Vinay Base CV")).toBeVisible();
    await expect(page.getByText("Product Engineer — Linear")).toBeVisible();
    await expect(page.getByText("Staff Frontend — Vercel")).toHaveCount(0);
    await expect(page.getByText("Tailor for a new job")).toHaveCount(0);

    // Search + Sort inside Published keeps filter & focus, and search empty state clears cleanly
    const searchInput = page.getByPlaceholder("Find a resume");
    await searchInput.click();
    await searchInput.fill("Linear");
    await expect(searchInput).toBeFocused();
    await expect(page.getByText("Product Engineer — Linear")).toBeVisible();
    await expect(page.getByText("Vinay Base CV")).toHaveCount(0);

    await searchInput.fill("no-such-role-xyz");
    await expect(page.getByText("No matching resumes")).toBeVisible();
    await page.getByRole("button", { name: "Clear search" }).last().click();
    await expect(page.getByText("Vinay Base CV")).toBeVisible();
    await expect(page.getByText("Product Engineer — Linear")).toBeVisible();

    await page.getByLabel("Sort resumes").selectOption("title");
    await expect(page).toHaveURL(/\/dashboard\?filter=published$/);

    // Reload preserves ?filter=published
    await page.reload({ waitUntil: "networkidle" });
    await expect(filterNav.getByRole("button", { name: /Published\s*2/ })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await expect(page.getByText("Vinay Base CV")).toBeVisible();

    // Base filter shows the Base+Published resume cleanly without duplicates
    await filterNav.getByRole("button", { name: /Base\s*1/ }).click();
    await page.waitForURL("**/dashboard?filter=base");
    await expect(page.getByText("Vinay Base CV")).toBeVisible();
    await expect(page.getByText("Product Engineer — Linear")).toHaveCount(0);

    // Browser Back/Forward popstate works
    await page.goBack();
    await expect(page).toHaveURL(/\/dashboard\?filter=published$/);
    await expect(filterNav.getByRole("button", { name: /Published\s*2/ })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await page.goForward();
    await expect(page).toHaveURL(/\/dashboard\?filter=base$/);

    // Unknown ?filter= falls back gracefully to All
    await page.goto("/dashboard?filter=invalid-value", { waitUntil: "networkidle" });
    await expect(filterNav.getByRole("button", { name: /All\s*3/ })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    // Legacy /published server redirect -> /dashboard?filter=published
    const redirectRes = await request.get("/published", { maxRedirects: 0 });
    expect([307, 308]).toContain(redirectRes.status());
    expect(redirectRes.headers()["location"]).toContain("/dashboard?filter=published");

    await page.goto("/published", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/dashboard\?filter=published$/);
    await expect(filterNav.getByRole("button", { name: /Published\s*2/ })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    expect(errors).toEqual([]);
  });

  test("manages sharing modal, clipboard failure fallback, card menu actions, unpublish error recovery, and empty Published state", async ({
    page,
    context,
  }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    const { state } = await setupUnifiedDashboardApp(page);
    const filterNav = page.getByRole("navigation", { name: "Filter resumes" });

    // Switch to Published view
    await filterNav.getByRole("button", { name: /Published\s*2/ }).click();
    await page.waitForURL("**/dashboard?filter=published");

    // Verify Published badge tooltip & zero exposed token on card before click
    const linearCard = page.locator("article", { hasText: "Product Engineer — Linear" }).first();
    const publishedBadge = page.getByRole("button", {
      name: /manage sharing for Product Engineer — Linear/i,
    });
    await expect(publishedBadge).toHaveAttribute(
      "title",
      "This resume has an active public sharing link."
    );
    expect(await linearCard.innerHTML()).not.toContain("vinay-linear-pm");

    // Open ManageSharingDialog via Published badge (lazy fetch of publication only for this card)
    await publishedBadge.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Published · Fixed version")).toBeVisible();
    expect(state.publicationFetchCounts["res-tailor-pub"]).toBe(1);

    // Switch Fixed -> Live version and persist via "Publish latest version"
    await dialog.getByRole("button", { name: /Live version/i }).click();
    await dialog.getByRole("button", { name: "Publish latest version" }).click();
    await expect(dialog.getByText("Published · Live version")).toBeVisible();

    // Regenerate link confirmation prompt shows before executing
    await dialog.getByRole("button", { name: "Regenerate link" }).click();
    await expect(dialog.getByRole("button", { name: "Confirm regeneration" })).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();

    // Force clipboard failure inside ManageSharingDialog -> manual copy fallback appears
    await page.evaluate(() => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async () => {
            throw new Error("Clipboard permission denied");
          },
        },
      });
    });
    await dialog.getByRole("button", { name: /Copy Link/i }).click();
    await expect(
      dialog.getByText("Could not copy the link. You can copy it manually.")
    ).toBeVisible();

    // Close dialog via Escape
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);

    // Card ... menu on published resume: verify menu options & Link copied toast when clipboard succeeds
    const baseCard = page.locator("article", { hasText: "Vinay Base CV" }).first();
    const openMenu = async (card: ReturnType<Page["locator"]>, title: string) => {
      await card.locator(`summary[aria-label="More actions for ${title}"]`).click();
    };
    await page.evaluate(() => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async () => undefined,
        },
      });
    });
    await openMenu(baseCard, "Vinay Base CV");
    await expect(baseCard.getByRole("button", { name: "Manage sharing", exact: true })).toBeVisible();
    await expect(baseCard.getByRole("button", { name: "Copy public link", exact: true })).toBeVisible();
    await expect(baseCard.getByRole("button", { name: "Open published resume", exact: true })).toBeVisible();
    await expect(baseCard.getByRole("button", { name: "Duplicate", exact: true })).toBeVisible();
    await expect(baseCard.getByRole("button", { name: "Rename", exact: true })).toBeVisible();
    await expect(baseCard.getByRole("button", { name: "Unpublish", exact: true })).toBeVisible();
    await expect(baseCard.getByRole("button", { name: /^Delete/ })).toBeVisible();

    await baseCard.getByRole("button", { name: "Copy public link" }).click();
    await expect(page.getByText("Link copied")).toBeVisible();

    // When clipboard fails, manual copy recovery modal appears
    await page.evaluate(() => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async () => {
            throw new Error("Clipboard permission denied");
          },
        },
      });
    });
    await openMenu(baseCard, "Vinay Base CV");
    await baseCard.getByRole("button", { name: "Copy public link" }).click();
    const copyDialog = page.getByRole("dialog");
    await expect(copyDialog.getByText("Public link — Vinay Base CV")).toBeVisible();
    await expect(copyDialog.locator("input[readonly]")).toHaveValue(/\/r\/vinay-base-cv$/);
    await copyDialog.getByRole("button", { name: "Done" }).click();

    // Card ... menu Open published resume (popup-safe tab open)
    await openMenu(baseCard, "Vinay Base CV");
    const [newTab] = await Promise.all([
      context.waitForEvent("page"),
      baseCard.getByRole("button", { name: "Open published resume", exact: true }).click(),
    ]);
    await expect(newTab).toHaveURL(/\/r\/vinay-base-cv/);
    await newTab.close();

    // Card ... menu Unpublish: Cancel keeps published state
    await openMenu(baseCard, "Vinay Base CV");
    await baseCard.getByRole("button", { name: "Unpublish" }).click();
    const confirmDialog = page.getByRole("alertdialog");
    await expect(confirmDialog.getByText("Unpublish this resume?")).toBeVisible();
    await confirmDialog.getByRole("button", { name: "Cancel" }).click();
    await expect(confirmDialog).toHaveCount(0);
    await expect(filterNav.getByRole("button", { name: /Published\s*2/ })).toBeVisible();

    // Unpublish failure preserves state & shows error message
    state.failNextUnpublish = true;
    await openMenu(baseCard, "Vinay Base CV");
    await baseCard.getByRole("button", { name: "Unpublish", exact: true }).click();
    await confirmDialog.getByRole("button", { name: "Unpublish", exact: true }).click();
    await expect(confirmDialog.getByText("Database temporarily unavailable")).toBeVisible();
    await confirmDialog.getByRole("button", { name: "Cancel" }).click();
    await expect(filterNav.getByRole("button", { name: /Published\s*2/ })).toBeVisible();

    // Confirmed Unpublish of Vinay Base CV decrements Published count, preserves in All/Base
    await openMenu(baseCard, "Vinay Base CV");
    await baseCard.getByRole("button", { name: "Unpublish", exact: true }).click();
    await confirmDialog.getByRole("button", { name: "Unpublish", exact: true }).click();
    await expect(confirmDialog).toHaveCount(0);
    await expect(filterNav.getByRole("button", { name: /Published\s*1/ })).toBeVisible();
    await expect(page.getByText("Vinay Base CV")).toHaveCount(0);

    // Unpublish the final published resume -> context-aware Published empty state renders
    await openMenu(linearCard, "Product Engineer — Linear");
    await linearCard.getByRole("button", { name: "Unpublish", exact: true }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Unpublish", exact: true }).click();

    await expect(filterNav.getByRole("button", { name: /Published\s*0/ })).toBeVisible();
    await expect(page.getByText("No published resumes yet")).toBeVisible();
    await expect(
      page.getByText("Publish a resume to share it with recruiters using a link.")
    ).toBeVisible();
    await expect(page.getByText("Tailor for a new job")).toHaveCount(0);

    // Clicking "View my resumes" switches back to All with all 3 resumes intact as drafts
    await page.getByRole("button", { name: "View my resumes" }).click();
    await page.waitForURL("**/dashboard");
    await expect(filterNav.getByRole("button", { name: /All\s*3/ })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await expect(page.getByText("Vinay Base CV")).toBeVisible();
    await expect(page.getByText("Product Engineer — Linear")).toBeVisible();
    await expect(page.getByText("Staff Frontend — Vercel")).toBeVisible();

    // Unpublished card ... menu has Manage sharing (to publish again) and excludes Unpublish / Open / Copy link
    const draftCard = page.locator("article", { hasText: "Staff Frontend — Vercel" }).first();
    await openMenu(draftCard, "Staff Frontend — Vercel");
    await expect(draftCard.getByRole("button", { name: "Manage sharing", exact: true })).toBeVisible();
    await expect(draftCard.getByRole("button", { name: "Copy public link", exact: true })).toHaveCount(0);
    await expect(draftCard.getByRole("button", { name: "Open published resume", exact: true })).toHaveCount(0);
    await expect(draftCard.getByRole("button", { name: "Unpublish", exact: true })).toHaveCount(0);

    expect(pageErrors).toEqual([]);
    // Exactly one simulated 500 error log is emitted during the intentional failNextUnpublish assertion
    expect(
      consoleErrors.filter((entry) => !entry.includes("status of 500 (Internal Server Error)"))
    ).toEqual([]);
  });

  test("renders /dashboard?filter=published with zero horizontal overflow across mobile, tablet, and desktop in light and dark themes", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await setupUnifiedDashboardApp(page);
    await page.goto("/dashboard?filter=published", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "My Resumes", level: 1 })).toBeVisible();

    for (const theme of ["light", "dark"] as const) {
      await page.evaluate((nextTheme) => {
        window.localStorage.setItem("resume-buddy-theme", nextTheme);
        document.documentElement.classList.toggle("dark", nextTheme === "dark");
        document.documentElement.style.colorScheme = nextTheme;
      }, theme);

      for (const vp of VIEWPORTS_MATRIX) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        const overflowPx = await page.evaluate(() => {
          return document.documentElement.scrollWidth - document.documentElement.clientWidth;
        });
        expect(overflowPx, `Overflow at ${vp.width}x${vp.height} (${theme})`).toBeLessThanOrEqual(0);
      }
    }

    expect(errors).toEqual([]);
  });
});
