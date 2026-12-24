import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const UID = "uid-w41-alice";
const EMAIL = "alice@example.test";
const NAME = "Alice Wave41";
const RESUME_ID = "11111111-1111-4111-8111-111111111111";
const TAILORED_ID = "22222222-2222-4222-8222-222222222222";
const COPY_ID = "44444444-4444-4444-8444-444444444444";

function makeFakeJwt() {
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
    user_id: UID,
    sub: UID,
    iat: now,
    exp: now + 3600,
    email: EMAIL,
    email_verified: true,
    name: NAME,
    firebase: { identities: { email: [EMAIL] }, sign_in_provider: "password" },
  });
  return `${header}.${payload}.test-signature`;
}

interface MockResume {
  id: string;
  user_id: string;
  title: string;
  kind: "base" | "tailored" | "manual";
  revision: number;
  job_title: string | null;
  job_description: string | null;
  published: boolean;
  publication_mode: "live" | null;
  template_id: "classic";
  spacing_mode: "auto" | "compact" | "standard" | "comfortable";
  tailored_content: Record<string, unknown>;
  diff_items: unknown[];
  ats_score_before: number | null;
  ats_score_after: number | null;
  missing_skills: string[];
  created_at: string;
  updated_at: string;
}

function makeResume(id: string, title: string, kind: "base" | "tailored" = "base"): MockResume {
  const now = new Date().toISOString();
  return {
    id,
    user_id: UID,
    title,
    kind,
    revision: 2,
    job_title: kind === "tailored" ? "Staff Frontend Engineer" : null,
    job_description:
      kind === "tailored"
        ? "TypeScript, Next.js, PostgreSQL, observability, design systems."
        : null,
    published: kind === "tailored",
    publication_mode: kind === "tailored" ? "live" : null,
    template_id: "classic",
    spacing_mode: kind === "tailored" ? "compact" : "auto",
    tailored_content: {
      contact: {
        full_name: NAME,
        email: EMAIL,
        phone: "+1 555-010-2020",
        location: "Bengaluru, India",
        linkedin_url: "",
        github_url: "",
        portfolio_url: "",
        social_links: [],
      },
      qr_target_url: "",
      summary: `Initial summary for ${title}.`,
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
      layout: {
        section_order: ["summary", "experience", "skills", "education"],
        hidden_sections: ["volunteer"],
        font: "default",
        font_size: 9.5,
        accent_color: "#0F766E",
        margin_mm: 12,
        section_gap: 14,
        line_height: 1.25,
        fit_mode: kind === "tailored" ? "compact" : "auto",
        paper_size: "a4",
      },
      ...(kind === "tailored"
        ? { analysis_snapshot: { version: 1, resume_id: id, resume_version: 2, overall_ats_score: 91 } }
        : {}),
    },
    diff_items: [],
    ats_score_before: kind === "tailored" ? 72 : null,
    ats_score_after: 91,
    missing_skills: [],
    created_at: now,
    updated_at: now,
  };
}

function createDeferred<T = void>() {
  let resolve!: (val: T | PromiseLike<T>) => void;
  let reject!: (err?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function setupContextBackend(context: BrowserContext) {
  const store = new Map<string, MockResume>([
    [RESUME_ID, makeResume(RESUME_ID, "Original Title A", "base")],
    [TAILORED_ID, makeResume(TAILORED_ID, "Tailored Staff Engineer", "tailored")],
  ]);
  const patchHistory: Array<{ id: string; revision: number; title: string }> = [];
  const createPayloads: Array<Record<string, unknown>> = [];
  let patchInterceptor:
    | ((body: Record<string, unknown>, id: string) => Promise<{ status: number; body: unknown } | null>)
    | null = null;
  let getDetailInterceptor:
    | ((id: string) => Promise<{ status: number; body: unknown } | null>)
    | null = null;

  await context.route("https://identitytoolkit.googleapis.com/**", async (route) => {
    const url = route.request().url();
    const token = makeFakeJwt();
    if (url.includes("accounts:signInWithPassword")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          kind: "identitytoolkit#VerifyPasswordResponse",
          localId: UID,
          email: EMAIL,
          displayName: NAME,
          idToken: token,
          registered: true,
          refreshToken: `refresh-${UID}`,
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
              localId: UID,
              email: EMAIL,
              displayName: NAME,
              emailVerified: true,
              validSince: "1700000000",
              lastLoginAt: String(Date.now()),
              createdAt: "1700000000000",
              providerUserInfo: [
                { providerId: "password", displayName: NAME, email: EMAIL, rawId: EMAIL },
              ],
            },
          ],
        }),
      });
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });

  await context.route("https://securetoken.googleapis.com/**", async (route) => {
    const token = makeFakeJwt();
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        access_token: token,
        expires_in: "3600",
        token_type: "Bearer",
        refresh_token: `refresh-${UID}`,
        id_token: token,
        user_id: UID,
        project_id: "demo-resume-buddy",
      }),
    });
  });

  await context.route("**/api/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const method = req.method();
    const p = url.pathname;

    if (p === "/api/profile" && method === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          profile: { id: UID, full_name: NAME, email: EMAIL, onboarding_completed_at: new Date().toISOString() },
        }),
      });
    }
    if (p === "/api/master-bank" && method === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", items: [] }),
      });
    }
    if (p === "/api/resumes" && method === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", resumes: Array.from(store.values()) }),
      });
    }
    if (p === "/api/resumes" && method === "POST") {
      const body = JSON.parse(req.postData() ?? "{}") as Record<string, unknown>;
      createPayloads.push(body);
      const sourceId = typeof body.source_resume_id === "string" ? body.source_resume_id : null;
      const source = sourceId ? store.get(sourceId) : undefined;
      const doc = (body.document ?? source?.tailored_content ?? {}) as Record<string, unknown>;
      const created: MockResume = {
        id: COPY_ID,
        user_id: UID,
        title: String(body.title ?? "Untitled copy"),
        kind: body.resume_kind === "tailored" ? "tailored" : "manual",
        revision: 1,
        job_title: typeof body.job_title === "string" ? body.job_title : null,
        job_description: typeof body.job_description === "string" ? body.job_description : null,
        published: false,
        publication_mode: null,
        template_id: "classic",
        spacing_mode: (body.spacing_mode as MockResume["spacing_mode"]) ?? "auto",
        tailored_content: doc,
        diff_items: [],
        ats_score_before: null,
        ats_score_after: 88,
        missing_skills: [],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      store.set(COPY_ID, created);
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", resume: created }),
      });
    }

    const match = p.match(/^\/api\/resumes\/([^/]+)$/);
    if (match) {
      const id = match[1];
      if (method === "GET") {
        if (getDetailInterceptor) {
          const custom = await getDetailInterceptor(id);
          if (custom) {
            return route.fulfill({
              status: custom.status,
              contentType: "application/json",
              body: JSON.stringify(custom.body),
            });
          }
        }
        const found = store.get(id);
        if (!found) {
          return route.fulfill({
            status: 404,
            contentType: "application/json",
            body: JSON.stringify({ error: "Not found" }),
          });
        }
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ status: "ok", resume: found }),
        });
      }
      if (method === "PATCH") {
        const body = JSON.parse(req.postData() ?? "{}") as Record<string, unknown>;
        patchHistory.push({
          id,
          revision: Number(body.revision ?? 0),
          title: String(body.title ?? ""),
        });
        if (patchInterceptor) {
          const custom = await patchInterceptor(body, id);
          if (custom) {
            return route.fulfill({
              status: custom.status,
              contentType: "application/json",
              body: JSON.stringify(custom.body),
            });
          }
        }
        const existing = store.get(id);
        if (!existing) {
          return route.fulfill({
            status: 404,
            contentType: "application/json",
            body: JSON.stringify({ error: "Not found" }),
          });
        }
        if (typeof body.revision === "number" && body.revision !== existing.revision) {
          return route.fulfill({
            status: 409,
            contentType: "application/json",
            body: JSON.stringify({ error: "Revision conflict" }),
          });
        }
        const updated: MockResume = {
          ...existing,
          revision: existing.revision + 1,
          title: typeof body.title === "string" ? body.title : existing.title,
          template_id: (body.template_id as "classic") ?? existing.template_id,
          spacing_mode: (body.spacing_mode as MockResume["spacing_mode"]) ?? existing.spacing_mode,
          tailored_content:
            (body.tailored_content as Record<string, unknown>) ?? existing.tailored_content,
          diff_items: (body.diff_items as unknown[]) ?? existing.diff_items,
          updated_at: new Date().toISOString(),
        };
        store.set(id, updated);
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ status: "ok", resume: updated }),
        });
      }
    }

    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ status: "ok" }),
    });
  });

  return {
    store,
    patchHistory,
    createPayloads,
    setPatchInterceptor: (fn: typeof patchInterceptor) => {
      patchInterceptor = fn;
    },
    setGetDetailInterceptor: (fn: typeof getDetailInterceptor) => {
      getDetailInterceptor = fn;
    },
    signInViaUi: async (page: Page) => {
      await page.goto("/sign-in", { waitUntil: "load" });
      await page.getByLabel("Email address").fill(EMAIL);
      await page.locator('input[name="password"]').fill("synthetic-password-123");
      await page.getByRole("button", { name: /^Sign in$/i }).click();
      await page.waitForURL("**/dashboard", { timeout: 15_000 });
    },
  };
}

async function readIdbBranches(page: Page, resumeId: string) {
  return page.evaluate(
    ({ uid, targetResumeId }) =>
      new Promise<Array<{ key: string; baseRevision: number; dirty: boolean; title: string }>>((resolve) => {
        const req = indexedDB.open("rb_workspace_drafts_v1");
        req.onerror = () => resolve([]);
        req.onsuccess = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains("resume_drafts")) {
            db.close();
            resolve([]);
            return;
          }
          const tx = db.transaction("resume_drafts", "readonly");
          const allReq = tx.objectStore("resume_drafts").getAll();
          allReq.onsuccess = () => {
            const rows = (allReq.result ?? []) as Array<{
              key: string;
              uid: string;
              resumeId: string;
              baseRevision: number;
              dirty: boolean;
              draft?: { title?: string };
            }>;
            db.close();
            resolve(
              rows
                .filter((r) => r.uid === uid && r.resumeId === targetResumeId)
                .map((r) => ({
                  key: r.key,
                  baseRevision: r.baseRevision,
                  dirty: r.dirty,
                  title: r.draft?.title ?? "",
                }))
            );
          };
          allReq.onerror = () => {
            db.close();
            resolve([]);
          };
        };
      }),
    { uid: UID, targetResumeId: resumeId }
  );
}

test.describe("Wave 4.1 — Browser Persistence & Concurrency Races", () => {
  test("Fix 1: A→B→Undo A during delayed PATCH B reconciles A on server and never falsely claims saved", async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const mock = await setupContextBackend(context);
    await mock.signInViaUi(page);

    await page.goto(`/resumes/${RESUME_ID}`, { waitUntil: "load" });
    await expect(page.getByLabel("Resume name")).toHaveValue("Original Title A");
    await expect(page.getByRole("status").filter({ hasText: "All changes saved" })).toBeVisible();

    const patchBGate = createDeferred<void>();
    const patchBArrived = createDeferred<void>();
    let firstPatch = true;
    mock.setPatchInterceptor(async (body, id) => {
      if (firstPatch) {
        firstPatch = false;
        patchBArrived.resolve();
        await patchBGate.promise;
        const current = mock.store.get(id)!;
        const updated = {
          ...current,
          revision: current.revision + 1,
          title: String(body.title ?? ""),
        };
        mock.store.set(id, updated);
        return { status: 200, body: { status: "ok", resume: updated } };
      }
      return null;
    });

    await page.getByLabel("Resume name").fill("Edited Title B");
    await page.getByRole("button", { name: "Save now" }).click();
    await patchBArrived.promise;

    // Undo back to A while PATCH B is STILL in flight
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByLabel("Resume name")).toHaveValue("Original Title A");

    // Must NOT claim "All changes saved" while B is still in flight
    await expect(page.getByRole("status").filter({ hasText: "All changes saved" })).toHaveCount(0);

    // IndexedDB must hold desired state A (dirty: true)
    await expect
      .poll(async () => (await readIdbBranches(page, RESUME_ID)).some((r) => r.dirty && r.title === "Original Title A"))
      .toBe(true);

    // Release delayed PATCH B ack -> client must immediately rebase and PATCH A at rev 3
    patchBGate.resolve();
    await expect(page.getByRole("status").filter({ hasText: "All changes saved" })).toBeVisible({
      timeout: 8000,
    });
    expect(mock.store.get(RESUME_ID)?.title).toBe("Original Title A");
    expect(mock.store.get(RESUME_ID)?.revision).toBe(4);
    expect(mock.patchHistory.map((p) => `${p.title}@r${p.revision}`)).toEqual([
      "Edited Title B@r2",
      "Original Title A@r3",
    ]);
    await expect.poll(async () => (await readIdbBranches(page, RESUME_ID)).length).toBe(0);

    await context.close();
  });

  test("Fix 1b: A→B→Undo A→Redo B and A→B→Undo A→edit C during delayed PATCH B reconcile cleanly", async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const mock = await setupContextBackend(context);
    await mock.signInViaUi(page);

    await page.goto(`/resumes/${RESUME_ID}`, { waitUntil: "load" });
    await expect(page.getByLabel("Resume name")).toHaveValue("Original Title A");

    const patchBGate = createDeferred<void>();
    const patchBArrived = createDeferred<void>();
    let holdNext = true;
    mock.setPatchInterceptor(async (body, id) => {
      if (holdNext) {
        holdNext = false;
        patchBArrived.resolve();
        await patchBGate.promise;
        const cur = mock.store.get(id)!;
        const updated = { ...cur, revision: cur.revision + 1, title: String(body.title ?? "") };
        mock.store.set(id, updated);
        return { status: 200, body: { status: "ok", resume: updated } };
      }
      return null;
    });

    await page.getByLabel("Resume name").fill("Edited Title B");
    await page.getByRole("button", { name: "Save now" }).click();
    await patchBArrived.promise;

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByLabel("Resume name")).toHaveValue("Original Title A");
    await page.getByRole("button", { name: "Redo" }).click();
    await expect(page.getByLabel("Resume name")).toHaveValue("Edited Title B");

    patchBGate.resolve();
    await expect(page.getByRole("status").filter({ hasText: "All changes saved" })).toBeVisible({
      timeout: 8000,
    });
    expect(mock.patchHistory.length).toBe(1);
    expect(mock.store.get(RESUME_ID)?.title).toBe("Edited Title B");
    expect(mock.store.get(RESUME_ID)?.revision).toBe(3);

    // Now test A→B→Undo A→edit C
    const patch2Gate = createDeferred<void>();
    const patch2Arrived = createDeferred<void>();
    holdNext = true;
    mock.setPatchInterceptor(async (body, id) => {
      if (holdNext) {
        holdNext = false;
        patch2Arrived.resolve();
        await patch2Gate.promise;
        const cur = mock.store.get(id)!;
        const updated = { ...cur, revision: cur.revision + 1, title: String(body.title ?? "") };
        mock.store.set(id, updated);
        return { status: 200, body: { status: "ok", resume: updated } };
      }
      return null;
    });

    await page.getByLabel("Resume name").fill("Temp Title X");
    await page.getByRole("button", { name: "Save now" }).click();
    await patch2Arrived.promise;
    await page.getByRole("button", { name: "Undo" }).click();
    await page.getByLabel("Resume name").fill("Final Title C");
    patch2Gate.resolve();

    await expect(page.getByRole("status").filter({ hasText: "All changes saved" })).toBeVisible({
      timeout: 8000,
    });
    expect(mock.store.get(RESUME_ID)?.title).toBe("Final Title C");
    expect(mock.store.get(RESUME_ID)?.revision).toBe(5);

    await context.close();
  });

  test("Fix 2: two offline tabs + legacy v1 record all survive close/reopen as selectable recoverable branches", async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const tab1 = await context.newPage();
    const mock = await setupContextBackend(context);
    await mock.signInViaUi(tab1);

    // Pre-seed legacy v1 record before opening editor (forces v1 -> v2 schema upgrade)
    await tab1.evaluate(
      ({ uid, resumeId, resume }) =>
        new Promise<void>((resolve) => {
          const del = indexedDB.deleteDatabase("rb_workspace_drafts_v1");
          const seed = () => {
            const req = indexedDB.open("rb_workspace_drafts_v1", 1);
            req.onupgradeneeded = () => {
              const db = req.result;
              const store = db.createObjectStore("resume_drafts", { keyPath: "key" });
              store.createIndex("by_uid", "uid", { unique: false });
            };
            req.onsuccess = () => {
              const db = req.result;
              const tx = db.transaction("resume_drafts", "readwrite");
              tx.objectStore("resume_drafts").put({
                key: `${uid}:${resumeId}`,
                uid,
                resumeId,
                baseRevision: 2,
                localRevision: 1,
                schemaVersion: 1,
                dirty: true,
                payloadHash: "legacy-v1-hash",
                updatedAtMs: 1_000,
                draft: { ...resume, title: "Legacy v1 Branch" },
              });
              tx.oncomplete = () => {
                db.close();
                resolve();
              };
            };
          };
          del.onsuccess = seed;
          del.onerror = seed;
          del.onblocked = seed;
        }),
      { uid: UID, resumeId: RESUME_ID, resume: mock.store.get(RESUME_ID)! }
    );

    const tab2 = await context.newPage();
    await context.setOffline(false);
    await tab1.goto(`/resumes/${RESUME_ID}`, { waitUntil: "load" });
    await tab2.goto(`/resumes/${RESUME_ID}`, { waitUntil: "load" });
    await expect(tab1.getByLabel("Resume name")).toBeVisible();
    await expect(tab2.getByLabel("Resume name")).toBeVisible();

    await context.setOffline(true);
    await tab1.getByLabel("Resume name").fill("Offline Tab 1 Variant");
    await tab2.getByLabel("Resume name").fill("Offline Tab 2 Variant");

    await expect
      .poll(async () => (await readIdbBranches(tab1, RESUME_ID)).map((b) => b.title).sort(), {
        timeout: 5000,
      })
      .toEqual(["Legacy v1 Branch", "Offline Tab 1 Variant", "Offline Tab 2 Variant"]);

    await tab1.close();
    await tab2.close();

    // Reopen fresh tab online -> must upgrade cleanly & surface all 3 drafts in conflict dialog
    await context.setOffline(false);
    const reopened = await context.newPage();
    await reopened.goto(`/resumes/${RESUME_ID}`, { waitUntil: "load" });
    await expect(reopened.getByRole("status").filter({ hasText: "Newer version available" })).toBeVisible({
      timeout: 8000,
    });
    await reopened.getByRole("button", { name: "Review", exact: true }).click();
    const dialog = reopened.getByRole("dialog");
    await expect(dialog.getByText(/Recovered offline drafts \(3\)/)).toBeVisible();
    await expect(dialog.getByRole("button", { name: /Legacy v1 Branch/ })).toBeVisible();
    await expect(dialog.getByRole("button", { name: /Offline Tab 1 Variant/ })).toBeVisible();
    await expect(dialog.getByRole("button", { name: /Offline Tab 2 Variant/ })).toBeVisible();

    await context.close();
  });

  test("Fix 3: keepServerVersion preserves conflict/local draft on 503, 401, and stale revision, then succeeds on fresh retry", async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const mock = await setupContextBackend(context);
    await mock.signInViaUi(page);

    await page.goto(`/resumes/${RESUME_ID}`, { waitUntil: "load" });
    await expect(page.getByLabel("Resume name")).toHaveValue("Original Title A");

    // Advance server to rev 3 and force 409 on PATCH
    const serverRev3 = { ...mock.store.get(RESUME_ID)!, revision: 3, title: "Server Authoritative Rev 3" };
    mock.store.set(RESUME_ID, serverRev3);

    await page.getByLabel("Resume name").fill("Local Unsaved Work");
    await page.getByRole("button", { name: "Save now" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Newer version available" })).toBeVisible({
      timeout: 8000,
    });

    await page.getByRole("button", { name: "Review", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    // 1) GET fails with 503
    mock.setGetDetailInterceptor(async () => ({ status: 503, body: { error: "DB down" } }));
    await dialog.getByRole("button", { name: "Keep latest saved version" }).click();
    await expect(dialog.getByRole("alert")).toContainText("Your local edits were preserved");
    await expect(dialog).toBeVisible();
    expect((await readIdbBranches(page, RESUME_ID)).some((b) => b.title === "Local Unsaved Work")).toBe(true);

    // 2) GET fails with 401 -> surfaces Sign in link while keeping conflict dialog & Retry
    mock.setGetDetailInterceptor(async () => ({ status: 401, body: { error: "Expired" } }));
    await dialog.getByRole("button", { name: "Keep latest saved version" }).click();
    await expect(dialog.getByRole("alert")).toContainText("session expired");
    await expect(page.locator('a[href="/sign-in"]')).toBeVisible();
    await expect(dialog).toBeVisible();

    // 3) GET returns stale revision (1 < 3)
    mock.setGetDetailInterceptor(async () => ({
      status: 200,
      body: { status: "ok", resume: { ...serverRev3, revision: 1, title: "Stale Server" } },
    }));
    await dialog.getByRole("button", { name: "Keep latest saved version" }).click();
    await expect(dialog.getByRole("alert")).toContainText("older revision");
    await expect(dialog).toBeVisible();

    // 4) GET succeeds with authoritative rev 3 -> dialog closes, draft updates cleanly
    mock.setGetDetailInterceptor(null);
    await dialog.getByRole("button", { name: "Keep latest saved version" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByLabel("Resume name")).toHaveValue("Server Authoritative Rev 3");
    await expect(page.getByRole("status").filter({ hasText: "All changes saved" })).toBeVisible();

    await context.close();
  });

  test("Fix 4: delayed hydration read never overwrites edits typed before read finishes", async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const mock = await setupContextBackend(context);
    await mock.signInViaUi(page);

    // Seed dirty draft on IDB first
    await page.evaluate(
      ({ uid, resumeId, resume }) =>
        new Promise<void>((resolve) => {
          const req = indexedDB.open("rb_workspace_drafts_v1", 2);
          req.onupgradeneeded = () => {
            const db = req.result;
            const s = db.objectStoreNames.contains("resume_drafts")
              ? req.transaction!.objectStore("resume_drafts")
              : db.createObjectStore("resume_drafts", { keyPath: "key" });
            if (!s.indexNames.contains("by_uid")) s.createIndex("by_uid", "uid", { unique: false });
            if (!s.indexNames.contains("by_uid_resume")) {
              s.createIndex("by_uid_resume", ["uid", "resumeId"], { unique: false });
            }
          };
          req.onsuccess = () => {
            const db = req.result;
            const tx = db.transaction("resume_drafts", "readwrite");
            tx.objectStore("resume_drafts").put({
              key: `${uid}:${resumeId}:writer-old`,
              uid,
              resumeId,
              writerId: "writer-old",
              baseRevision: 2,
              localRevision: 3,
              schemaVersion: 2,
              dirty: true,
              payloadHash: "delayed-hydration-hash",
              updatedAtMs: Date.now(),
              draft: { ...resume, title: "Delayed Recovered Draft" },
            });
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
          };
        }),
      { uid: UID, resumeId: RESUME_ID, resume: mock.store.get(RESUME_ID)! }
    );

    // Delay the first indexedDB.open call (initial hydration read) behind an explicit gate
    // so subsequent user writes open normally while hydration is still pending.
    await page.addInitScript(() => {
      let release!: () => void;
      const gate = new Promise<void>((res) => {
        release = res;
      });
      (window as unknown as Record<string, unknown>).__releaseHydration = release;
      const origOpen = IDBFactory.prototype.open;
      let delayedFirstOpen = false;
      IDBFactory.prototype.open = function (...args: Parameters<IDBFactory["open"]>) {
        const req = origOpen.apply(this, args);
        if (!delayedFirstOpen && args[0] === "rb_workspace_drafts_v1") {
          delayedFirstOpen = true;
          const origOnSuccessSetter = Object.getOwnPropertyDescriptor(
            IDBRequest.prototype,
            "onsuccess"
          )?.set;
          let savedHandler: ((ev: Event) => void) | null = null;
          Object.defineProperty(req, "onsuccess", {
            configurable: true,
            get: () => savedHandler,
            set: (fn) => {
              savedHandler = fn;
              origOnSuccessSetter?.call(req, (ev: Event) => {
                void gate.then(() => {
                  savedHandler?.call(req, ev);
                });
              });
            },
          });
        }
        return req;
      };
    });

    await page.goto(`/resumes/${RESUME_ID}`, { waitUntil: "load" });
    await page.getByLabel("Resume name").fill("Typed Before Hydration");

    // Release delayed hydration read
    await page.evaluate(() => {
      (window as unknown as { __releaseHydration?: () => void }).__releaseHydration?.();
    });

    await expect(page.getByRole("status").filter({ hasText: "Newer version available" })).toBeVisible({
      timeout: 8000,
    });
    // Typed edits MUST be preserved (never clobbered by "Delayed Recovered Draft")
    await expect(page.getByLabel("Resume name")).toHaveValue("Typed Before Hydration");
    expect(mock.patchHistory.length).toBe(0);

    await context.close();
  });

  test("Fix 5: 401 + QuotaExceededError in both completion orders keeps truthful combined copy and /sign-in + Retry sync visible", async ({
    browser,
  }) => {
    for (const order of ["401_first", "quota_first"] as const) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      const mock = await setupContextBackend(context);
      await mock.signInViaUi(page);

      await page.goto(`/resumes/${RESUME_ID}`, { waitUntil: "load" });
      await expect(page.getByLabel("Resume name")).toHaveValue("Original Title A");

      // Inject controlled QuotaExceededError with optional delay gate for completion ordering
      await page.addInitScript((mode) => {
        let releaseQuota!: () => void;
        (window as unknown as Record<string, unknown>).__quotaGate = new Promise<void>((res) => {
          releaseQuota = res;
        });
        (window as unknown as Record<string, unknown>).__releaseQuota = releaseQuota;
        const origPut = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore["put"]>) {
          if (mode === "quota_first") {
            throw new DOMException("Quota exceeded", "QuotaExceededError");
          }
          const req = origPut.apply(this, args);
          void ((window as unknown as Record<string, unknown>).__quotaGate as Promise<void>).then(() => {
            // Throw quota via synthetic error event on reauth test once 401 arrived
          });
          return req;
        };
      }, order);

      await page.reload({ waitUntil: "load" });
      await expect(page.getByLabel("Resume name")).toHaveValue("Original Title A");

      if (order === "401_first") {
        // Override put dynamically so put throws QuotaExceededError on next write after 401
        await page.evaluate(() => {
          const origPut = IDBObjectStore.prototype.put;
          IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore["put"]>) {
            if (args[0] && typeof args[0] === "object" && "draft" in args[0]) {
              const title = (args[0] as { draft?: { title?: string } }).draft?.title ?? "";
              if (title.includes("After 401")) {
                throw new DOMException("Quota exceeded", "QuotaExceededError");
              }
            }
            return origPut.apply(this, args);
          };
        });
      }

      mock.setPatchInterceptor(async () => ({ status: 401, body: { error: "Session expired" } }));

      await page.getByLabel("Resume name").fill(order === "401_first" ? "Edit Order 1" : "Quota First Edit");
      await page.getByRole("button", { name: "Save now" }).click();

      await expect(page.locator('a[href="/sign-in"]')).toBeVisible({ timeout: 8000 });
      await expect(page.getByRole("button", { name: "Retry sync" })).toBeVisible();

      if (order === "401_first") {
        // Now trigger delayed quota failure AFTER reauth state is already active
        await page.getByLabel("Resume name").fill("After 401 Quota Fail");
      }

      const statusEl = page.locator("header").getByRole("status");
      await expect(statusEl).toContainText("Sign in again to sync");
      await expect(statusEl).toContainText("not backed up");
      await expect(page.locator('a[href="/sign-in"]')).toBeVisible();
      await expect(page.getByRole("button", { name: "Retry sync" })).toBeVisible();

      // Reauthenticate -> retry recovers cleanly
      mock.setPatchInterceptor(null);
      await page.getByRole("button", { name: "Retry sync" }).click();
      await expect(page.getByRole("status").filter({ hasText: "All changes saved" })).toBeVisible({
        timeout: 8000,
      });

      await context.close();
    }
  });

  test("Fix 6: clean-tab broadcast followed by local edit during deferred GET populates server conflict details", async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const mock = await setupContextBackend(context);
    await mock.signInViaUi(page);

    await page.goto(`/resumes/${RESUME_ID}`, { waitUntil: "load" });
    await expect(page.getByLabel("Resume name")).toHaveValue("Original Title A");

    const fetchArrived = createDeferred<void>();
    const fetchGate = createDeferred<void>();
    const remoteRev3: MockResume = {
      ...mock.store.get(RESUME_ID)!,
      revision: 3,
      title: "Remote Tab Rev 3 Title",
      tailored_content: {
        ...mock.store.get(RESUME_ID)!.tailored_content,
        summary: "Updated remotely by another tab.",
      },
    };
    mock.setGetDetailInterceptor(async () => {
      fetchArrived.resolve();
      await fetchGate.promise;
      return { status: 200, body: { status: "ok", resume: remoteRev3 } };
    });

    // Post BroadcastChannel message while tab is clean
    await page.evaluate(
      ({ uid, resumeId }) => {
        const ch = new BroadcastChannel("rb-draft-sync");
        ch.postMessage({ uid, resumeId, revision: 3 });
        ch.close();
      },
      { uid: UID, resumeId: RESUME_ID }
    );
    await fetchArrived.promise;

    // Type locally while deferred GET is still paused
    await page.getByLabel("Resume name").fill("Local Edit During Broadcast");
    fetchGate.resolve();

    await expect(page.getByRole("status").filter({ hasText: "Newer version available" })).toBeVisible({
      timeout: 8000,
    });
    await page.getByRole("button", { name: "Review", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Remote Tab Rev 3 Title");
    await expect(dialog).toContainText("Revision 3");
    await expect(dialog).toContainText("Resume title");
    await expect(dialog).toContainText("Professional summary");

    await context.close();
  });

  test("Fix 7: Save-as-Copy on tailored resume preserves kind/job_title/job_description/spacing/layout, keeps copy private, and leaves original intact", async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const mock = await setupContextBackend(context);
    await mock.signInViaUi(page);

    await page.goto(`/resumes/${TAILORED_ID}`, { waitUntil: "load" });
    await expect(page.getByLabel("Resume name")).toHaveValue("Tailored Staff Engineer");

    // Trigger 409 conflict on tailored resume
    const serverTailored = mock.store.get(TAILORED_ID)!;
    mock.store.set(TAILORED_ID, { ...serverTailored, revision: 3, title: "Tailored Staff Engineer Server" });
    await page.getByLabel("Resume name").fill("Tailored Staff Engineer Local Edit");
    await page.getByRole("button", { name: "Save now" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Newer version available" })).toBeVisible({
      timeout: 8000,
    });

    await page.getByRole("button", { name: "Review", exact: true }).click();
    await page.getByRole("button", { name: "Save my changes as a copy" }).click();
    await page.waitForURL(`**/resumes/${COPY_ID}`, { timeout: 10_000 });

    expect(mock.createPayloads.length).toBe(1);
    const sent = mock.createPayloads[0];
    expect(sent.resume_kind).toBe("tailored");
    expect(sent.job_title).toBe("Staff Frontend Engineer");
    expect(sent.job_description).toContain("TypeScript, Next.js, PostgreSQL");
    expect(sent.spacing_mode).toBe("compact");
    expect(sent.source_resume_id).toBe(TAILORED_ID);
    expect("id" in sent).toBe(false);
    expect("user_id" in sent).toBe(false);
    expect("published" in sent).toBe(false);
    expect("analysis_snapshot" in ((sent.document as Record<string, unknown>) ?? {})).toBe(false);

    // Original unchanged; created copy is private with fresh revision 1 and metadata intact
    expect(mock.store.get(TAILORED_ID)?.title).toBe("Tailored Staff Engineer Server");
    expect(mock.store.get(TAILORED_ID)?.published).toBe(true);
    const copy = mock.store.get(COPY_ID)!;
    expect(copy.kind).toBe("tailored");
    expect(copy.job_title).toBe("Staff Frontend Engineer");
    expect(copy.job_description).toContain("TypeScript, Next.js, PostgreSQL");
    expect(copy.published).toBe(false);
    expect(copy.revision).toBe(1);

    // Reload reopened copy and confirm editor renders saved title cleanly
    await page.reload({ waitUntil: "load" });
    await expect(page.getByLabel("Resume name")).toHaveValue("Tailored Staff Engineer Local Edit (copy)");

    await context.close();
  });
});
