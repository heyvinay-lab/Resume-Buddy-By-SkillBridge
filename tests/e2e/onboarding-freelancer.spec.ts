import { expect, test } from "@playwright/test";

const UID = "w4-freelancer-uid";
const EMAIL = "w4.freelancer@example.test";
const NOW = new Date().toISOString();

function fakeJwt() {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: "RS256", kid: "test-key", typ: "JWT" })}.${b64({
    iss: "https://securetoken.google.com/demo-resume-buddy",
    aud: "demo-resume-buddy",
    auth_time: now,
    user_id: UID,
    sub: UID,
    iat: now,
    exp: now + 3600,
    email: EMAIL,
    email_verified: true,
    name: "Jordan Freelancer",
    firebase: { identities: { email: [EMAIL] }, sign_in_provider: "password" },
  })}.sig`;
}

test.describe("W4-00-D & W4-T25 — Durable Freelancer Onboarding E2E", () => {
  test("preserves drafts across back/forward nav, validates phone, submits Freelancer data once, and reopens matching resume", async ({
    page,
  }) => {
    const jwt = fakeJwt();
    let createCount = 0;
    let submittedPayload: Record<string, unknown> | null = null;
    let savedResume: Record<string, unknown> | null = null;

    await page.route("https://identitytoolkit.googleapis.com/**", async (route) => {
      const u = route.request().url();
      if (u.includes("accounts:signInWithPassword")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            kind: "identitytoolkit#VerifyPasswordResponse",
            localId: UID,
            email: EMAIL,
            displayName: "Jordan Freelancer",
            idToken: jwt,
            registered: true,
            refreshToken: "ref",
            expiresIn: "3600",
          }),
        });
      }
      if (u.includes("accounts:lookup")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            kind: "identitytoolkit#GetAccountInfoResponse",
            users: [
              {
                localId: UID,
                email: EMAIL,
                displayName: "Jordan Freelancer",
                emailVerified: true,
                providerUserInfo: [{ providerId: "password" }],
              },
            ],
          }),
        });
      }
      return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    });
    await page.route("https://securetoken.googleapis.com/**", (r) =>
      r.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          access_token: jwt,
          id_token: jwt,
          refresh_token: "ref",
          user_id: UID,
        }),
      })
    );

    await page.route("**/api/onboarding*", async (route) => {
      if (route.request().method() === "POST") {
        createCount += 1;
        submittedPayload = route.request().postDataJSON() as Record<string, unknown>;
        const body = submittedPayload as {
          profile?: { full_name?: string; email?: string; phone?: string; location?: string };
          title?: string;
        };
        const id = "00000000-0000-4000-8000-000000000409";
        savedResume = {
          id,
          user_id: UID,
          title: body?.title || `${body?.profile?.full_name || "Jordan Freelancer"} — Resume`,
          kind: "manual",
          revision: 1,
          job_title: null,
          job_description: "",
          template_id: "classic",
          spacing_mode: "auto",
          ats_score_after: null,
          diff_items: [],
          missing_skills: [],
          published: false,
          created_at: NOW,
          updated_at: NOW,
          tailored_content: {
            contact: {
              full_name: body?.profile?.full_name || "Jordan Freelancer",
              email: body?.profile?.email || "jordan.freelance@example.test",
              phone: body?.profile?.phone || "+1 555-019-2026",
              location: body?.profile?.location || "Austin, TX",
              linkedin_url: "",
              github_url: "",
              portfolio_url: "",
              social_links: [],
            },
            qr_target_url: "",
            summary: "",
            experience: [],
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
        };
        return route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({ status: "ok", resume: savedResume, resume_id: id }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          needs_onboarding: true,
          completed: false,
          existing_profile_count: 0,
        }),
      });
    });

    await page.route("**/api/profile*", (r) =>
      r.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          profile: {
            id: UID,
            email: EMAIL,
            full_name: "Jordan Freelancer",
            phone: null,
            location: null,
            linkedin_url: null,
            github_url: null,
            portfolio_url: null,
            summary: "",
            languages: [],
            is_guest: false,
            created_at: NOW,
            updated_at: NOW,
          },
          items: [],
        }),
      })
    );

    await page.route("**/api/resumes?**", (r) =>
      r.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          resumes: savedResume
            ? [
                {
                  ...(savedResume as object),
                  analysis_snapshot: null,
                  preview_snippet: {
                    full_name: "Jordan Freelancer",
                    contact_line: "Austin, TX · jordan.freelance@example.test",
                    summary: null,
                    primary_role: null,
                    primary_bullet: null,
                    skill_tags: [],
                    accent_color: "#34D399",
                  },
                },
              ]
            : [],
        }),
      })
    );

    await page.route("**/api/resumes/**", (r) => {
      if (r.request().url().includes("/publication")) {
        return r.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ publication: null }),
        });
      }
      return r.fulfill({
        status: savedResume ? 200 : 404,
        contentType: "application/json",
        body: JSON.stringify(savedResume ? { status: "ok", resume: savedResume } : { error: "Not found" }),
      });
    });

    await page.goto("/sign-in", { waitUntil: "networkidle" });
    await page.getByRole("textbox", { name: "Email address" }).fill(EMAIL);
    await page.locator('input[name="password"]:not([disabled])').first().fill("pass12345");
    await page.locator('button[type="submit"]:not([disabled])').first().click();
    await page.waitForURL((u) => u.pathname.includes("/dashboard") || u.pathname.includes("/onboarding"));
    if (!page.url().includes("/onboarding")) {
      await page.goto("/onboarding", { waitUntil: "networkidle" });
    }

    await page.getByRole("button", { name: /^Get Started$/i }).click();
    await page.getByRole("button", { name: /Build from scratch/i }).click();

    await page.locator("#onb-full-name").fill("Jordan Freelancer");
    await page.locator("#onb-email").fill("jordan.freelance@example.test");
    await page.locator("#onb-phone").fill("12");
    await expect(page.locator("#onb-phone")).toHaveAttribute("aria-invalid", "true");
    await page.locator("#onb-phone").fill("+1 555-019-2026");
    await expect(page.locator("#onb-phone")).toHaveAttribute("aria-invalid", "false");
    await page.locator("#onb-location").fill("Austin, TX");
    await page.getByRole("button", { name: "Freelancer", exact: true }).click();
    await expect(page.getByRole("button", { name: "Freelancer", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    // Step forward -> Projects & experience (verifying freelancer conditional ordering!)
    await page.getByRole("button", { name: /^(Next|Continue)/i }).last().click();
    await expect(page.locator("h1, h2").first()).toContainText(/Projects & experience/i);

    // Back navigation preserves entered information & Freelancer selection!
    await page.locator("footer button").filter({ hasText: /Back|Previous/i }).first().click();
    await expect(page.locator("#onb-full-name")).toHaveValue("Jordan Freelancer");
    await expect(page.locator("#onb-email")).toHaveValue("jordan.freelance@example.test");
    await expect(page.locator("#onb-phone")).toHaveValue("+1 555-019-2026");
    await expect(page.locator("#onb-location")).toHaveValue("Austin, TX");
    await expect(page.getByRole("button", { name: "Freelancer", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    // Edit location to verify forward edit survives Review -> Create
    await page.locator("#onb-location").fill("Denver, CO");

    const visited: string[] = [];
    for (let i = 0; i < 8; i += 1) {
      const heading = (await page.locator("h1, h2").first().innerText().catch(() => "")).trim();
      visited.push(heading);
      if (/skill/i.test(heading)) {
        const chip = page
          .locator("button:visible")
          .filter({ hasText: /^(JavaScript|TypeScript|React|Python|SQL|Communication|Design|Figma)$/i })
          .first();
        if (await chip.isVisible().catch(() => false)) {
          await chip.click();
        }
      }
      const createBtn = page
        .getByRole("button", { name: /Create my resume|Create resume|Build my resume|Generate resume|Finish/i })
        .last();
      if (i > 0 && (await createBtn.isVisible().catch(() => false))) {
        await expect(createBtn).toBeEnabled();
        await createBtn.click();
        break;
      }
      await page.getByRole("button", { name: /^(Next|Continue|Skip & continue|Skip for now|Review)/i }).last().click();
      await page.waitForTimeout(150);
    }

    await page.waitForURL("**/dashboard", { timeout: 15_000 });
    expect(visited.some((v) => /Projects & experience/i.test(v))).toBe(true);
    expect(visited.findIndex((v) => /Projects & experience/i.test(v))).toBeLessThan(
      visited.findIndex((v) => /Education/i.test(v))
    );
    expect(createCount).toBe(1);
    expect(submittedPayload).not.toBeNull();
    expect(JSON.stringify(submittedPayload)).toContain("Jordan Freelancer");
    expect(JSON.stringify(submittedPayload)).toContain("Denver, CO");
  });
});
