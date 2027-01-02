import { expect, test, type Page } from "@playwright/test";

const VIEWPORTS_ALL_14 = [
  { width: 320, height: 568, kind: "mobile" },
  { width: 360, height: 800, kind: "mobile" },
  { width: 375, height: 812, kind: "mobile" },
  { width: 390, height: 844, kind: "mobile" },
  { width: 412, height: 915, kind: "mobile" },
  { width: 430, height: 932, kind: "mobile" },
  { width: 768, height: 1024, kind: "tablet" },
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

async function setupAuthenticatedProfileBackend(page: Page) {
  const uid = "synthetic-user-vinay";
  const email = "vinay@example.test";
  const displayName = "Vinay Kumar";
  const fakeJwt = makeFakeJwt(uid, email, displayName);
  const now = new Date().toISOString();

  const db = {
    failNextProfilePatch: false,
    profilePatchCount: 0,
    profile: {
      id: uid,
      email: "contact@example.test",
      full_name: "Vinay Kumar",
      phone: "+91 62040 78366",
      location: "Kolkata, India",
      linkedin_url: "https://linkedin.com/in/heyvinay",
      github_url: "https://github.com/heyvinay-lab",
      portfolio_url: "https://portfolio.heyvinay.in",
      social_links: [
        {
          id: "11111111-1111-4111-8111-111111111111",
          label: "LeetCode",
          url: "https://leetcode.com/u/heyvinay",
        },
      ],
      summary: "B.Tech CSE undergraduate focused on full-stack TypeScript products.",
      languages: [
        { name: "English", proficiency: "Fluent" },
        { name: "Hindi", proficiency: "Native" },
      ],
      is_guest: false,
      onboarding_completed_at: now,
      onboarding_dismissed_at: null,
      created_at: now,
      updated_at: now,
    },
    items: [
      {
        id: "22222222-2222-4222-8222-222222222201",
        user_id: uid,
        item_type: "education",
        title: "B.Tech — Computer Science & Engineering",
        subtitle: "Budge Budge Institute of Technology",
        location: "Kolkata",
        start_date: "2023",
        end_date: "2027",
        is_current: true,
        bullets: ["Coursework: DSA, OS, DBMS"],
        tags: ["Computer Science"],
        metadata: { gpa_or_score: "CGPA: 7.45 / 10" },
        sort_order: 0,
        created_at: now,
        updated_at: now,
      },
      {
        id: "22222222-2222-4222-8222-222222222202",
        user_id: uid,
        item_type: "experience",
        title: "Product Engineering Intern",
        subtitle: "SkillBridge Labs",
        location: "Remote",
        start_date: "May 2026",
        end_date: "July 2026",
        is_current: false,
        bullets: ["Shipped selectable A4 PDF export."],
        tags: ["Next.js", "TypeScript"],
        metadata: { employment_type: "Internship" },
        sort_order: 0,
        created_at: now,
        updated_at: now,
      },
      {
        id: "22222222-2222-4222-8222-222222222203",
        user_id: uid,
        item_type: "skill",
        title: "Programming Languages",
        subtitle: null,
        location: null,
        start_date: null,
        end_date: null,
        is_current: false,
        bullets: [],
        tags: ["TypeScript", "Python"],
        metadata: {},
        sort_order: 0,
        created_at: now,
        updated_at: now,
      },
    ],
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
              providerUserInfo: [{ providerId: "password", displayName, email }],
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
        profile: db.profile,
        items: db.items,
      }),
    })
  );

  await page.route("**/api/resumes*", async (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ status: "ok", resumes: [] }),
    })
  );

  let nextUuidCounter = 10;
  await page.route("**/api/master-bank*", async (route) => {
    const req = route.request();
    const method = req.method();
    const ts = new Date().toISOString();

    if (method === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", profile: db.profile, items: db.items }),
      });
    }

    if (method === "POST") {
      const body = req.postDataJSON() as Record<string, unknown>;
      const incomingItems = Array.isArray(body.items) ? body.items : [body];
      if (body.profile && typeof body.profile === "object") {
        db.profile = { ...db.profile, ...(body.profile as Record<string, unknown>), updated_at: ts };
      }
      const created = incomingItems.map((entry: Record<string, unknown>) => {
        nextUuidCounter += 1;
        return {
          id: `33333333-3333-4333-8333-${String(nextUuidCounter).padStart(12, "0")}`,
          user_id: uid,
          item_type: entry.item_type,
          title: entry.title,
          subtitle: entry.subtitle ?? null,
          location: entry.location ?? null,
          start_date: entry.start_date ?? null,
          end_date: entry.end_date ?? null,
          is_current: Boolean(entry.is_current),
          bullets: Array.isArray(entry.bullets) ? entry.bullets : [],
          tags: Array.isArray(entry.tags) ? entry.tags : [],
          metadata: entry.metadata ?? {},
          sort_order: typeof entry.sort_order === "number" ? entry.sort_order : db.items.length,
          created_at: ts,
          updated_at: ts,
        };
      });
      db.items.push(...(created as typeof db.items));
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", profile: db.profile, items: created }),
      });
    }

    if (method === "PATCH") {
      const body = req.postDataJSON() as Record<string, unknown>;
      if (body.kind === "profile") {
        db.profilePatchCount += 1;
        if (db.failNextProfilePatch) {
          db.failNextProfilePatch = false;
          return route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ error: "Simulated database outage." }),
          });
        }
        db.profile = { ...db.profile, ...(body.profile as Record<string, unknown>), updated_at: ts };
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ status: "ok", profile: db.profile }),
        });
      }

      if (body.kind === "item") {
        const id = body.id as string;
        const updates = body.updates as Record<string, unknown>;
        const idx = db.items.findIndex((item) => item.id === id);
        if (idx === -1) {
          return route.fulfill({
            status: 404,
            contentType: "application/json",
            body: JSON.stringify({ error: "Not found" }),
          });
        }
        db.items[idx] = { ...db.items[idx], ...updates, updated_at: ts };
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ status: "ok", item: db.items[idx] }),
        });
      }

      if (body.kind === "reorder") {
        const updates = body.items as Array<{ id: string; sort_order: number }>;
        for (const u of updates) {
          const item = db.items.find((entry) => entry.id === u.id);
          if (item) item.sort_order = u.sort_order;
        }
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ status: "ok", updated_count: updates.length }),
        });
      }
    }

    if (method === "DELETE") {
      const id = new URL(req.url()).searchParams.get("id");
      db.items = db.items.filter((item) => item.id !== id);
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", deleted_id: id }),
      });
    }

    return route.fulfill({ status: 400, contentType: "application/json", body: "{}" });
  });

  await page.route("**/api/ingest-resume*", async (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: "ok",
        source_type: "raw_text",
        total_pages: null,
        extracted_char_count: 140,
        provider_used: "gemini",
        model: "gemini-2.5-flash",
        auto_saved: false,
        draft: {
          profile: {
            full_name: "Vinay Kumar",
            email: "newemail@example.test",
            phone: null,
            location: null,
            linkedin_url: null,
            github_url: null,
            portfolio_url: null,
            summary: null,
            languages: [],
          },
          items: [
            {
              item_type: "experience",
              title: "Product Engineering Intern",
              subtitle: "SkillBridge Labs",
              location: "Remote",
              start_date: "May 2026",
              end_date: "July 2026",
              is_current: false,
              bullets: ["Shipped selectable A4 PDF export."],
              tags: ["Next.js", "TypeScript"],
              metadata: {},
              sort_order: 0,
            },
            {
              item_type: "achievement",
              title: "Dean's Academic Merit Award",
              subtitle: "MAKAUT University",
              location: null,
              start_date: "2026",
              end_date: null,
              is_current: false,
              bullets: ["Top 5% academic standing."],
              tags: [],
              metadata: {},
              sort_order: 0,
            },
          ],
        },
      }),
    })
  );

  await page.goto("/sign-in?next=%2Fprofile", { waitUntil: "networkidle" });
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("synthetic-pass-42");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/profile", { timeout: 15000 });
  await page.getByRole("heading", { name: "Career Profile", level: 1 }).waitFor({ state: "visible" });

  return db;
}

test.describe("Career Profile & Master Bank Redesign (/profile)", () => {
  test("desktop workspace architecture, info popover, validation, autosave retry, section draft preservation, CRUD confirmation, skills, links & import review", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error" && !msg.text().includes("status of 500")) {
        errors.push(msg.text());
      }
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    const db = await setupAuthenticatedProfileBackend(page);

    // 1. Navbar untouched + Breadcrumb & permanent lock banner removed
    const globalNavHeader = page.locator("header");
    expect((await globalNavHeader.boundingBox())?.height).toBe(74);
    await expect(page.locator("nav[aria-label='Breadcrumb']")).toHaveCount(0);
    await expect(page.getByText("Permanent source of truth:")).toHaveCount(0);

    // 2. Compact header + Info Popover with Escape focus restoration
    const profileHeader = page.getByTestId("career-profile-header");
    await expect(profileHeader).toContainText("All changes saved");
    const infoBtn = page.getByRole("button", { name: "How Career Profile works" });
    await infoBtn.click();
    const popover = page.getByRole("dialog", { name: /privacy and resume isolation/i });
    await expect(popover).toContainText("will not change this profile unless you explicitly choose");
    await page.keyboard.press("Escape");
    await expect(popover).toBeHidden();
    await expect(infoBtn).toBeFocused();

    // 3. Two-column proportions (~22-26% left, ~74-78% right)
    const sidebarBox = await page.getByRole("navigation", { name: "Career Profile sections" }).boundingBox();
    const workspaceBox = await page.getByTestId("career-profile-workspace").boundingBox();
    expect(sidebarBox!.width).toBeGreaterThanOrEqual(220);
    expect(sidebarBox!.width).toBeLessThanOrEqual(290);
    expect(workspaceBox!.width).toBeGreaterThanOrEqual(960);

    // 4. Personal Information inline email validation & international phone persistence + reload
    const workspace = page.getByTestId("career-profile-workspace");
    const emailInput = page.getByLabel("Email Address");
    await emailInput.fill("bad-email");
    await expect(workspace.getByRole("alert")).toContainText("Enter a valid email address.");
    const patchCallsBeforeInvalid = db.profilePatchCount;
    await page.waitForTimeout(1000);
    expect(db.profilePatchCount).toBe(patchCallsBeforeInvalid);

    await emailInput.fill("vinay.contact@example.test");
    await page.getByLabel("Phone Number").fill("+44 20 7946 0958");
    await expect(profileHeader).toContainText("Unsaved changes");
    await expect(profileHeader).toContainText("All changes saved", { timeout: 4000 });
    expect(db.profile.phone).toBe("+44 20 7946 0958");
    expect(db.profile.email).toBe("vinay.contact@example.test");

    // 5. Summary save failure preserves draft + Retry recovers cleanly
    const nav = page.getByRole("navigation", { name: "Career Profile sections" });
    await nav.getByRole("button", { name: /Professional Summary/ }).click();
    db.failNextProfilePatch = true;
    const summaryBox = page.getByLabel("Baseline Career Summary");
    await summaryBox.fill("Senior systems builder focused on resilient UX and accessible exports.");
    await expect(page.getByRole("button", { name: /Couldn't save — retry/i })).toBeVisible({
      timeout: 4000,
    });
    await expect(summaryBox).toHaveValue(
      "Senior systems builder focused on resilient UX and accessible exports."
    );
    await page.getByRole("button", { name: /Couldn't save — retry/i }).click();
    await expect(page.getByText("All changes saved")).toBeVisible({ timeout: 4000 });

    // 6. Unsaved entry draft stays intact when switching sections
    await nav.getByRole("button", { name: /Work Experience/ }).click();
    await page.getByRole("button", { name: "Add Experience" }).click();
    await page.getByLabel(/Role \/ Job Title/).fill("Draft Internship Role");
    await nav.getByRole("button", { name: /Links & Profiles/ }).click();
    await nav.getByRole("button", { name: /Work Experience/ }).click();
    await expect(page.getByLabel(/Role \/ Job Title/)).toHaveValue("Draft Internship Role");
    await page.getByRole("button", { name: "Cancel" }).click();

    // 7. Links & Profiles rejects unsafe protocols and accepts valid URLs
    await nav.getByRole("button", { name: /Links & Profiles/ }).click();
    await page.getByRole("button", { name: "Add link" }).click();
    await page.locator("#new-link-url").fill("javascript:alert(1)");
    await page.getByRole("button", { name: "Save Link", exact: true }).click();
    await expect(workspace.getByRole("alert")).toContainText("Enter a valid website URL");
    await page.locator("#new-link-url").fill("dribbble.com/heyvinay");
    await page.getByRole("button", { name: "Save Link", exact: true }).click();
    await expect(page.getByText("All changes saved")).toBeVisible({ timeout: 4000 });

    // 8. Education date-range validation, graduation-only display, no empty dividers/verified claim, Delete confirmation & More menu a11y
    await nav.getByRole("button", { name: /Education/ }).click();
    await expect(workspace).not.toContainText(/verified grades/i);

    // Next / Previous pagination works cleanly from Education -> Work Experience -> Education
    const pagination = page.getByRole("navigation", { name: "Section navigation" });
    await expect(pagination.getByRole("button", { name: "Links & Profiles" })).toBeVisible();
    await expect(pagination.getByRole("button", { name: "Work Experience" })).toBeVisible();
    await pagination.getByRole("button", { name: "Work Experience" }).click();
    await expect(page.getByRole("heading", { name: "Work Experience", level: 2 })).toBeVisible();
    await page.getByRole("navigation", { name: "Section navigation" }).getByRole("button", { name: "Education" }).click();
    await expect(page.getByRole("heading", { name: "Education", level: 2 })).toBeVisible();

    await page.getByRole("button", { name: "Add Education" }).click();
    await page.getByLabel(/Degree \/ Field of Study/).fill("M.Tech Computer Science");
    await page.getByLabel("Start Date").fill("2026");
    await page.getByLabel("Graduation Date").fill("2024");
    await page.locator("form").getByRole("button", { name: "Add Education" }).click();
    await expect(workspace.getByRole("alert")).toContainText("End date cannot be earlier than start date.");
    await page.getByLabel("Graduation Date").fill("2028");
    await page.locator("form").getByRole("button", { name: "Add Education" }).click();
    await expect(page.getByRole("heading", { name: "M.Tech Computer Science" })).toBeVisible();

    // More actions menu closes on Escape and returns focus to trigger before Delete confirmation
    const moreBtn = page.getByRole("button", { name: "More actions for M.Tech Computer Science" });
    await moreBtn.click();
    await expect(page.getByRole("menuitem", { name: "Delete" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menuitem", { name: "Delete" })).toHaveCount(0);
    await expect(moreBtn).toBeFocused();

    await moreBtn.click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    const deleteDialog = page.getByRole("alertdialog");
    await expect(deleteDialog).toBeVisible();
    await expect(deleteDialog.getByRole("button", { name: "Cancel" })).toBeFocused();
    await deleteDialog.getByRole("button", { name: "Remove Entry" }).click();
    await expect(page.getByRole("heading", { name: "M.Tech Computer Science" })).toHaveCount(0);

    // 9. Skills duplicate prevention & Enter-key addition
    await nav.getByRole("button", { name: /Technical Skills/ }).click();
    const addSkillInput = page.getByPlaceholder(/Add to Programming Languages/);
    await addSkillInput.fill("TypeScript");
    await addSkillInput.press("Enter");
    await expect(workspace.getByRole("alert")).toContainText("This skill already exists.");
    await addSkillInput.fill("Rust");
    await addSkillInput.press("Enter");
    await expect(page.getByRole("button", { name: "Rust", exact: true })).toBeVisible();

    // 10. Global Add Entry dropdown opens target section & focuses input
    await page.getByRole("button", { name: "Add Entry" }).click();
    await page.getByRole("menuitem", { name: "Add Project" }).click();
    await expect(page.getByRole("heading", { name: "Projects", level: 2 })).toBeVisible();
    await expect(page.getByLabel(/Project Name/)).toBeFocused();
    await page.getByRole("button", { name: "Cancel" }).click();

    // 11. Import Resume review screen detects duplicates & avoids silent overwrite
    await page.getByRole("button", { name: "Import Resume" }).click();
    await page
      .getByPlaceholder(/Paste your entire resume/i)
      .fill(
        "Vinay Kumar - Product Engineering Intern at SkillBridge Labs - Shipped selectable A4 PDF export - Dean's Academic Merit Award at MAKAUT University 2026."
      );
    await page.getByRole("button", { name: "Extract & Review" }).click();
    const importDialog = page.getByRole("dialog", { name: "AI Import to Profile" });
    await expect(importDialog.getByText("Already in Profile")).toBeVisible();
    await expect(importDialog.getByLabel("Select Product Engineering Intern")).not.toBeChecked();
    await expect(importDialog.getByLabel("Select Dean's Academic Merit Award")).toBeChecked();
    await importDialog.getByRole("button", { name: "Confirm & Import Selected" }).click();
    await expect(importDialog).toBeHidden();
    await expect(nav.getByRole("button", { name: /Achievements\s*1/ })).toBeVisible();
    expect(db.profile.email).toBe("vinay.contact@example.test");

    // 12. Dark mode switch via Account Menu Appearance (no duplicate floating switcher on authenticated pages)
    await expect(page.getByRole("radiogroup", { name: "Color theme" })).toHaveCount(0);
    await page.getByRole("button", { name: /Account menu/i }).click();
    const appearance = page.getByRole("group", { name: "Account appearance preference" });
    await appearance.getByRole("button", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await appearance.getByRole("button", { name: "Light" }).click();
    await page.keyboard.press("Escape");

    // 13. Unrelated pages preserved (/dashboard, /preview)
    await page.goto("/dashboard", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "My Resumes", level: 1 })).toBeVisible();
    await page.goto("/preview", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Templates", level: 1 })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("renders cleanly across all 14 viewports with mobile bottom sheet section selector and 0px horizontal overflow", async ({
    page,
  }) => {
    await setupAuthenticatedProfileBackend(page);

    for (const vp of VIEWPORTS_ALL_14) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(80);
      const layoutMetrics = await page.evaluate(() => {
        const nav = document.querySelector('nav[aria-label="Career Profile sections"]');
        return {
          scrollWidth: document.documentElement.scrollWidth,
          hasSidebarInternalScroll: nav ? nav.scrollHeight > nav.clientHeight + 2 : false,
        };
      });
      expect(layoutMetrics.scrollWidth, `Zero horizontal overflow at ${vp.width}x${vp.height}`).toBe(
        vp.width
      );
      expect(
        layoutMetrics.hasSidebarInternalScroll,
        `No internal sidebar scrollbar at ${vp.width}x${vp.height}`
      ).toBe(false);
    }

    // Mobile section selector bottom sheet & Escape restoration
    await page.setViewportSize({ width: 390, height: 844 });
    const selectorBtn = page.locator('button[aria-controls="profile-mobile-section-sheet"]');
    await expect(selectorBtn).toBeVisible();
    expect((await selectorBtn.boundingBox())!.height).toBeGreaterThanOrEqual(44);

    await selectorBtn.click();
    const sheet = page.getByRole("dialog", { name: "Choose profile section" });
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: /Projects/i }).click();
    await expect(sheet).toBeHidden();
    await expect(page.getByRole("heading", { name: "Projects", level: 2 })).toBeVisible();
    await expect(selectorBtn).toBeFocused();

    // Ensure mobile section pagination stays comfortably inside the scrolled viewport without floating overlaps
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const nextPaginationBtn = page
      .getByRole("navigation", { name: "Section navigation" })
      .getByRole("button", { name: "Technical Skills" });
    const nextBtnBox = await nextPaginationBtn.boundingBox();
    expect(nextBtnBox).not.toBeNull();
    expect(nextBtnBox!.height).toBeGreaterThanOrEqual(44);
    expect(nextBtnBox!.y + nextBtnBox!.height).toBeLessThanOrEqual(844);
  });
});
