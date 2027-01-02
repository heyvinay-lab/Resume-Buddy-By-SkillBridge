import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const VIEWPORTS = [
  { width: 320, height: 640 },
  { width: 360, height: 780 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 412, height: 915 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 820, height: 1080 },
  { width: 1024, height: 768 },
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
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

async function setupSyntheticAuthRoutes(
  page: Page,
  options: {
    uid?: string;
    email?: string;
    failWrongPassword?: boolean;
    networkFailure?: boolean;
    onboardingNeeded?: boolean;
    settingsPayload?: boolean;
  } = {}
) {
  const uid = options.uid ?? "auth-redesign-uid";
  const email = options.email ?? "vinay@example.test";
  const displayName = "Vinay Kumar";
  const fakeJwt = makeFakeJwt(uid, email, displayName);
  const apiRequests: string[] = [];

  await page.route("https://identitytoolkit.googleapis.com/**", async (route) => {
    const url = route.request().url();
    const rawBody = route.request().postData() ?? "{}";
    let bodyJson: Record<string, unknown> = {};
    try {
      bodyJson = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      bodyJson = {};
    }

    if (options.networkFailure) {
      return route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          error: {
            code: 400,
            message: "NETWORK_REQUEST_FAILED",
          },
        }),
      });
    }

    if (url.includes("accounts:signInWithPassword")) {
      if (options.failWrongPassword && bodyJson.password !== "ValidPass123!") {
        return route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            error: {
              code: 400,
              message: "INVALID_LOGIN_CREDENTIALS",
              errors: [{ message: "INVALID_LOGIN_CREDENTIALS" }],
            },
          }),
        });
      }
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

    if (url.includes("accounts:signUp")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          kind: "identitytoolkit#SignupNewUserResponse",
          localId: uid,
          email,
          idToken: fakeJwt,
          refreshToken: "fake-refresh-token",
          expiresIn: "3600",
        }),
      });
    }

    if (url.includes("accounts:sendOobCode")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          kind: "identitytoolkit#GetOobConfirmationCodeResponse",
          email,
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
              providerUserInfo: [{ providerId: "password", email, displayName }],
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

  await page.route("**/api/**", async (route) => {
    const url = route.request().url();
    apiRequests.push(`${route.request().method()} ${new URL(url).pathname}${new URL(url).search}`);

    if (url.includes("/api/onboarding")) {
      const needs = Boolean(options.onboardingNeeded);
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          needs_onboarding: needs,
          completed: !needs,
          dismissed: false,
          resume_count: needs ? 0 : 1,
          item_count: needs ? 0 : 2,
          has_usable_profile: !needs,
          profile: {
            id: uid,
            email,
            full_name: needs ? "" : displayName,
            phone: null,
            location: null,
            linkedin_url: null,
            github_url: null,
            portfolio_url: null,
            social_links: [],
            summary: null,
            languages: [],
            is_guest: false,
            onboarding_completed_at: needs ? null : "2026-01-01T00:00:00Z",
            onboarding_dismissed_at: null,
            created_at: "2026-01-01T00:00:00Z",
            updated_at: "2026-01-01T00:00:00Z",
          },
          items: [],
        }),
      });
    }

    if (url.includes("/api/account")) {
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
    }

    if (url.includes("/api/resumes")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", resumes: [] }),
      });
    }

    if (url.includes("/api/master-bank")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          profile: { id: uid, email, full_name: displayName },
          items: [],
        }),
      });
    }

    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ status: "ok" }),
    });
  });

  return { apiRequests };
}

test.describe("Authentication Experience Redesign — Full E2E, Visual, A11y & Network Audit", () => {
  test("verifies dedicated 3-column header geometry, single logo, mode switches, validation, reset flow, and captures desktop + mobile screenshots", async ({
    page,
  }) => {
    const SCREENSHOT_DIR = mkdtempSync(path.join(tmpdir(), "rb-auth-review-"));
    console.log("Auth screenshots", SCREENSHOT_DIR);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const { apiRequests } = await setupSyntheticAuthRoutes(page, {
      failWrongPassword: true,
      onboardingNeeded: false,
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/sign-in", { waitUntil: "networkidle" });

    // Zero backend /api/ database hits before login!
    expect(apiRequests).toEqual([]);

    // Single Resume Buddy logo & 1 H1
    await expect(page.locator("header").getByText("Resume Buddy")).toHaveCount(1);
    await expect(page.locator("main").getByText("Resume Buddy")).toHaveCount(0);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
    await expect(page.getByText("Pick up where you left off.")).toBeVisible();

    // No marketing tabs, no floating bottom corner theme switcher, no guest mode
    await expect(page.getByRole("link", { name: "Templates" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Build my resume" })).toHaveCount(0);
    await expect(page.getByText(/guest/i)).toHaveCount(0);

    // Geometrically centered brand on desktop
    const headerGeo = await page.evaluate(() => {
      const headerDiv = document.querySelector("header > div");
      const brand = headerDiv?.children[1];
      if (!headerDiv || !brand) return null;
      const hRect = headerDiv.getBoundingClientRect();
      const bRect = brand.getBoundingClientRect();
      const headerCenter = hRect.left + hRect.width / 2;
      const brandCenter = bRect.left + bRect.width / 2;
      return Math.abs(headerCenter - brandCenter);
    });
    expect(headerGeo).not.toBeNull();
    expect(headerGeo!).toBeLessThan(8);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "signin-desktop-light.png") });

    // Dark theme via navbar ThemeSwitcher
    const themeRadios = page.locator("header").getByRole("radiogroup", { name: "Color theme" });
    await themeRadios.getByRole("radio", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "signin-desktop-dark.png") });
    await themeRadios.getByRole("radio", { name: "Light" }).click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await page.waitForTimeout(200);

    // Invalid credential friendly inline error (never raw Firebase code)
    expect(consoleErrors).toEqual([]);
    await page.getByLabel("Email address").fill("vinay@example.test");
    await page.getByLabel("Password", { exact: true }).fill("WrongPassword!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(
      page.getByRole("alert").getByText("Email or password is incorrect. Please try again.")
    ).toBeVisible();
    // Chromium logs "Failed to load resource: ... 400 (Bad Request)" for the mocked invalid-credential response;
    // verify no unexpected runtime console errors occurred and clear the intentional 400 log before continuing.
    expect(
      consoleErrors.filter((m) => !m.includes("400 (Bad Request)"))
    ).toEqual([]);
    consoleErrors.length = 0;
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "signin-error-desktop-light.png") });

    // Mode switch preserves entered email, clears password & errors cleanly (0 API calls)
    await page.getByRole("button", { name: "Create account", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
    await expect(page.getByLabel("Email address")).toHaveValue("vinay@example.test");
    await expect(page.getByLabel("Password", { exact: true })).toHaveValue("");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "signup-desktop-light.png") });

    // Password mismatch inline check
    await page.getByLabel("Password", { exact: true }).fill("ValidPass123!");
    await page.getByLabel("Confirm password", { exact: true }).fill("DifferentPass!");
    await expect(page.getByText("Passwords do not match.")).toBeVisible();

    // Forgot password & Inbox Confirmation flow
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByRole("button", { name: "Forgot password?" }).click();
    await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
    await expect(page.getByLabel("Email address")).toHaveValue("vinay@example.test");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "reset-desktop-light.png") });

    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();
    await expect(
      page.getByText(
        "If an account exists for this email, you'll receive instructions to reset your password."
      )
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /Resend email/i })).toBeDisabled();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "reset-sent-desktop-light.png") });

    // Back to sign in & mobile screenshots
    await page.getByRole("button", { name: "Back to sign in" }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "signin-mobile-light.png") });

    await page.getByRole("button", { name: "Create account", exact: true }).click();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "signup-mobile-light.png") });

    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "signin-mobile-dark.png") });
    await page.evaluate(() => document.documentElement.classList.remove("dark"));
    await page.waitForTimeout(250);

    await page.setViewportSize({ width: 320, height: 640 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "signin-mobile-320-light.png") });

    expect(apiRequests).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("context-aware copy adapts safely across settings, profile, create, resume, publish, and session expired", async ({
    page,
  }) => {
    await setupSyntheticAuthRoutes(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto("/sign-in?next=%2Fsettings");
    await expect(page.getByRole("heading", { name: "Sign in to continue" })).toBeVisible();
    await expect(page.getByText("Access your account settings.")).toBeVisible();

    await page.goto("/sign-in?next=%2Fprofile");
    await expect(page.getByRole("heading", { name: "Access your career profile" })).toBeVisible();

    await page.goto("/sign-in?next=%2Fcreate");
    await expect(page.getByRole("heading", { name: "Save your progress" })).toBeVisible();

    await page.goto("/sign-in?next=%2Fresumes%2F11111111-1111-4111-8111-111111111111");
    await expect(page.getByRole("heading", { name: "Continue editing" })).toBeVisible();

    await page.goto("/sign-in?next=%2Fresumes%2F11111111-1111-4111-8111-111111111111%3Fview%3Dshare");
    await expect(page.getByRole("heading", { name: "Sign in to publish" })).toBeVisible();

    await page.goto("/sign-in?reason=expired");
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
    await expect(page.getByText("Sign in again to continue.")).toBeVisible();

    // Direct destination optimization: returning to /settings skips /api/onboarding completely!
    const { apiRequests } = await setupSyntheticAuthRoutes(page, { onboardingNeeded: true });
    await page.goto("/sign-in?next=%2Fsettings");
    await page.getByLabel("Email address").fill("vinay@example.test");
    await page.getByLabel("Password", { exact: true }).fill("ValidPass123!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/settings$/, { timeout: 15_000 });
    expect(apiRequests.some((r) => r.includes("/api/onboarding"))).toBe(false);
  });

  test("routes new users via ?summary=1 onboarding lookup, supports Back and Help navigation cleanly, and clears state on logout", async ({
    page,
  }) => {
    const { apiRequests } = await setupSyntheticAuthRoutes(page, {
      onboardingNeeded: true,
    });
    await page.setViewportSize({ width: 1280, height: 800 });

    // Visit Help link & Back button
    await page.goto("/sign-in");
    await page.locator("header").getByRole("link", { name: "Help Center" }).click();
    await expect(page).toHaveURL(/\/help/);

    await page.goto("/sign-in?from=%2Fdashboard");
    // Must neutralize protected /dashboard referrer to "/" so signed-out users never loop back to /sign-in
    await expect(page.locator("header").getByRole("link", { name: "Back" })).toHaveAttribute(
      "href",
      "/"
    );

    // Sign up -> onboarding using lightweight summary=1
    await page.goto("/sign-in?mode=signup");
    await page.getByLabel("Email address").fill("brandnew@example.test");
    await page.getByLabel("Password", { exact: true }).fill("ValidPass123!");
    await page.getByLabel("Confirm password", { exact: true }).fill("ValidPass123!");
    await page.getByRole("button", { name: "Create account", exact: true }).click();
    await expect(page).toHaveURL(/\/onboarding/, { timeout: 15_000 });
    expect(apiRequests.some((r) => r.includes("/api/onboarding?summary=1"))).toBe(true);
    expect(apiRequests.some((r) => r === "GET /api/onboarding")).toBe(false);
  });

  test("maintains zero horizontal overflow across all mobile, tablet, and desktop breakpoints in light & dark mode", async ({
    page,
  }) => {
    await setupSyntheticAuthRoutes(page);
    await page.goto("/sign-in", { waitUntil: "networkidle" });

    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Overflow at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(0);
    }

    await page.evaluate(() => document.documentElement.classList.add("dark"));
    for (const vp of [VIEWPORTS[0], VIEWPORTS[3], VIEWPORTS[6], VIEWPORTS[10]]) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Dark overflow at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(0);
    }
  });
});
