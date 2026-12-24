import { expect, test, type Page } from "@playwright/test";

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

function makeFullResume(uid: string, id: string, title: string, kind: "base" | "tailored", published: boolean) {
  const now = new Date().toISOString();
  return {
    id,
    user_id: uid,
    title,
    kind,
    revision: 2,
    job_title: kind === "tailored" ? "Product Engineer" : null,
    job_description: "TypeScript, Next.js, TanStack Query",
    published,
    publication_mode: published ? ("live" as const) : null,
    published_updated_at: published ? now : null,
    template_id: "classic" as const,
    spacing_mode: "auto" as const,
    tailored_content: {
      contact: {
        full_name: uid === "uid-user-a" ? "Alice Primary" : "Bob Secondary",
        email: `${uid}@example.test`,
        phone: "+91 62040 78366",
        location: "Kolkata, India",
        linkedin_url: "",
        github_url: "",
        portfolio_url: "",
        social_links: [],
      },
      qr_target_url: "",
      summary: `Resume summary belonging exclusively to ${uid}.`,
      experience: [
        {
          id: `exp-${id}`,
          user_id: uid,
          item_type: "experience",
          title: kind === "base" ? "Software Engineer" : "Senior Frontend Engineer",
          subtitle: "SkillBridge Labs",
          location: "Bengaluru",
          start_date: "Jan 2024",
          end_date: "Present",
          is_current: true,
          bullets: ["Optimized dashboard payloads and caching."],
          tags: ["TypeScript", "Next.js"],
          metadata: {},
          sort_order: 0,
          created_at: now,
          updated_at: now,
        },
      ],
      projects: [],
      education: [],
      skills: [
        {
          id: `skills-${id}`,
          user_id: uid,
          item_type: "skill",
          title: "Languages & Frameworks",
          subtitle: null,
          location: null,
          start_date: null,
          end_date: null,
          is_current: false,
          bullets: [],
          tags: ["TypeScript", "React", "Next.js"],
          metadata: {},
          sort_order: 1,
          created_at: now,
          updated_at: now,
        },
      ],
      certifications: [],
      achievements: [],
      languages: [],
      volunteer: [],
      publications: [],
      custom_sections: [],
    },
    diff_items: [],
    ats_score_before: 72,
    ats_score_after: 92,
    missing_skills: [],
    created_at: now,
    updated_at: now,
  };
}

function toSummaryItem(resume: ReturnType<typeof makeFullResume>) {
  return {
    id: resume.id,
    user_id: resume.user_id,
    title: resume.title,
    kind: resume.kind,
    revision: resume.revision,
    job_title: resume.job_title,
    template_id: resume.template_id,
    spacing_mode: resume.spacing_mode,
    ats_score_after: resume.ats_score_after,
    published: resume.published,
    publication_mode: resume.publication_mode,
    published_updated_at: resume.published_updated_at,
    created_at: resume.created_at,
    updated_at: resume.updated_at,
    preview_snippet: {
      full_name: resume.tailored_content.contact.full_name,
      contact_line: `Kolkata, India · ${resume.tailored_content.contact.email}`,
      summary: resume.tailored_content.summary,
      primary_role: `${resume.tailored_content.experience[0].title} — SkillBridge Labs`,
      primary_bullet: resume.tailored_content.experience[0].bullets[0],
      skill_tags: ["TypeScript", "React", "Next.js"],
      accent_color: "#34D399",
    },
  };
}

async function setupMockBackend(page: Page) {
  let activeUid = "uid-user-a";
  let activeEmail = "alice@example.test";
  let activeName = "Alice Primary";

  const resumesByUser = new Map<string, ReturnType<typeof makeFullResume>[]>([
    [
      "uid-user-a",
      [
        makeFullResume("uid-user-a", "11111111-1111-4111-8111-111111111111", "Alice Base Resume", "base", true),
        makeFullResume("uid-user-a", "22222222-2222-4222-8222-222222222222", "Alice Tailored Resume", "tailored", false),
      ],
    ],
    [
      "uid-user-b",
      [
        makeFullResume("uid-user-b", "33333333-3333-4333-8333-333333333333", "Bob Exclusive Resume", "base", false),
      ],
    ],
  ]);

  const counts = {
    resumesList: 0,
    resumesSummaryList: 0,
    resumeDetail: 0,
    resumePatch: 0,
    masterBank: 0,
    onboarding: 0,
    allApi: 0,
  };

  let forceConflictOnNextPatch = false;
  let forceServerErrorOnPatch = false;

  const setActiveAccount = (uid: string) => {
    activeUid = uid;
    if (uid === "uid-user-b") {
      activeEmail = "bob@example.test";
      activeName = "Bob Secondary";
    } else {
      activeEmail = "alice@example.test";
      activeName = "Alice Primary";
    }
  };

  await page.route("https://identitytoolkit.googleapis.com/**", async (route) => {
    const url = route.request().url();
    const raw = route.request().postData() ?? "{}";
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      parsed = {};
    }

    if (typeof parsed.email === "string" && parsed.email.includes("bob")) {
      setActiveAccount("uid-user-b");
    } else if (typeof parsed.email === "string" && parsed.email.includes("alice")) {
      setActiveAccount("uid-user-a");
    }

    const token = makeFakeJwt(activeUid, activeEmail, activeName);
    if (url.includes("accounts:signInWithPassword")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          kind: "identitytoolkit#VerifyPasswordResponse",
          localId: activeUid,
          email: activeEmail,
          displayName: activeName,
          idToken: token,
          registered: true,
          refreshToken: `refresh-${activeUid}`,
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
              localId: activeUid,
              email: activeEmail,
              displayName: activeName,
              emailVerified: true,
              validSince: "1700000000",
              lastLoginAt: String(Date.now()),
              createdAt: "1700000000000",
              providerUserInfo: [
                {
                  providerId: "password",
                  displayName: activeName,
                  email: activeEmail,
                  federatedId: activeEmail,
                  rawId: activeEmail,
                },
              ],
            },
          ],
        }),
      });
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });

  await page.route("https://securetoken.googleapis.com/**", async (route) => {
    const token = makeFakeJwt(activeUid, activeEmail, activeName);
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        access_token: token,
        expires_in: "3600",
        token_type: "Bearer",
        refresh_token: `refresh-${activeUid}`,
        id_token: token,
        user_id: activeUid,
        project_id: "demo-resume-buddy",
      }),
    });
  });

  await page.route("**/api/**", async (route) => {
    counts.allApi += 1;
    const req = route.request();
    const urlObj = new URL(req.url());
    const pathname = urlObj.pathname;
    const method = req.method();
    const list = resumesByUser.get(activeUid) ?? [];

    if (pathname === "/api/onboarding") {
      counts.onboarding += 1;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          needs_onboarding: false,
          completed: true,
          dismissed: false,
          resume_count: list.length,
          profile: {
            id: activeUid,
            email: activeEmail,
            full_name: activeName,
            phone: null,
            location: null,
            linkedin_url: null,
            github_url: null,
            portfolio_url: null,
            social_links: [],
            summary: null,
            languages: [],
            is_guest: false,
          },
          items: [],
        }),
      });
    }

    if (pathname === "/api/resumes" && method === "GET") {
      counts.resumesList += 1;
      const summaryOnly = urlObj.searchParams.get("view") === "summary";
      if (summaryOnly) counts.resumesSummaryList += 1;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          resumes: summaryOnly ? list.map(toSummaryItem) : list,
        }),
      });
    }

    if (pathname.startsWith("/api/resumes/")) {
      const id = pathname.split("/")[3];
      const match = list.find((r) => r.id === id);
      if (!match) {
        return route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ error: "Not found" }),
        });
      }

      if (method === "GET") {
        counts.resumeDetail += 1;
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ status: "ok", resume: match }),
        });
      }

      if (method === "PATCH") {
        counts.resumePatch += 1;
        if (forceServerErrorOnPatch) {
          return route.fulfill({
            status: 503,
            contentType: "application/json",
            body: JSON.stringify({ error: "Temporary service interruption." }),
          });
        }
        if (forceConflictOnNextPatch) {
          forceConflictOnNextPatch = false;
          return route.fulfill({
            status: 409,
            contentType: "application/json",
            body: JSON.stringify({ error: "This resume changed elsewhere. Reload before overwriting." }),
          });
        }
        const body = req.postDataJSON() as Record<string, unknown>;
        const updated = {
          ...match,
          title: typeof body.title === "string" ? body.title : match.title,
          template_id: typeof body.template_id === "string" ? body.template_id : match.template_id,
          spacing_mode: typeof body.spacing_mode === "string" ? body.spacing_mode : match.spacing_mode,
          tailored_content: body.tailored_content ?? match.tailored_content,
          diff_items: body.diff_items ?? match.diff_items,
          revision: match.revision + 1,
          updated_at: new Date().toISOString(),
        };
        const idx = list.findIndex((r) => r.id === id);
        if (idx >= 0) list[idx] = updated as ReturnType<typeof makeFullResume>;
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ status: "ok", resume: updated }),
        });
      }
    }

    if (pathname === "/api/master-bank") {
      counts.masterBank += 1;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          profile: {
            id: activeUid,
            email: activeEmail,
            full_name: activeName,
            phone: null,
            location: "Kolkata, India",
            linkedin_url: null,
            github_url: null,
            portfolio_url: null,
            social_links: [],
            summary: `Career summary for ${activeName}`,
            languages: [],
            is_guest: false,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          items: list[0]?.tailored_content.experience ?? [],
        }),
      });
    }

    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ status: "ok" }),
    });
  });

  return {
    counts,
    setForceConflict: (val: boolean) => {
      forceConflictOnNextPatch = val;
    },
    setForceServerError: (val: boolean) => {
      forceServerErrorOnPatch = val;
    },
    resetCounts: () => {
      counts.resumesList = 0;
      counts.resumesSummaryList = 0;
      counts.resumeDetail = 0;
      counts.resumePatch = 0;
      counts.masterBank = 0;
      counts.onboarding = 0;
      counts.allApi = 0;
    },
    signInViaUi: async (email: string) => {
      await page.goto("/sign-in?next=%2Fdashboard", { waitUntil: "networkidle" });
      await page.getByLabel("Email address").fill(email);
      await page.getByLabel("Password", { exact: true }).fill("synthetic-pass-42");
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await page.waitForURL("**/dashboard", { timeout: 15000 });
      await page.getByRole("heading", { name: "My Resumes", level: 1 }).waitFor({ state: "visible" });
    },
  };
}

test.describe("Centralized Caching, Lightweight Thumbnails, Offline Drafts & Account Isolation", () => {
  test("warm navigation hits query cache with zero refetches, uses slim thumbnails, and /help makes zero API calls", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const mock = await setupMockBackend(page);
    await mock.signInViaUi("alice@example.test");

    await expect(page.getByText("Alice Base Resume")).toBeVisible();
    await expect(page.getByText("Alice Tailored Resume")).toBeVisible();
    expect(mock.counts.resumesList).toBe(1);
    expect(mock.counts.resumesSummaryList).toBe(1);

    // Dashboard uses lightweight CSS thumbnails instead of mounting heavyweight A4 ResumeRenderer sheets
    expect(await page.locator(".resume-page-sheet").count()).toBe(0);

    // Switching dashboard filters and searching triggers zero network refetches
    const filterNav = page.getByRole("navigation", { name: "Filter resumes" });
    await filterNav.getByRole("button", { name: /Tailored/i }).click();
    await expect(page.getByText("Alice Tailored Resume")).toBeVisible();
    await filterNav.getByRole("button", { name: /Published/i }).click();
    await expect(page.getByText("Alice Base Resume")).toBeVisible();
    await filterNav.getByRole("button", { name: /^All\b/i }).click();
    expect(mock.counts.resumesList).toBe(1);

    // Client-side navigation to Career Profile and back to My Resumes uses TanStack Query cache
    await page.getByRole("link", { name: "Career Profile" }).first().click();
    await expect(page.getByRole("heading", { name: "Career Profile" })).toBeVisible();
    expect(mock.counts.masterBank).toBe(1);

    await page.getByRole("link", { name: "My Resumes" }).first().click();
    await expect(page.getByText("Alice Base Resume")).toBeVisible();
    expect(mock.counts.resumesList).toBe(1);

    await page.getByRole("link", { name: "Career Profile" }).first().click();
    await expect(page.getByRole("heading", { name: "Career Profile" })).toBeVisible();
    expect(mock.counts.masterBank).toBe(1);

    // Navigating to /help executes zero backend API requests
    mock.resetCounts();
    await page.getByRole("button", { name: /^Account menu/i }).click();
    await page.getByRole("menuitem", { name: /Support & FAQ/i }).click();
    await expect(page.getByRole("heading", { name: "Help Center" })).toBeVisible();
    expect(mock.counts.allApi).toBe(0);
  });

  test("persists unsaved edits in IndexedDB while offline, recovers on reload, and surfaces 409 conflicts", async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const mock = await setupMockBackend(page);
    await mock.signInViaUi("alice@example.test");

    await page.locator('a[href="/resumes/11111111-1111-4111-8111-111111111111"]').first().click();
    await page.waitForURL("**/resumes/11111111-1111-4111-8111-111111111111");
    await expect(page.getByLabel("Resume name")).toHaveValue("Alice Base Resume");
    await expect(page.getByRole("status").filter({ hasText: "All changes saved" })).toBeVisible();

    // Switch browser offline -> edit -> IndexedDB keeps draft + UI reports Offline state
    await context.setOffline(true);
    await page.getByLabel("Resume name").fill("Alice Offline Draft");
    await expect(
      page.getByRole("status").filter({ hasText: "Offline — changes saved on this device." })
    ).toBeVisible();

    const storedRecord = await page.evaluate(async () => {
      return new Promise<{ uid: string; title: string; dirty: boolean } | null>((resolve) => {
        const req = window.indexedDB.open("rb_workspace_drafts_v1");
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("resume_drafts", "readonly");
          const allReq = tx.objectStore("resume_drafts").getAll();
          allReq.onsuccess = () => {
            const rows = (allReq.result ?? []) as Array<{
              uid: string;
              resumeId: string;
              dirty: boolean;
              updatedAtMs?: number;
              draft: { title: string };
            }>;
            const val = rows
              .filter(
                (r) =>
                  r.uid === "uid-user-a" &&
                  r.resumeId === "11111111-1111-4111-8111-111111111111"
              )
              .sort((a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0))[0];
            db.close();
            resolve(val ? { uid: val.uid, title: val.draft.title, dirty: val.dirty } : null);
          };
          allReq.onerror = () => resolve(null);
        };
        req.onerror = () => resolve(null);
      });
    });

    expect(storedRecord).toEqual({
      uid: "uid-user-a",
      title: "Alice Offline Draft",
      dirty: true,
    });

    // Simulate closing/reloading page before cloud sync completed; return online and reload
    await context.setOffline(false);
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByLabel("Resume name")).toHaveValue("Alice Offline Draft");
    await expect(page.getByRole("status").filter({ hasText: "All changes saved" })).toBeVisible({
      timeout: 8000,
    });

    // Simulate 409 optimistic revision conflict -> blocks silent overwrite cleanly
    mock.setForceConflict(true);
    await page.getByLabel("Resume name").fill("Alice Conflicting Edit");
    await expect(page.getByRole("status").filter({ hasText: "Newer version available" })).toBeVisible({
      timeout: 8000,
    });
  });

  test("wipes QueryClient cache and IndexedDB drafts on sign-out and prevents cross-user leakage", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const mock = await setupMockBackend(page);
    await mock.signInViaUi("alice@example.test");
    await expect(page.getByText("Alice Base Resume")).toBeVisible();

    // Seed an unsaved IndexedDB draft for Alice before signing out (cloud PATCH returns 503)
    await page.locator('a[href="/resumes/11111111-1111-4111-8111-111111111111"]').first().click();
    await page.waitForURL("**/resumes/11111111-1111-4111-8111-111111111111");
    await expect(page.getByLabel("Resume name")).toHaveValue("Alice Base Resume");
    await expect(page.getByRole("status").filter({ hasText: "All changes saved" })).toBeVisible();

    mock.setForceServerError(true);
    await page.getByLabel("Resume name").fill("Alice Unsaved Secret");
    await expect(page.getByRole("status").filter({ hasText: "Reconnecting…" })).toBeVisible({
      timeout: 5000,
    });
    await expect(page.getByRole("status").filter({ hasText: "Couldn't save changes" })).toBeVisible({
      timeout: 18000,
    });

    const preSignOutCount = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const req = window.indexedDB.open("rb_workspace_drafts_v1");
          req.onsuccess = () => {
            const db = req.result;
            const tx = db.transaction("resume_drafts", "readonly");
            const countReq = tx.objectStore("resume_drafts").count();
            countReq.onsuccess = () => {
              db.close();
              resolve(countReq.result);
            };
          };
          req.onerror = () => resolve(0);
        })
    );
    expect(preSignOutCount).toBe(1);

    // Sign out from AccountMenu -> verifies IndexedDB clears User A records immediately
    await page.getByRole("button", { name: /^Account menu/i }).click();
    await page.getByRole("menuitem", { name: /Sign Out/i }).click();
    mock.setForceServerError(false);

    await expect
      .poll(async () =>
        page.evaluate(
          () =>
            new Promise<number>((resolve) => {
              const req = window.indexedDB.open("rb_workspace_drafts_v1");
              req.onsuccess = () => {
                const db = req.result;
                if (!db.objectStoreNames.contains("resume_drafts")) {
                  db.close();
                  resolve(0);
                  return;
                }
                const tx = db.transaction("resume_drafts", "readonly");
                const countReq = tx.objectStore("resume_drafts").count();
                countReq.onsuccess = () => {
                  db.close();
                  resolve(countReq.result);
                };
              };
              req.onerror = () => resolve(0);
            })
        )
      )
      .toBe(0);

    // Sign in as Bob -> sees ONLY Bob Exclusive Resume, zero Alice leaks
    await mock.signInViaUi("bob@example.test");
    await expect(page.getByText("Bob Exclusive Resume")).toBeVisible();
    await expect(page.getByText("Alice Base Resume")).toHaveCount(0);
  });
});
