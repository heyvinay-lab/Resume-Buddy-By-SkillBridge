import { expect, test, type Page } from "@playwright/test";

const VIEWPORTS_TO_CHECK = [
  { width: 320, height: 568, kind: "mobile" },
  { width: 375, height: 812, kind: "mobile" },
  { width: 390, height: 844, kind: "mobile" },
  { width: 430, height: 932, kind: "mobile" },
  { width: 768, height: 1024, kind: "tablet" },
  { width: 1024, height: 768, kind: "tablet" },
  { width: 1280, height: 720, kind: "desktop" },
  { width: 1440, height: 900, kind: "desktop" },
  { width: 1920, height: 1080, kind: "desktop" },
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

async function setupSignedInUser(page: Page) {
  const uid = "synthetic-user-help";
  const email = "vinay@example.test";
  const displayName = "Vinay Kumar";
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
        resume_count: 1,
      }),
    })
  );

  await page.route("**/api/resumes*", async (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ status: "ok", resumes: [], hasProfile: true }),
    })
  );

  await page.route("**/api/profile", async (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ profile: { full_name: displayName } }),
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

  await page.goto("/sign-in?next=%2Fdashboard");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("synthetic-pass-42");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/help");
  await expect(page).toHaveURL(/\/help/);
}

test.describe("Help Center (/help) Finalization, Search, Deep-Links & Responsive Parity", () => {
  test("renders shared centered navbar parity, clean hierarchy, zero floating theme widget, and zero API requests on /help", async ({
    page,
  }) => {
    const apiRequests: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/api/")) apiRequests.push(req.url());
    });

    await page.goto("/help");

    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Help Center");

    const header = page.locator("header").first();
    await expect(header.getByRole("link", { name: "My Resumes" })).toHaveCount(0);
    await expect(header.getByRole("link", { name: "Career Profile" })).toHaveCount(0);
    await expect(header.getByRole("link", { name: "Templates" })).toHaveCount(0);
    await expect(header.getByText("Resume Buddy")).toHaveCount(0);
    await expect(page.getByText(/Home\s*>\s*Help/i)).toHaveCount(0);
    await expect(page.getByRole("radiogroup", { name: "Color theme" })).toHaveCount(0);
    expect(apiRequests).toHaveLength(0);

    // Signed-out Back falls back safely to landing page "/"
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("preserves exact return destination on Back navigation and blocks unsafe ?from redirects", async ({
    page,
  }) => {
    await setupSignedInUser(page);

    await page.goto("/dashboard?filter=published");
    await page.getByRole("button", { name: /Account menu/i }).click();
    await page.getByRole("menuitem", { name: /Support & FAQ/i }).click();
    await expect(page).toHaveURL(/\/help/);

    await page.getByRole("button", { name: "Back" }).click();
    await expect(page).toHaveURL(/\/dashboard\?filter=published/);

    await page.goto("/help?from=https://evil.example/steal");
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("supports synonyms, safe keyword highlighting, match counter, `/` shortcut, Escape clear, and preserved accordion state", async ({
    page,
  }) => {
    const apiRequests: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/api/")) apiRequests.push(req.url());
    });

    await page.goto("/help");

    const searchBox = page.getByRole("searchbox", { name: "Search for help" });
    await expect(searchBox).toHaveAttribute(
      "placeholder",
      "Search questions, features and solutions..."
    );

    // Expand an item before searching so we verify it remains open after search clears
    const faqOne = page.locator("#help-q-create-resume");
    await faqOne.click();
    await expect(faqOne).toHaveAttribute("aria-expanded", "true");

    // Global "/" focuses search input cleanly
    await page.locator("header").first().click();
    await page.keyboard.press("/");
    await expect(searchBox).toBeFocused();

    // Synonym + content search ("automatic fitting" -> Auto Fit)
    await searchBox.fill("automatic fitting");
    await expect(page.getByText(/matching question/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /How does Auto Fit work/i })).toBeVisible();

    // Keyword highlight appears inside matched question title and expanded answer
    await page.getByRole("button", { name: /How does Auto Fit work/i }).click();
    await expect(page.locator("#help-q-auto-fit mark").first()).toBeVisible();
    await expect(page.locator("#help-a-auto-fit mark").first()).toBeVisible();

    // Special characters never break search or highlighting
    await searchBox.fill("(.docx)");
    await expect(
      page.getByRole("button", { name: /Which file formats can I import/i })
    ).toBeVisible();

    // Pressing "/" inside input inserts character rather than jumping focus/preventing input
    await searchBox.press("/");
    await expect(searchBox).toHaveValue("(.docx)/");

    // No-results empty state
    await searchBox.fill("nonexistenttopicxyz");
    await expect(page.getByText("No matching questions")).toBeVisible();
    await expect(
      page.getByText("Try a different keyword or browse all topics.")
    ).toBeVisible();
    await page.getByRole("button", { name: "Clear search" }).last().click();
    await expect(searchBox).toHaveValue("");

    // Pre-search open item stays open after clearing search
    await expect(faqOne).toHaveAttribute("aria-expanded", "true");

    // Escape key shortcut clears active search
    await searchBox.fill("password");
    await expect(page.locator("#help-q-set-password")).toBeVisible();
    await searchBox.press("Escape");
    await expect(searchBox).toHaveValue("");
    await expect(page.getByText(/matching question/i)).toHaveCount(0);

    expect(apiRequests).toHaveLength(0);
  });

  test("supports category pills scrolling without API calls/history bloat, hash deep-links, Copy link, and contextual routes", async ({
    page,
    context,
  }) => {
    await setupSignedInUser(page);

    const apiRequests: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/api/")) apiRequests.push(req.url());
    });

    const historyLenBefore = await page.evaluate(() => window.history.length);

    // Quick category navigation pills
    const catNav = page.getByRole("navigation", { name: "Help categories" });
    await catNav.getByRole("button", { name: "Export" }).click();
    await expect(
      catNav.getByRole("button", { name: "Export" })
    ).toHaveAttribute("aria-pressed", "true");

    // Closed contextual links are excluded from keyboard Tab order
    await expect(
      page.locator('#help-a-choose-template a[href="/preview"]')
    ).toHaveAttribute("tabindex", "-1");

    // Direct hash deep-link expands corresponding FAQ & handles unknown hash cleanly
    await page.goto("/help#download-pdf");
    const pdfBtn = page.locator("#help-q-download-pdf");
    await expect(pdfBtn).toHaveAttribute("aria-expanded", "true");

    // Grant clipboard permissions and test Copy link button inside expanded panel
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page
      .getByRole("button", { name: "Copy link to How do I download a PDF?" })
      .click();
    await expect(
      page.locator("#help-a-download-pdf").getByRole("status")
    ).toHaveText("Link copied.");
    await expect(
      page.locator("#help-a-download-pdf button", { hasText: "Link copied." })
    ).toBeVisible();

    // Unknown hash does not crash
    await page.goto("/help#nonexistent-anchor-404");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Help Center");

    // Navigating category pills did not inflate history or trigger /api calls
    const historyLenAfter = await page.evaluate(() => window.history.length);
    expect(historyLenAfter).toBeLessThanOrEqual(historyLenBefore + 3);
    expect(apiRequests).toHaveLength(0);

    // Expand & test contextual routes (/settings and /preview)
    await page.locator("#help-q-set-password").click();
    await page.locator('#help-a-set-password a[href="/settings"]').click();
    await expect(page).toHaveURL(/\/settings/);

    await page.getByRole("button", { name: "Back" }).click();
    await expect(page).toHaveURL(/\/help/);

    await page.locator("#help-q-choose-template").click();
    await page.locator('#help-a-choose-template a[href="/preview"]').click();
    await expect(page).toHaveURL(/\/preview/);
  });

  test("maintains centered navbar, >= 54px accordion rows, dark/light themes, reduced-motion, and 0px overflow across 9 viewports", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await setupSignedInUser(page);

    for (const mode of ["light", "dark"] as const) {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.getByRole("button", { name: /Account menu/i }).click();
      await page
        .getByRole("group", { name: "Account appearance preference" })
        .getByRole("button", { name: mode === "dark" ? "Dark" : "Light" })
        .click();
      await page.keyboard.press("Escape");

      for (const vp of VIEWPORTS_TO_CHECK) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        const audit = await page.evaluate(() => {
          const doc = document.documentElement;
          const h1 = document.querySelector("header h1");
          const h1Box = h1 ? h1.getBoundingClientRect() : null;
          const backBtn = document.querySelector('header button[aria-label="Back"]');
          const backBox = backBtn ? backBtn.getBoundingClientRect() : null;
          const accountBtn = document.querySelector('header button[aria-haspopup="menu"]');
          const accountBox = accountBtn ? accountBtn.getBoundingClientRect() : null;
          const firstAccordion = document.querySelector('main button[aria-expanded]');
          const accHeight = firstAccordion
            ? firstAccordion.getBoundingClientRect().height
            : 0;

          return {
            overflowX: doc.scrollWidth - window.innerWidth,
            h1CenterDelta: h1Box
              ? Math.abs(h1Box.left + h1Box.width / 2 - window.innerWidth / 2)
              : 999,
            backRightOverlapsH1:
              backBox && h1Box ? backBox.right > h1Box.left - 4 : true,
            h1RightOverlapsAccount:
              h1Box && accountBox ? h1Box.right > accountBox.left - 4 : true,
            accHeight,
          };
        });

        expect(
          audit.overflowX,
          `Horizontal overflow on ${mode} ${vp.width}px`
        ).toBeLessThanOrEqual(1);
        expect(
          audit.h1CenterDelta,
          `Centered header offset on ${mode} ${vp.width}px`
        ).toBeLessThanOrEqual(4);
        expect(audit.backRightOverlapsH1).toBe(false);
        expect(audit.h1RightOverlapsAccount).toBe(false);
        expect(audit.accHeight).toBeGreaterThanOrEqual(54);
      }
    }
  });
});
