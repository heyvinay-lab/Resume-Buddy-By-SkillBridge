import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const UID = "uid-w42-alice";
const EMAIL = "w42.alice@example.test";
const NAME = "Alice Wave42";
const RESUME_ID = "11111111-1111-4111-8111-111111111111";
const RESUME_B_ID = "22222222-2222-4222-8222-222222222222";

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

function makeResume(id: string, title: string, revision = 10): MockResume {
  const now = new Date().toISOString();
  return {
    id,
    user_id: UID,
    title,
    kind: "base",
    revision,
    job_title: null,
    job_description: null,
    published: false,
    publication_mode: null,
    template_id: "classic",
    spacing_mode: "auto",
    tailored_content: {
      contact: {
        full_name: NAME,
        email: EMAIL,
        phone: "+1 555-010-2026",
        location: "Bengaluru, India",
        linkedin_url: "",
        github_url: "",
        portfolio_url: "",
        social_links: [],
      },
      qr_target_url: "",
      summary: `Summary for ${title}.`,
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
    diff_items: [],
    ats_score_before: null,
    ats_score_after: 88,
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
    [RESUME_ID, makeResume(RESUME_ID, "Server Rev 10 Base", 10)],
    [RESUME_B_ID, makeResume(RESUME_B_ID, "Resume B Clean", 4)],
  ]);
  let getDetailCount = 0;
  let patchInterceptor:
    | ((body: Record<string, unknown>, id: string) => Promise<{ status: number; body: unknown } | null>)
    | null = null;
  let getDetailInterceptor:
    | ((id: string, callIndex: number) => Promise<{ status: number; body: unknown } | null>)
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
          profile: {
            id: UID,
            full_name: NAME,
            email: EMAIL,
            onboarding_completed_at: new Date().toISOString(),
          },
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

    const match = p.match(/^\/api\/resumes\/([^/]+)$/);
    if (match) {
      const id = match[1];
      if (method === "GET") {
        const callIndex = ++getDetailCount;
        if (getDetailInterceptor) {
          const custom = await getDetailInterceptor(id, callIndex);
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
    getDetailCount: () => getDetailCount,
    resetDetailCount: () => {
      getDetailCount = 0;
    },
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

async function seedBranches(
  page: Page,
  branches: Array<{
    key: string;
    writerId?: string;
    baseRevision: number;
    localRevision: number;
    payloadHash: string;
    title: string;
    resumeId?: string;
    resume: MockResume;
  }>
) {
  await page.evaluate(
    ({ uid, items }) =>
      new Promise<void>((resolve) => {
        const req = indexedDB.open("rb_workspace_drafts_v1");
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
          const store = tx.objectStore("resume_drafts");
          for (const item of items) {
            store.put({
              key: item.key,
              uid,
              resumeId: item.resumeId ?? item.resume.id,
              ...(item.writerId ? { writerId: item.writerId } : {}),
              baseRevision: item.baseRevision,
              lastConfirmedRevision: item.baseRevision,
              localRevision: item.localRevision,
              schemaVersion: 2,
              dirty: true,
              payloadHash: item.payloadHash,
              updatedAtMs: Date.now(),
              draft: { ...item.resume, title: item.title, revision: item.baseRevision },
            });
          }
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
        };
      }),
    { uid: UID, items: branches }
  );
}

async function readIdbBranches(page: Page, resumeId: string) {
  return page.evaluate(
    ({ uid, targetResumeId }) =>
      new Promise<
        Array<{ key: string; writerId?: string; baseRevision: number; localRevision: number; title: string; payloadHash: string }>
      >((resolve) => {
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
              writerId?: string;
              baseRevision: number;
              localRevision?: number;
              payloadHash: string;
              draft?: { title?: string };
            }>;
            db.close();
            resolve(
              rows
                .filter((r) => r.uid === uid && r.resumeId === targetResumeId)
                .map((r) => ({
                  key: r.key,
                  writerId: r.writerId,
                  baseRevision: r.baseRevision,
                  localRevision: r.localRevision ?? 0,
                  title: r.draft?.title ?? "",
                  payloadHash: r.payloadHash,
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

test.describe("Wave 4.2 — Adversarial Persistence & Timing Races", () => {
  test("W42-01: conflict cleanup preserves branch updated after conflict review opened (even at same baseRevision)", async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const mock = await setupContextBackend(context);
    await mock.signInViaUi(page);

    const serverBase = mock.store.get(RESUME_ID)!;
    const branchKey = `${UID}:${RESUME_ID}:writer-other`;
    const branch2Key = `${UID}:${RESUME_ID}:writer-unrelated`;
    await seedBranches(page, [
      {
        key: branchKey,
        writerId: "writer-other",
        baseRevision: 9,
        localRevision: 1,
        payloadHash: "hash-initial-conflict",
        title: "Old Conflict Branch",
        resume: serverBase,
      },
      {
        key: branch2Key,
        writerId: "writer-unrelated",
        baseRevision: 9,
        localRevision: 2,
        payloadHash: "hash-unrelated",
        title: "Unrelated Writer Branch",
        resume: serverBase,
      },
    ]);

    await page.goto(`/resumes/${RESUME_ID}`, { waitUntil: "load" });
    await expect(page.getByRole("status").filter({ hasText: "Newer version available" })).toBeVisible({
      timeout: 8000,
    });

    await page.getByRole("button", { name: "Review", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("button", { name: /Old Conflict Branch/ })).toBeVisible();
    await dialog.getByRole("button", { name: /Old Conflict Branch/ }).click();

    // Another tab/writer updates the EXACT selected branch key AFTER conflict review opened!
    await seedBranches(page, [
      {
        key: branchKey,
        writerId: "writer-other",
        baseRevision: 9,
        localRevision: 9,
        payloadHash: "hash-updated-after-review",
        title: "Newer Branch Written During Review",
        resume: serverBase,
      },
    ]);

    await dialog.getByRole("button", { name: "Keep latest saved version" }).click();

    // Newer branch AND unrelated branch MUST survive!
    await expect
      .poll(async () => (await readIdbBranches(page, RESUME_ID)).map((b) => b.title).sort())
      .toContain("Newer Branch Written During Review");
    const after = await readIdbBranches(page, RESUME_ID);
    expect(after.some((b) => b.title === "Newer Branch Written During Review")).toBe(true);
    expect(after.some((b) => b.title === "Unrelated Writer Branch")).toBe(true);

    // Reload confirms newer branch is still discoverable
    await page.reload({ waitUntil: "load" });
    await expect(page.getByRole("status").filter({ hasText: "Newer version available" })).toBeVisible({
      timeout: 8000,
    });
    await page.getByRole("button", { name: "Review", exact: true }).click();
    await expect(page.getByRole("dialog")).toContainText("Newer Branch Written During Review");

    await context.close();
  });

  test("W42-02: delayed historical hydration cannot falsely mark failed current edits DURABLE", async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const mock = await setupContextBackend(context);
    await mock.signInViaUi(page);

    const serverBase = mock.store.get(RESUME_ID)!;
    await seedBranches(page, [
      {
        key: `${UID}:${RESUME_ID}:writer-historical`,
        writerId: "writer-historical",
        baseRevision: 10,
        localRevision: 2,
        payloadHash: "hash-historical",
        title: "Historical Recovered Draft",
        resume: serverBase,
      },
    ]);

    // Delay initial hydration read AND fail active user backup put with QuotaExceededError
    await page.addInitScript(() => {
      let release!: () => void;
      const gate = new Promise<void>((res) => {
        release = res;
      });
      (window as unknown as Record<string, unknown>).__releaseHydration = release;
      const origOpen = IDBFactory.prototype.open;
      let openCount = 0;
      let delayedHydrationOpen = false;
      IDBFactory.prototype.open = function (...args: Parameters<IDBFactory["open"]>) {
        const req = origOpen.apply(this, args);
        if (args[0] === "rb_workspace_drafts_v1") {
          openCount += 1;
        }
        // Open #1 belongs to AuthProvider session-fence activation; pause Open #2
        // (the hydration sequence in useResumeDraft) so saveLocalResumeDraft (#3) hits
        // QuotaExceededError and 401 arrives strictly BEFORE hydration finishes.
        if (!delayedHydrationOpen && args[0] === "rb_workspace_drafts_v1" && openCount === 2) {
          delayedHydrationOpen = true;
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
                void gate.then(() => savedHandler?.call(req, ev));
              });
            },
          });
        }
        return req;
      };
      IDBObjectStore.prototype.put = function () {
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      };
    });

    await page.goto(`/resumes/${RESUME_ID}`, { waitUntil: "load" });
    await page.getByLabel("Resume name").fill("Active Unbacked Typing");

    // Verify failure registered BEFORE historical hydration completes
    const headerStatus = page.locator("header").getByRole("status");
    await expect(headerStatus).toContainText(/not backed up/i, { timeout: 5000 });

    // Complete historical hydration now
    await page.evaluate(() => {
      (window as unknown as { __releaseHydration?: () => void }).__releaseHydration?.();
    });

    // Must keep active draft, surface previous draft availability, and NEVER falsely claim backed up!
    await expect(page.getByLabel("Resume name")).toHaveValue("Active Unbacked Typing");
    await expect(headerStatus).toContainText(/not backed up/i);
    await expect(headerStatus).not.toContainText(/saved on this device/i);
    await expect(headerStatus).toContainText(/previous draft is available/i);
    await expect(page.getByRole("button", { name: "Review", exact: true })).toBeVisible();

    await context.close();
  });

  test("W42-02-F: 401 auth expiration + failed local backup during delayed hydration preserves both auth and conflict actions", async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const mock = await setupContextBackend(context);
    await mock.signInViaUi(page);

    const serverBase = mock.store.get(RESUME_ID)!;
    await seedBranches(page, [
      {
        key: `${UID}:${RESUME_ID}:writer-hist-auth`,
        writerId: "writer-hist-auth",
        baseRevision: 10,
        localRevision: 2,
        payloadHash: "hash-hist-auth",
        title: "Old Backup Draft",
        resume: serverBase,
      },
    ]);

    await page.addInitScript(() => {
      let release!: () => void;
      const gate = new Promise<void>((res) => {
        release = res;
      });
      (window as unknown as Record<string, unknown>).__releaseHydration = release;
      const origOpen = IDBFactory.prototype.open;
      let openCount = 0;
      let delayedHydrationOpen = false;
      IDBFactory.prototype.open = function (...args: Parameters<IDBFactory["open"]>) {
        const req = origOpen.apply(this, args);
        if (args[0] === "rb_workspace_drafts_v1") {
          openCount += 1;
        }
        // Open #1 belongs to AuthProvider session-fence activation; pause Open #2
        // (the hydration sequence in useResumeDraft) so saveLocalResumeDraft (#3) hits
        // QuotaExceededError and 401 arrives strictly BEFORE hydration finishes.
        if (!delayedHydrationOpen && args[0] === "rb_workspace_drafts_v1" && openCount === 2) {
          delayedHydrationOpen = true;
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
                void gate.then(() => savedHandler?.call(req, ev));
              });
            },
          });
        }
        return req;
      };
      IDBObjectStore.prototype.put = function () {
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      };
    });

    mock.setPatchInterceptor(async () => ({ status: 401, body: { error: "Expired" } }));
    await page.goto(`/resumes/${RESUME_ID}`, { waitUntil: "load" });
    await page.getByLabel("Resume name").fill("Typing While Unauthed");
    await page.getByRole("button", { name: "Save now" }).click();
    await expect(page.locator('a[href="/sign-in"]')).toBeVisible({ timeout: 8000 });

    await page.evaluate(() => {
      (window as unknown as { __releaseHydration?: () => void }).__releaseHydration?.();
    });

    const headerStatus = page.locator("header").getByRole("status");
    await expect(headerStatus).toContainText(/sign in again/i);
    await expect(headerStatus).toContainText(/not backed up/i);
    await expect(page.locator('a[href="/sign-in"]')).toBeVisible();
    await expect(page.getByRole("button", { name: "Review", exact: true })).toBeVisible();

    await context.close();
  });

  test("W42-03: broadcast announcing revision 12 ignores stale revision 10 fetch response and duplicate broadcasts stay bounded", async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const mock = await setupContextBackend(context);
    mock.store.set(RESUME_ID, makeResume(RESUME_ID, "Server Rev 7 Base", 7));
    await mock.signInViaUi(page);

    await page.goto(`/resumes/${RESUME_ID}`, { waitUntil: "load" });
    await expect(page.getByLabel("Resume name")).toHaveValue("Server Rev 7 Base");
    mock.resetDetailCount();

    const rev12Ready = createDeferred<boolean>();
    let serveRev12 = false;
    mock.setGetDetailInterceptor(async () => {
      if (!serveRev12) {
        return {
          status: 200,
          body: {
            status: "ok",
            resume: makeResume(RESUME_ID, "Stale Response Rev 9", 9),
          },
        };
      }
      await rev12Ready.promise;
      return {
        status: 200,
        body: {
          status: "ok",
          resume: makeResume(RESUME_ID, "Authoritative Rev 12", 12),
        },
      };
    });

    // Announce rev 12 while server responds with stale rev 9 (7 < 9 < 12) -> MUST NOT accept rev 9!
    await page.evaluate(
      ({ uid, resumeId }) => {
        const ch = new BroadcastChannel("rb-draft-sync");
        ch.postMessage({ uid, resumeId, revision: 12 });
        ch.close();
      },
      { uid: UID, resumeId: RESUME_ID }
    );

    await expect.poll(() => mock.getDetailCount()).toBeGreaterThanOrEqual(1);
    await expect(page.getByLabel("Resume name")).toHaveValue("Server Rev 7 Base");
    await expect(page.getByLabel("Resume name")).not.toHaveValue("Stale Response Rev 9");

    // Duplicate rev 12 broadcast while already known must NOT trigger unbounded fetches
    const callsBeforeDup = mock.getDetailCount();
    await page.evaluate(
      ({ uid, resumeId }) => {
        const ch = new BroadcastChannel("rb-draft-sync");
        ch.postMessage({ uid, resumeId, revision: 12 });
        ch.postMessage({ uid, resumeId, revision: 11 });
        ch.close();
      },
      { uid: UID, resumeId: RESUME_ID }
    );
    expect(mock.getDetailCount()).toBe(callsBeforeDup);

    // When authoritative rev 12 becomes available, retry recovers cleanly
    serveRev12 = true;
    rev12Ready.resolve(true);
    await expect(page.getByLabel("Resume name")).toHaveValue("Authoritative Rev 12", {
      timeout: 8000,
    });

    await context.close();
  });

  test("W42-04: keepServerVersion rejects rev 10 response when rev 12 broadcast arrives while retrieval is in flight", async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const mock = await setupContextBackend(context);
    await mock.signInViaUi(page);

    await page.goto(`/resumes/${RESUME_ID}`, { waitUntil: "load" });
    await expect(page.getByLabel("Resume name")).toHaveValue("Server Rev 10 Base");

    // Trigger initial 409 conflict
    mock.store.set(RESUME_ID, makeResume(RESUME_ID, "Server Rev 11 Conflict", 11));
    await page.getByLabel("Resume name").fill("Local Conflict Edits");
    await page.getByRole("button", { name: "Save now" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Newer version available" })).toBeVisible({
      timeout: 8000,
    });

    await page.getByRole("button", { name: "Review", exact: true }).click();
    const dialog = page.getByRole("dialog");

    const fetch1Arrived = createDeferred<void>();
    const fetch1Gate = createDeferred<void>();
    let firstKeepCall = true;
    mock.setGetDetailInterceptor(async () => {
      if (firstKeepCall) {
        firstKeepCall = false;
        fetch1Arrived.resolve();
        await fetch1Gate.promise;
        return {
          status: 200,
          body: { status: "ok", resume: makeResume(RESUME_ID, "Stale Rev 11 Returned", 11) },
        };
      }
      return {
        status: 200,
        body: { status: "ok", resume: makeResume(RESUME_ID, "Authoritative Rev 14", 14) },
      };
    });

    await dialog.getByRole("button", { name: "Keep latest saved version" }).click();
    await fetch1Arrived.promise;

    // Broadcast announces rev 14 while keepServerVersion GET (rev 11) is still in flight!
    await page.evaluate(
      ({ uid, resumeId }) => {
        const ch = new BroadcastChannel("rb-draft-sync");
        ch.postMessage({ uid, resumeId, revision: 14 });
        ch.close();
      },
      { uid: UID, resumeId: RESUME_ID }
    );

    // Release stale rev 11 response -> MUST be rejected, dialog stays open, local edits survive!
    fetch1Gate.resolve();
    await expect(dialog.getByRole("alert")).toContainText(/newer revision/i, { timeout: 8000 });
    await expect(dialog).toBeVisible();
    await expect(page.getByLabel("Resume name")).toHaveValue("Local Conflict Edits");
    expect((await readIdbBranches(page, RESUME_ID)).some((b) => b.title === "Local Conflict Edits")).toBe(true);

    // Retry succeeds with authoritative rev 14
    await dialog.getByRole("button", { name: "Keep latest saved version" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByLabel("Resume name")).toHaveValue("Authoritative Rev 14");

    await context.close();
  });

  test("W42-X: delayed hydration + immediate navigation to another resume does not bleed state into Resume B", async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const mock = await setupContextBackend(context);
    await mock.signInViaUi(page);

    await seedBranches(page, [
      {
        key: `${UID}:${RESUME_ID}:writer-bleed`,
        writerId: "writer-bleed",
        baseRevision: 10,
        localRevision: 2,
        payloadHash: "hash-bleed",
        title: "Resume A Recovery Draft",
        resume: mock.store.get(RESUME_ID)!,
      },
    ]);

    await page.addInitScript(() => {
      let release!: () => void;
      const gate = new Promise<void>((res) => {
        release = res;
      });
      (window as unknown as Record<string, unknown>).__releaseHydration = release;
      const origOpen = IDBFactory.prototype.open;
      let openCount = 0;
      let delayedHydrationOpen = false;
      IDBFactory.prototype.open = function (...args: Parameters<IDBFactory["open"]>) {
        const req = origOpen.apply(this, args);
        if (args[0] === "rb_workspace_drafts_v1") {
          openCount += 1;
        }
        // Open #1 belongs to AuthProvider session-fence activation; pause Open #2
        // (the hydration sequence in useResumeDraft) so saveLocalResumeDraft (#3) hits
        // QuotaExceededError and 401 arrives strictly BEFORE hydration finishes.
        if (!delayedHydrationOpen && args[0] === "rb_workspace_drafts_v1" && openCount === 2) {
          delayedHydrationOpen = true;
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
                void gate.then(() => savedHandler?.call(req, ev));
              });
            },
          });
        }
        return req;
      };
    });

    await page.goto(`/resumes/${RESUME_ID}`, { waitUntil: "load" });
    await page.goto(`/resumes/${RESUME_B_ID}`, { waitUntil: "load" });
    await expect(page.getByLabel("Resume name")).toHaveValue("Resume B Clean");

    await page.evaluate(() => {
      (window as unknown as { __releaseHydration?: () => void }).__releaseHydration?.();
    });

    await expect(page.getByLabel("Resume name")).toHaveValue("Resume B Clean");
    await expect(page.locator("header").getByRole("status")).toContainText("All changes saved");

    await context.close();
  });
});
