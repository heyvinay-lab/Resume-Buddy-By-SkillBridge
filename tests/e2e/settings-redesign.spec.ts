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

function makeFakeJwt(
  uid: string,
  email: string,
  displayName: string,
  signInProvider = "password"
) {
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
    firebase: { identities: { email: [email] }, sign_in_provider: signInProvider },
  });
  return `${header}.${payload}.test-signature`;
}

async function setupAuthenticatedUser(
  page: Page,
  options: {
    providers?: Array<"google.com" | "password">;
    publishedLinksCount?: number;
    currentPassword?: string;
    failWrongPassword?: boolean;
  } = {}
) {
  const uid = "synthetic-user-settings";
  const email = "vinay@example.test";
  const displayName = "Vinay Kumar";
  let providers = [...(options.providers ?? ["password"])];
  let expectedPassword = options.currentPassword ?? "InitialPass123!";
  const publishedLinksCount = options.publishedLinksCount ?? 2;
  const fakeJwt = makeFakeJwt(
    uid,
    email,
    displayName,
    providers.includes("google.com") ? "google.com" : "password"
  );

  const buildProviderInfo = () =>
    providers.map((providerId) => ({
      providerId,
      displayName,
      email,
      federatedId: providerId === "google.com" ? "google-uid-123" : email,
      rawId: providerId === "google.com" ? "google-uid-123" : email,
    }));

  await page.route("https://identitytoolkit.googleapis.com/**", async (route) => {
    const url = route.request().url();
    const rawBody = route.request().postData() ?? "{}";
    let bodyJson: Record<string, unknown> = {};
    try {
      bodyJson = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      bodyJson = {};
    }

    if (url.includes("accounts:signInWithPassword")) {
      if (
        options.failWrongPassword &&
        bodyJson.password &&
        bodyJson.password !== expectedPassword
      ) {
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

    if (url.includes("accounts:update")) {
      if (typeof bodyJson.password === "string" && bodyJson.password.length >= 8) {
        expectedPassword = bodyJson.password;
        if (!providers.includes("password")) {
          providers = [...providers, "password"];
        }
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          kind: "identitytoolkit#SetAccountInfoResponse",
          localId: uid,
          email,
          displayName,
          emailVerified: true,
          providerUserInfo: buildProviderInfo(),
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
              validSince: "1700000000",
              lastLoginAt: String(Date.now()),
              createdAt: "1700000000000",
              providerUserInfo: buildProviderInfo(),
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
    if (route.request().method() === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          isAnonymous: false,
          emailVerified: true,
          providers,
          hasPassword: providers.includes("password"),
          publishedLinksCount,
        }),
      });
    }
    if (route.request().method() === "DELETE") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "deleted" }),
      });
    }
    return route.continue();
  });

  await page.route("**/api/resumes", async (route) => {
    if (route.request().method() === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ resumes: [], hasProfile: true }),
      });
    }
    return route.continue();
  });

  await page.route("**/api/onboarding*", async (route) => {
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: "ok",
        needs_onboarding: false,
        completed: true,
        dismissed: false,
        resume_count: 2,
      }),
    });
  });

  await page.route("**/api/profile", async (route) => {
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ profile: { full_name: displayName } }),
    });
  });

  await page.goto("/sign-in?next=%2Fdashboard");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(expectedPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.describe("Account Settings Redesign, Navigation, Security & Responsive Audit", () => {
  test("redirects unauthenticated visitors on /settings cleanly to /sign-in", async ({
    page,
  }) => {
    await page.goto("/settings");
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fsettings/);
    await expect(page.getByText(/guest/i)).toHaveCount(0);
  });

  test("renders centered Account Settings navbar without breadcrumbs, middle nav tabs, or floating corner theme switcher", async ({
    page,
  }) => {
    await setupAuthenticatedUser(page, {
      providers: ["google.com"],
      publishedLinksCount: 2,
    });

    await page.goto("/settings");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Account Settings"
    );

    // No workspace middle navigation items or breadcrumbs
    const header = page.locator("header").first();
    await expect(header.getByRole("link", { name: "My Resumes" })).toHaveCount(0);
    await expect(header.getByRole("link", { name: "Career Profile" })).toHaveCount(0);
    await expect(header.getByRole("link", { name: "Templates" })).toHaveCount(0);
    await expect(page.getByText(/Workspace\s*>/i)).toHaveCount(0);

    // Bottom-right floating switcher is hidden on /settings
    await expect(page.getByTestId("home-theme-switcher")).toHaveCount(0);

    // Exact horizontal center check on desktop
    const desktopMetrics = await page.evaluate(() => {
      const h1 = document.querySelector("header h1");
      if (!h1) return null;
      const box = h1.getBoundingClientRect();
      return {
        centerDelta: Math.abs(box.left + box.width / 2 - window.innerWidth / 2),
      };
    });
    expect(desktopMetrics).not.toBeNull();
    expect(desktopMetrics!.centerDelta).toBeLessThanOrEqual(4);

    // Google-only provider state shows Google + "Set password" CTA
    await expect(page.getByText("Google", { exact: true })).toBeVisible();
    await expect(page.getByText("Email and password")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Set password" })).toBeVisible();
    await expect(page.getByText("2 active published resume links.")).toBeVisible();
  });

  test("preserves exact return destination on Back click and blocks unsafe redirects", async ({
    page,
  }) => {
    await setupAuthenticatedUser(page, { providers: ["password"] });

    // 1. Navigating from /dashboard?filter=published via Account menu preserves exact query
    await page.goto("/dashboard?filter=published");
    await page.getByRole("button", { name: /Account menu/i }).click();
    await page.getByRole("menuitem", { name: "Account Settings" }).click();
    await expect(page).toHaveURL(/\/settings/);

    await page.getByRole("button", { name: "Back" }).click();
    await expect(page).toHaveURL(/\/dashboard\?filter=published/);

    // 2. Direct load with unsafe external ?from= rejects external host safely
    await page.goto("/settings?from=https://evil.example/steal");
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("handles Google-only Set password validation & safe popup-error messaging without losing state", async ({
    page,
  }) => {
    await setupAuthenticatedUser(page, { providers: ["google.com"] });
    await page.goto("/settings");

    await page.getByRole("button", { name: "Set password" }).click();
    const dialog = page.getByRole("dialog", { name: "Set account password" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("vinay@example.test")).toBeVisible();

    const submitBtn = dialog.getByRole("button", {
      name: /Confirm with Google & set password/i,
    });
    await expect(submitBtn).toBeDisabled();

    // Password mismatch stays disabled
    const newPassInput = dialog.locator('input[name="new-password"]');
    const confirmInput = dialog.locator('input[name="confirm-new-password"]');
    await newPassInput.fill("correct horse battery staple");
    await confirmInput.fill("different-passphrase");
    await expect(submitBtn).toBeDisabled();

    // Eye toggle reveals & hides cleanly
    await dialog.getByRole("button", { name: /Show new password/i }).click();
    await expect(newPassInput).toHaveAttribute("type", "text");
    await dialog.getByRole("button", { name: /Hide new password/i }).click();
    await expect(newPassInput).toHaveAttribute("type", "password");

    // Matching valid passphrase enables submit button
    await confirmInput.fill("correct horse battery staple");
    await expect(submitBtn).toBeEnabled();

    // Simulated popup close stays open & surfaces clean non-technical error
    const popupPromise = page.waitForEvent("popup").catch(() => null);
    await submitBtn.click();
    const popup = await popupPromise;
    if (popup) {
      await popup.close();
    }
    await expect(dialog.getByRole("alert")).toBeVisible();
  });

  test("supports password update validation, wrong-password rejection, Forgot password reset cooldown, Sign out, Appearance persistence, Published Links navigation, and Delete gating", async ({
    page,
  }) => {
    await setupAuthenticatedUser(page, {
      providers: ["password"],
      currentPassword: "OldPassword!2026",
      failWrongPassword: true,
      publishedLinksCount: 2,
    });

    await page.goto("/settings");

    // 1. Change password flow
    await page.getByRole("button", { name: "Change password" }).click();
    const changeDialog = page.getByRole("dialog", { name: "Change password" });
    await expect(changeDialog).toBeVisible();

    // Wrong current password triggers safe error
    await changeDialog.locator('input[name="current-password"]').fill("WrongPassword!");
    await changeDialog.locator('input[name="new-password"]').fill("UpdatedPassphrase!2027");
    await changeDialog.locator('input[name="confirm-new-password"]').fill("UpdatedPassphrase!2027");
    await changeDialog.getByRole("button", { name: "Update password" }).click();
    await expect(changeDialog.getByRole("alert")).toContainText(
      /Check your email and current password/i
    );

    // Forgot password triggers reset email and cooldown
    await changeDialog.getByRole("button", { name: /Forgot password\?/i }).click();
    await expect(changeDialog.getByRole("status")).toContainText(/Password reset link sent/i);
    await expect(changeDialog.getByRole("button", { name: /Resend in \d+s/i })).toBeDisabled();

    // Valid current + matching new passphrase updates cleanly
    await changeDialog.locator('input[name="current-password"]').fill("OldPassword!2026");
    await changeDialog.getByRole("button", { name: "Update password" }).click();
    await expect(changeDialog).toHaveCount(0);

    // 2. Appearance persistence across reload (Dark -> reload -> Light)
    const darkRadio = page.getByRole("radio", { name: "Dark" });
    await darkRadio.click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(page.getByRole("radio", { name: "Dark" })).toHaveAttribute(
      "aria-checked",
      "true"
    );

    await page.getByRole("radio", { name: "Light" }).click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);

    // 3. Delete Account gating (requires exact "DELETE" + password)
    await page.getByRole("button", { name: "Delete account" }).click();
    const deleteDialog = page.getByRole("dialog", {
      name: /Permanently delete your account/i,
    });
    const confirmDeleteBtn = deleteDialog.getByRole("button", {
      name: "Delete permanently",
    });
    await expect(confirmDeleteBtn).toBeDisabled();
    await deleteDialog.getByPlaceholder("DELETE").fill("delete");
    await expect(confirmDeleteBtn).toBeDisabled();
    await deleteDialog.getByPlaceholder("DELETE").fill("DELETE");
    await deleteDialog.locator('input[name="delete-current-password"]').fill("UpdatedPassphrase!2027");
    await expect(confirmDeleteBtn).toBeEnabled();
    await deleteDialog.getByRole("button", { name: "Cancel" }).click();
    await expect(deleteDialog).toHaveCount(0);

    // 4. Published links button navigates cleanly to /dashboard?filter=published
    await page.getByRole("link", { name: /Manage links/i }).click();
    await expect(page).toHaveURL(/\/dashboard\?filter=published/);

    // 5. Return to /settings and test Sign out redirect
    await page.goto("/settings");
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test("maintains zero horizontal overflow, readable layout, and centered navbar across desktop, tablet, and mobile in light and dark themes", async ({
    page,
  }) => {
    await setupAuthenticatedUser(page, {
      providers: ["google.com", "password"],
      publishedLinksCount: 1,
    });
    await page.goto("/settings");

    for (const mode of ["light", "dark"] as const) {
      await page.getByRole("radio", { name: mode === "dark" ? "Dark" : "Light" }).click();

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

          return {
            overflowX: doc.scrollWidth - window.innerWidth,
            h1CenterDelta: h1Box
              ? Math.abs(h1Box.left + h1Box.width / 2 - window.innerWidth / 2)
              : 999,
            backRightOverlapsH1:
              backBox && h1Box ? backBox.right > h1Box.left - 4 : true,
            h1RightOverlapsAccount:
              h1Box && accountBox ? h1Box.right > accountBox.left - 4 : true,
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
      }
    }
  });
});
