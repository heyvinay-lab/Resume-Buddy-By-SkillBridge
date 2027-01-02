import { expect, test, type Page } from "@playwright/test";

function makeFakeJwt(uid: string, email: string, verified: boolean, provider = "password") {
  const b64 = (obj: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(obj))
      .toString("base64")
      .replace(/=/g, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: "RS256", kid: "test-key", typ: "JWT" })}.${b64({
    iss: "https://securetoken.google.com/demo-resume-buddy",
    aud: "demo-resume-buddy",
    auth_time: now,
    user_id: uid,
    sub: uid,
    iat: now,
    exp: now + 3600,
    email,
    email_verified: verified,
    name: "Synthetic Student",
    firebase: { identities: { email: [email] }, sign_in_provider: provider },
  })}.test-signature`;
}

async function setupMockVerificationBackend(
  page: Page,
  options: {
    initialVerified: boolean;
    provider?: "password" | "google.com";
  }
) {
  const uid = options.provider === "google.com" ? "google-ver-uid" : "email-ver-uid";
  const email =
    options.provider === "google.com" ? "google.verified@example.test" : "new.student@example.test";
  let emailVerified = options.initialVerified;
  let lookupCalls = 0;
  let verifyOobCalls = 0;
  let resetOobCalls = 0;
  const provider = options.provider ?? "password";

  await page.route("https://identitytoolkit.googleapis.com/**", async (route) => {
    const url = route.request().url();
    const post = route.request().postDataJSON() as Record<string, unknown> | null;
    const token = makeFakeJwt(uid, email, emailVerified, provider);

    if (url.includes("accounts:signUp")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          kind: "identitytoolkit#SignupNewUserResponse",
          localId: uid,
          email,
          idToken: token,
          refreshToken: "fake-rt",
          expiresIn: "3600",
        }),
      });
    }
    if (url.includes("accounts:signInWithPassword")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          kind: "identitytoolkit#VerifyPasswordResponse",
          localId: uid,
          email,
          displayName: "Synthetic Student",
          idToken: token,
          registered: true,
          refreshToken: "fake-rt",
          expiresIn: "3600",
        }),
      });
    }
    if (url.includes("accounts:sendOobCode")) {
      if (post?.requestType === "VERIFY_EMAIL") {
        verifyOobCalls += 1;
      } else if (post?.requestType === "PASSWORD_RESET") {
        resetOobCalls += 1;
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ kind: "identitytoolkit#GetOobConfirmationCodeResponse", email }),
      });
    }
    if (url.includes("accounts:lookup")) {
      lookupCalls += 1;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          kind: "identitytoolkit#GetAccountInfoResponse",
          users: [
            {
              localId: uid,
              email,
              displayName: "Synthetic Student",
              emailVerified,
              validSince: "1700000000",
              lastLoginAt: String(Date.now()),
              createdAt: "1700000000000",
              providerUserInfo: [
                {
                  providerId: provider,
                  displayName: "Synthetic Student",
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

  await page.route("https://securetoken.googleapis.com/**", (route) => {
    const token = makeFakeJwt(uid, email, emailVerified, provider);
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        access_token: token,
        expires_in: "3600",
        token_type: "Bearer",
        refresh_token: "fake-rt",
        id_token: token,
        user_id: uid,
        project_id: "demo-resume-buddy",
      }),
    });
  });

  await page.route("**/api/onboarding*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: "ok",
        needs_onboarding: false,
        completed: true,
        dismissed: false,
        resume_count: 0,
        profile: { id: uid, email, full_name: "Synthetic Student", is_guest: false },
        items: [],
      }),
    })
  );

  await page.route("**/api/resumes*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ status: "ok", resumes: [] }),
    })
  );

  await page.route("**/api/account*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: "ok",
        isAnonymous: false,
        emailVerified,
        providers: [provider],
        hasPassword: provider === "password",
        publishedLinksCount: 0,
      }),
    })
  );

  return {
    email,
    setVerified: (next: boolean) => {
      emailVerified = next;
    },
    getVerifyCalls: () => verifyOobCalls,
    getResetCalls: () => resetOobCalls,
    getLookupCalls: () => lookupCalls,
    resetLookupCalls: () => {
      lookupCalls = 0;
    },
  };
}

test.describe("Email Verification Flow & Password Reset Regression", () => {
  test("sends verification on email/password signup, enforces 60s cooldown, refreshes to Verified, and handles password reset", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const mock = await setupMockVerificationBackend(page, { initialVerified: false });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/sign-in?mode=signup", { waitUntil: "networkidle" });
    await page.getByLabel("Email address").fill(mock.email);
    await page.locator('input[name="new-password"]').fill("StrongPassphrase!2027");
    await page.locator('input[name="confirm-password"]').fill("StrongPassphrase!2027");
    await page.getByRole("button", { name: "Create account", exact: true }).click();
    await page.waitForURL("**/dashboard", { timeout: 15_000 });

    // Initial verification email fired automatically on registration
    await expect.poll(() => mock.getVerifyCalls()).toBe(1);

    // Non-blocking floating reminder visible on /dashboard with masked email and active 60s cooldown
    const reminder = page.getByRole("status", { name: "Email verification reminder" });
    await expect(reminder).toBeVisible();
    await expect(reminder).toContainText("n***t@example.test");
    await expect(reminder).not.toContainText(mock.email);
    await expect(reminder.getByRole("button", { name: /Resend in (5\d|60)s/i })).toBeDisabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1440);

    // Mobile 390px overflow check with reminder visible
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await page.setViewportSize({ width: 1440, height: 900 });

    // /settings shows full inline control and hides duplicate floating reminder
    await page.goto("/settings", { waitUntil: "networkidle" });
    await expect(page.getByRole("status", { name: "Email verification reminder" })).toHaveCount(0);
    await expect(page.getByText("Not verified", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /Resend in \d+s/i })).toBeDisabled();

    // Refresh while still unverified reports truthful pending state
    await page.getByRole("button", { name: "Refresh status" }).click();
    await expect(page.getByText(/Not verified yet/i)).toBeVisible();

    // After user verifies via Firebase email link, Refresh updates badge immediately
    mock.setVerified(true);
    await page.getByRole("button", { name: "Refresh status" }).click();
    await expect(page.getByText("Verified", { exact: true })).toBeVisible();
    await expect(page.getByText("Not verified", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Refresh status" })).toHaveCount(0);

    // Password reset flow still works cleanly
    await page.getByRole("button", { name: "Change password" }).click();
    const dlg = page.getByRole("dialog", { name: "Change password" });
    await dlg.getByRole("button", { name: /Forgot password\?/i }).click();
    await expect.poll(() => mock.getResetCalls()).toBe(1);
    await expect(dlg.getByRole("status")).toContainText(/Password reset link sent/i);

    expect(errors).toEqual([]);
  });

  test("never shows unverified UI for already-verified accounts (e.g. Google sign-in)", async ({
    page,
  }) => {
    const mock = await setupMockVerificationBackend(page, {
      initialVerified: true,
      provider: "google.com",
    });

    await page.goto("/sign-in?next=%2Fsettings", { waitUntil: "networkidle" });
    await page.getByLabel("Email address").fill(mock.email);
    await page.getByLabel("Password", { exact: true }).fill("SyntheticPass!2027");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.waitForURL("**/settings", { timeout: 15_000 });

    await expect(page.getByText("Verified", { exact: true })).toBeVisible();
    await expect(page.getByText("Not verified", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Resend verification email/i })).toHaveCount(0);
    expect(mock.getVerifyCalls()).toBe(0);
  });

  test("refreshes verification status once when returning to visible tab after opening email (no duplicate requests)", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const mock = await setupMockVerificationBackend(page, { initialVerified: false });

    await page.goto("/sign-in?mode=signup", { waitUntil: "networkidle" });
    await page.getByLabel("Email address").fill(mock.email);
    await page.locator('input[name="new-password"]').fill("StrongPassphrase!2027");
    await page.locator('input[name="confirm-password"]').fill("StrongPassphrase!2027");
    await page.getByRole("button", { name: "Create account", exact: true }).click();
    await page.waitForURL("**/dashboard", { timeout: 15_000 });

    const reminder = page.getByRole("status", { name: "Email verification reminder" });
    await expect(reminder).toBeVisible();
    await expect(reminder).toContainText("n***t@example.test");
    await expect(reminder).not.toContainText(mock.email);

    // Simulate user switching away to inbox, verifying, then returning (visibilitychange + focus pair)
    mock.resetLookupCalls();
    mock.setVerified(true);
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => "hidden",
      });
      document.dispatchEvent(new Event("visibilitychange"));
      window.dispatchEvent(new Event("blur"));
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => "visible",
      });
      document.dispatchEvent(new Event("visibilitychange"));
      window.dispatchEvent(new Event("focus"));
      window.dispatchEvent(new Event("focus"));
    });

    await expect(reminder).toHaveCount(0, { timeout: 8_000 });
    expect(mock.getLookupCalls()).toBe(1);

    // Confirm /settings reflects verified state with no unverified UI
    await page.goto("/settings", { waitUntil: "networkidle" });
    await expect(page.getByText("Verified", { exact: true })).toBeVisible();
    await expect(page.getByText("Not verified", { exact: true })).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
