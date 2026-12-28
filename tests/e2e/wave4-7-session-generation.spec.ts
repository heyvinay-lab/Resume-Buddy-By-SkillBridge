import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const UID_A = "synthetic-user-A";
const UID_B = "synthetic-user-B";
const EMAIL_A = "sg.alice@example.test";
const EMAIL_B = "sg.bob@example.test";
const NAME_A = "Alice Session";
const NAME_B = "Bob Session";
const RESUME_ID = "synthetic-resume-01";

function makeFakeJwt(uid: string, email: string, name: string) {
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
    email_verified: true,
    name,
    firebase: { identities: { email: [email] }, sign_in_provider: "password" },
  })}.test-signature`;
}

function makeResume(id: string, title: string, revision: number, summary = title, uid = UID_A) {
  const now = new Date().toISOString();
  return {
    id,
    user_id: uid,
    title,
    kind: "base" as const,
    revision,
    job_title: null,
    job_description: null,
    published: false,
    publication_mode: null,
    template_id: "classic" as const,
    spacing_mode: "auto" as const,
    tailored_content: {
      contact: {
        full_name: uid === UID_A ? NAME_A : NAME_B,
        email: uid === UID_A ? EMAIL_A : EMAIL_B,
        phone: "+1 555-010-2026",
        location: "Bengaluru, India",
        linkedin_url: "",
        github_url: "",
        portfolio_url: "",
        social_links: [],
      },
      qr_target_url: "",
      summary,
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
    ats_score_after: 90,
    missing_skills: [],
    created_at: now,
    updated_at: now,
  };
}

interface PatchLogEntry {
  expectedRevision: number | undefined;
  title: string | undefined;
  status: number;
  resultingRevision: number;
}

async function setupRevisionCheckedBackend(context: BrowserContext) {
  let serverA = makeResume(RESUME_ID, "Accepted Server Content", 11, "Accepted Server Content", UID_A);
  const patchRequests: PatchLogEntry[] = [];
  let currentAuthUser: { uid: string; email: string; name: string } = {
    uid: UID_A,
    email: EMAIL_A,
    name: NAME_A,
  };

  await context.route("https://identitytoolkit.googleapis.com/**", async (route) => {
    const url = route.request().url();
    if (url.includes("accounts:signInWithPassword")) {
      const body = route.request().postDataJSON() as { email?: string };
      const isBob = body?.email === EMAIL_B;
      currentAuthUser = isBob
        ? { uid: UID_B, email: EMAIL_B, name: NAME_B }
        : { uid: UID_A, email: EMAIL_A, name: NAME_A };
      const token = makeFakeJwt(currentAuthUser.uid, currentAuthUser.email, currentAuthUser.name);
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          kind: "identitytoolkit#VerifyPasswordResponse",
          localId: currentAuthUser.uid,
          email: currentAuthUser.email,
          displayName: currentAuthUser.name,
          idToken: token,
          registered: true,
          refreshToken: `refresh-${currentAuthUser.uid}`,
          expiresIn: "3600",
        }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        kind: "identitytoolkit#GetAccountInfoResponse",
        users: [
          {
            localId: currentAuthUser.uid,
            email: currentAuthUser.email,
            displayName: currentAuthUser.name,
            emailVerified: true,
            providerUserInfo: [
              {
                providerId: "password",
                displayName: currentAuthUser.name,
                email: currentAuthUser.email,
                rawId: currentAuthUser.email,
              },
            ],
          },
        ],
      }),
    });
  });

  await context.route("https://securetoken.googleapis.com/**", async (route) => {
    const token = makeFakeJwt(currentAuthUser.uid, currentAuthUser.email, currentAuthUser.name);
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        access_token: token,
        expires_in: "3600",
        token_type: "Bearer",
        refresh_token: `refresh-${currentAuthUser.uid}`,
        id_token: token,
        user_id: currentAuthUser.uid,
        project_id: "demo-resume-buddy",
      }),
    });
  });

  await context.route("**/api/**", async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname;
    if (p === "/api/profile") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          profile: {
            id: currentAuthUser.uid,
            full_name: currentAuthUser.name,
            email: currentAuthUser.email,
            onboarding_completed_at: new Date().toISOString(),
          },
        }),
      });
    }
    if (p === "/api/master-bank") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "ok", items: [] }) });
    }
    if (p === "/api/resumes") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", resumes: currentAuthUser.uid === UID_A ? [serverA] : [] }),
      });
    }
    if (p === `/api/resumes/${RESUME_ID}/publication`) {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ publication: null }) });
    }
    if (p === `/api/resumes/${RESUME_ID}`) {
      if (req.method() === "GET") {
        if (currentAuthUser.uid !== UID_A) {
          return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "Not found" }) });
        }
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "ok", resume: serverA }) });
      }
      if (req.method() === "PATCH") {
        const body = req.postDataJSON() as {
          revision?: number;
          title?: string;
          tailored_content?: typeof serverA.tailored_content;
          diff_items?: typeof serverA.diff_items;
        };
        if (body.revision !== serverA.revision) {
          patchRequests.push({
            expectedRevision: body.revision,
            title: body.title,
            status: 409,
            resultingRevision: serverA.revision,
          });
          return route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ error: "Version conflict" }) });
        }
        serverA = {
          ...serverA,
          revision: serverA.revision + 1,
          title: body.title ?? serverA.title,
          tailored_content: body.tailored_content ?? serverA.tailored_content,
          diff_items: body.diff_items ?? serverA.diff_items,
          updated_at: new Date().toISOString(),
        };
        patchRequests.push({
          expectedRevision: body.revision,
          title: body.title,
          status: 200,
          resultingRevision: serverA.revision,
        });
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "ok", resume: serverA }) });
      }
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "ok" }) });
  });

  return {
    getServer: () => serverA,
    getPatchRequests: () => [...patchRequests],
  };
}

async function signIn(page: Page, email = EMAIL_A) {
  await page.goto("/sign-in");
  await page.getByRole("textbox", { name: "Email address" }).fill(email);
  await page.locator('input[name="password"]').fill("pass12345");
  await page.locator('button[type="submit"]').click();
  await page.waitForURL("**/dashboard");
}

function hashPayloadLikeApp(resume: ReturnType<typeof makeResume>) {
  const serialized = JSON.stringify([
    resume.title.trim() || "Untitled resume",
    resume.template_id,
    resume.spacing_mode,
    resume.tailored_content,
    resume.diff_items,
  ]);
  let hash = 0x811c9dc5;
  for (let i = 0; i < serialized.length; i += 1) {
    hash ^= serialized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${serialized.length}:${(hash >>> 0).toString(16)}`;
}

async function seedBranch(
  page: Page,
  opts: { writerId: string; title: string; baseRevision?: number; localRevision?: number; updatedAtMs?: number }
) {
  const baseRevision = opts.baseRevision ?? 11;
  const localRevision = opts.localRevision ?? 1;
  const doc = makeResume(RESUME_ID, opts.title, baseRevision, opts.title, UID_A);
  const payloadHash = hashPayloadLikeApp(doc);
  await page.evaluate(
    async ({ u, id, wId, baseRev, localRev, hash, ts, d }) => {
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open("rb_workspace_drafts_v1");
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("resume_drafts", "readwrite");
          tx.objectStore("resume_drafts").put({
            key: `${u}:${id}:${wId}`,
            uid: u,
            resumeId: id,
            writerId: wId,
            baseRevision: baseRev,
            lastConfirmedRevision: baseRev,
            localRevision: localRev,
            schemaVersion: 2,
            dirty: true,
            payloadHash: hash,
            updatedAtMs: ts,
            draft: d,
          });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
        req.onerror = () => reject(req.error);
      });
    },
    { u: UID_A, id: RESUME_ID, wId: opts.writerId, baseRev: baseRevision, localRev: localRevision, hash: payloadHash, ts: opts.updatedAtMs ?? Date.now(), d: doc }
  );
}

async function readIdbSnapshot(page: Page) {
  return page.evaluate(async () =>
    new Promise<{
      version: number;
      stores: string[];
      drafts: Array<Record<string, unknown>>;
      watermarks: Array<Record<string, unknown>>;
      sessionMeta: Array<Record<string, unknown>>;
    }>((resolve) => {
      const q = indexedDB.open("rb_workspace_drafts_v1");
      q.onsuccess = () => {
        const db = q.result;
        const version = db.version;
        const stores = Array.from(db.objectStoreNames);
        const readStore = (name: string) =>
          new Promise<Array<Record<string, unknown>>>((res) => {
            if (!db.objectStoreNames.contains(name)) return res([]);
            const tx = db.transaction(name, "readonly");
            const r = tx.objectStore(name).getAll();
            r.onsuccess = () => res(Array.isArray(r.result) ? r.result : []);
            r.onerror = () => res([]);
          });
        void Promise.all([
          readStore("resume_drafts"),
          readStore("discard_watermarks"),
          readStore("session_meta"),
        ]).then(([drafts, watermarks, sessionMeta]) => {
          db.close();
          resolve({ version, stores, drafts, watermarks, sessionMeta });
        });
      };
      q.onerror = () => resolve({ version: 0, stores: [], drafts: [], watermarks: [], sessionMeta: [] });
    })
  );
}

test.describe("PERSISTENCE-SESSION-P0 — Session Lifecycle Fence (Chromium + Real IndexedDB + CDP Freeze)", () => {
  test("SG-01: frozen tab delayed canonical saveLocalResumeDraft released after dashboard logout + same-account login is rejected with zero PATCHes", async ({ context }) => {
    test.setTimeout(30000);
    const backend = await setupRevisionCheckedBackend(context);
    const tab1 = await context.newPage();
    const tab2 = await context.newPage();

    // Pause ONLY the canonical saveLocalResumeDraft open.onsuccess callback in tab2
    // BEFORE its actual IndexedDB readwrite transaction starts.
    await tab2.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      let usedFixedWriter = false;
      const origUuid = crypto.randomUUID.bind(crypto);
      crypto.randomUUID = (() => {
        if (!usedFixedWriter) {
          usedFixedWriter = true;
          return "writer-A";
        }
        return origUuid();
      }) as typeof crypto.randomUUID;

      w.__sgArmPauseOpen = false;
      w.__sgOpenPaused = false;
      w.__sgReleaseOpen = null;
      const origOpen = indexedDB.open.bind(indexedDB);
      const nativeSuccessDesc = Object.getOwnPropertyDescriptor(IDBRequest.prototype, "onsuccess");
      indexedDB.open = function (...args: Parameters<IDBFactory["open"]>) {
        const req = origOpen(...args);
        if (w.__sgArmPauseOpen && !w.__sgOpenPaused && args[0] === "rb_workspace_drafts_v1") {
          w.__sgArmPauseOpen = false;
          let handler: ((this: IDBRequest, ev: Event) => unknown) | null = null;
          Object.defineProperty(req, "onsuccess", {
            configurable: true,
            get() { return handler; },
            set(fn: ((this: IDBRequest, ev: Event) => unknown) | null) {
              handler = fn;
              nativeSuccessDesc?.set?.call(req, function (this: IDBRequest, ev: Event) {
                w.__sgOpenPaused = true;
                const gate = new Promise<void>((res) => {
                  w.__sgReleaseOpen = res;
                });
                void gate.then(() => {
                  handler?.call(req, ev);
                });
              });
            },
          });
        }
        return req;
      };
    });

    await tab1.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      w.__sgAbortDelete = false;
      w.__sgAbortHits = 0;
      const origDelete = IDBObjectStore.prototype.delete;
      IDBObjectStore.prototype.delete = function (...args: Parameters<IDBObjectStore["delete"]>) {
        if (w.__sgAbortDelete && this.name === "resume_drafts") {
          w.__sgAbortHits = Number(w.__sgAbortHits || 0) + 1;
          try { this.transaction.abort(); } catch {}
          throw new DOMException("Simulated AbortError during cleanup", "AbortError");
        }
        return origDelete.apply(this, args);
      };
    });

    // 1. Sign in as synthetic-user-A and open tab2 before seeding DS-01 branches
    await signIn(tab1, EMAIL_A);
    await tab2.route(`**/api/resumes/${RESUME_ID}`, async (route) => {
      if (route.request().method() === "PATCH") return route.abort("failed");
      return route.fallback();
    });
    await tab2.goto(`/resumes/${RESUME_ID}`);
    await expect(tab2.getByRole("textbox", { name: "Resume name" })).toHaveValue("Accepted Server Content", { timeout: 10000 });
    await tab2.evaluate(() => {
      (window as unknown as Record<string, unknown>).__sgArmPauseOpen = true;
    });
    await tab2.getByRole("textbox", { name: "Resume name" }).fill("FirstDraft");
    await tab2.waitForFunction(() => (window as unknown as Record<string, unknown>).__sgOpenPaused === true, { timeout: 5000 });

    // 2. Complete two-draft discard sequence in tab1 (FirstDraft abort -> reload -> SecondDraft -> reload until empty)
    await seedBranch(tab1, { writerId: "writer-A", baseRevision: 11, localRevision: 1, title: "FirstDraft", updatedAtMs: Date.now() - 2000 });
    await seedBranch(tab1, { writerId: "writer-B", baseRevision: 11, localRevision: 1, title: "SecondDraft", updatedAtMs: Date.now() });
    await tab1.goto(`/resumes/${RESUME_ID}`);
    await tab1.getByRole("button", { name: "Review", exact: true }).click();
    await tab1.getByRole("button", { name: /FirstDraft/ }).click();
    await tab1.evaluate(() => { (window as unknown as Record<string, unknown>).__sgAbortDelete = true; });
    await tab1.getByRole("button", { name: "Keep latest saved version", exact: true }).click();
    await tab1.waitForFunction(() => Number((window as unknown as Record<string, unknown>).__sgAbortHits || 0) >= 1, { timeout: 5000 });
    await tab1.reload();
    await tab1.getByRole("button", { name: "Review", exact: true }).click();
    await expect(tab1.getByRole("dialog")).toContainText("SecondDraft");
    await tab1.evaluate(() => { (window as unknown as Record<string, unknown>).__sgAbortDelete = false; });
    await tab1.getByRole("button", { name: "Keep latest saved version", exact: true }).click();
    await expect(tab1.getByRole("dialog")).toBeHidden({ timeout: 5000 });
    await tab1.reload();
    await expect.poll(async () => (await readIdbSnapshot(tab1)).drafts.length, { timeout: 5000 }).toBe(0);

    // 3. Confirm ordinary durable watermark protection is active before logout
    const preLogout = await readIdbSnapshot(tab1);
    expect(preLogout.watermarks.find((w) => w.writerId === "writer-A")?.discardedThroughLocalRevision).toBe(1);

    // 4. Freeze tab2 using Chromium CDP lifecycle API (no BroadcastChannel receipt while frozen)
    const cdp = await context.newCDPSession(tab2);
    console.log("SG01_STEP: pre-freeze", preLogout.watermarks.length);
    await cdp.send("Page.setWebLifecycleState", { state: "frozen" });
    console.log("SG01_STEP: frozen");

    // 5. Sign out using the actual dashboard logout flow in tab1
    await tab1.bringToFront();
    await tab1.goto("/dashboard");
    await tab1.getByRole("button", { name: /^Account menu/i }).click();
    await tab1.getByRole("menuitem", { name: /Sign Out/i }).click();
    await tab1.waitForURL((url) => url.pathname === "/" || url.pathname === "/sign-in", { timeout: 8000 });
    console.log("SG01_STEP: logged-out");

    // 6. Verify BOTH resume_drafts and discard_watermarks are empty after logout
    await expect.poll(async () => {
      const snap = await readIdbSnapshot(tab1);
      return snap.drafts.length + snap.watermarks.length;
    }, { timeout: 5000 }).toBe(0);

    const postLogoutSnap = await readIdbSnapshot(tab1);
    console.log("SG01_STEP: post-logout-empty", postLogoutSnap.drafts.length, postLogoutSnap.watermarks.length);

    // 7. Sign back in as the SAME synthetic account (synthetic-user-A)
    await signIn(tab1, EMAIL_A);
    console.log("SG01_STEP: signed-back-in");

    // 8. Resume frozen tab2 & 9. Release its old persistence operation
    await cdp.send("Page.setWebLifecycleState", { state: "active" });
    await tab2.bringToFront();
    await tab2.evaluate(() => {
      const fn = (window as unknown as Record<string, unknown>).__sgReleaseOpen as (() => void) | null;
      fn?.();
    });
    console.log("SG01_STEP: released");

    // Give tab2's released IDB transaction time to settle in IndexedDB and UI
    await tab2.waitForTimeout(800);
    const tab2Url = tab2.url();
    const tab2StatusText = (await tab2.locator("header").getByRole("status").textContent({ timeout: 2000 }).catch(() => "")) ?? "";
    console.log("SG01_STEP: tab2-status", tab2Url, JSON.stringify(tab2StatusText));
    const afterRelease = await readIdbSnapshot(tab1);
    console.log("SG01_STEP: after-release", afterRelease.drafts.length, afterRelease.watermarks.length);
    await tab2.close();
    await tab1.bringToFront();

    // 10. Reopen resume in tab1 and wait past autosave debounce
    await tab1.goto(`/resumes/${RESUME_ID}`);
    await tab1.waitForLoadState("networkidle");
    await tab1.waitForTimeout(1400);

    const visibleTitle = await tab1.getByRole("textbox", { name: "Resume name" }).inputValue();
    const patches = backend.getPatchRequests();
    const serverState = backend.getServer();

    const diag = {
      postLogoutDrafts: postLogoutSnap.drafts.length,
      postLogoutWatermarks: postLogoutSnap.watermarks.length,
      postLogoutSessionMeta: postLogoutSnap.sessionMeta,
      afterReleaseDrafts: afterRelease.drafts.length,
      afterReleaseWatermarks: afterRelease.watermarks.length,
      afterReleaseSessionMeta: afterRelease.sessionMeta,
      tab2StatusText,
      visibleTitle,
      patches,
      serverRevision: serverState.revision,
      serverTitle: serverState.title,
    };

    expect(postLogoutSnap.version).toBe(4);
    expect(postLogoutSnap.stores).toContain("session_meta");
    expect(postLogoutSnap.sessionMeta).toHaveLength(1);
    expect(postLogoutSnap.sessionMeta[0]?.state).toBe("terminated");
    // Ensure session coordination metadata contains zero PII fields
    for (const k of Object.keys(postLogoutSnap.sessionMeta[0] ?? {})) {
      expect(["key", "generation", "nonce", "state", "updatedAtMs"]).toContain(k);
    }
    expect(afterRelease.drafts, `DIAG: ${JSON.stringify(diag)}`).toHaveLength(0);
    expect(afterRelease.watermarks, `DIAG: ${JSON.stringify(diag)}`).toHaveLength(0);
    expect(patches, `DIAG: ${JSON.stringify(diag)}`).toHaveLength(0);
    expect(visibleTitle, `DIAG: ${JSON.stringify(diag)}`).toBe("Accepted Server Content");
    expect(serverState.revision, `DIAG: ${JSON.stringify(diag)}`).toBe(11);
    expect(serverState.title, `DIAG: ${JSON.stringify(diag)}`).toBe("Accepted Server Content");

    // Legitimate new edit in the new session saves cleanly (11 -> 12)
    await tab1.getByRole("textbox", { name: "Resume name" }).fill("Genuine New Session Edit");
    await expect(tab1.locator("header").getByRole("status")).toContainText("All changes saved", { timeout: 6000 });
    expect(backend.getServer().revision).toBe(12);
    expect(backend.getServer().title).toBe("Genuine New Session Edit");
  });

  test("SG-04/SG-05/SG-32/SG-36/SG-37: User A -> logout -> User B -> logout -> User A keeps G1 permanently rejected and clears both stores with zero PII", async ({ context }) => {
    const backend = await setupRevisionCheckedBackend(context);
    const tab1 = await context.newPage();
    const tab2 = await context.newPage();

    await tab2.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      w.__sgArmPauseOpen = false;
      w.__sgOpenPaused = false;
      w.__sgReleaseOpen = null;
      const origOpen = indexedDB.open.bind(indexedDB);
      const nativeSuccessDesc = Object.getOwnPropertyDescriptor(IDBRequest.prototype, "onsuccess");
      indexedDB.open = function (...args: Parameters<IDBFactory["open"]>) {
        const req = origOpen(...args);
        if (w.__sgArmPauseOpen && !w.__sgOpenPaused && args[0] === "rb_workspace_drafts_v1") {
          w.__sgArmPauseOpen = false;
          let handler: ((this: IDBRequest, ev: Event) => unknown) | null = null;
          Object.defineProperty(req, "onsuccess", {
            configurable: true,
            get() { return handler; },
            set(fn: ((this: IDBRequest, ev: Event) => unknown) | null) {
              handler = fn;
              nativeSuccessDesc?.set?.call(req, function (this: IDBRequest, ev: Event) {
                w.__sgOpenPaused = true;
                const gate = new Promise<void>((res) => { w.__sgReleaseOpen = res; });
                void gate.then(() => { handler?.call(req, ev); });
              });
            },
          });
        }
        return req;
      };
    });

    await signIn(tab1, EMAIL_A);
    await tab2.route(`**/api/resumes/${RESUME_ID}`, async (route) => {
      if (route.request().method() === "PATCH") return route.abort("failed");
      return route.fallback();
    });
    await tab2.goto(`/resumes/${RESUME_ID}`);
    await expect(tab2.getByRole("textbox", { name: "Resume name" })).toHaveValue("Accepted Server Content");
    await tab2.evaluate(() => { (window as unknown as Record<string, unknown>).__sgArmPauseOpen = true; });
    await tab2.getByRole("textbox", { name: "Resume name" }).fill("UserA Secret Draft");
    await tab2.waitForFunction(() => (window as unknown as Record<string, unknown>).__sgOpenPaused === true, { timeout: 5000 });

    // Logout User A -> login User B
    await tab1.bringToFront();
    await tab1.goto("/dashboard");
    await tab1.getByRole("button", { name: /^Account menu/i }).click();
    await tab1.getByRole("menuitem", { name: /Sign Out/i }).click();
    await tab1.waitForURL((url) => url.pathname === "/" || url.pathname === "/sign-in", { timeout: 8000 });
    await signIn(tab1, EMAIL_B);

    // Release User A's delayed write while User B is logged in -> MUST be rejected!
    await tab2.bringToFront();
    await tab2.evaluate(() => {
      const fn = (window as unknown as Record<string, unknown>).__sgReleaseOpen as (() => void) | null;
      fn?.();
    });
    await tab2.waitForTimeout(600);
    await tab2.close();
    await tab1.bringToFront();

    const whileBob = await readIdbSnapshot(tab1);
    expect(whileBob.drafts).toHaveLength(0);
    expect(whileBob.watermarks).toHaveLength(0);
    const bobGen = Number(whileBob.sessionMeta[0]?.generation ?? 0);
    expect(bobGen).toBeGreaterThanOrEqual(2);

    // Logout User B -> login back as User A -> verify zero leakage and fresh gen > bobGen
    await tab1.getByRole("button", { name: /^Account menu/i }).click();
    await tab1.getByRole("menuitem", { name: /Sign Out/i }).click();
    await tab1.waitForURL((url) => url.pathname === "/" || url.pathname === "/sign-in", { timeout: 8000 });
    await signIn(tab1, EMAIL_A);
    const backAsAlice = await readIdbSnapshot(tab1);
    expect(backAsAlice.drafts).toHaveLength(0);
    expect(backAsAlice.watermarks).toHaveLength(0);
    expect(Number(backAsAlice.sessionMeta[0]?.generation ?? 0)).toBeGreaterThan(bobGen);

    await tab1.goto(`/resumes/${RESUME_ID}`);
    await tab1.waitForLoadState("networkidle");
    await tab1.waitForTimeout(1000);
    expect(await tab1.getByRole("textbox", { name: "Resume name" }).inputValue()).toBe("Accepted Server Content");
    expect(backend.getPatchRequests()).toHaveLength(0);
    expect(backend.getServer().revision).toBe(11);
  });

  test("SG-07/SG-35 & v3 -> v4 migration: two tabs share one active session fence without rotating, and v3 drafts + watermarks survive v4 upgrade intact", async ({ context }) => {
    const backend = await setupRevisionCheckedBackend(context);
    const tab1 = await context.newPage();
    const tab2 = await context.newPage();

    await signIn(tab1, EMAIL_A);
    const before = await readIdbSnapshot(tab1);
    const gen1 = before.sessionMeta[0]?.generation;
    const nonce1 = before.sessionMeta[0]?.nonce;

    // Opening second tab in the same session joins the active fence without rotating (SG-07 / SG-35)
    await tab2.goto(`/resumes/${RESUME_ID}`);
    await expect(tab2.getByRole("textbox", { name: "Resume name" })).toHaveValue("Accepted Server Content");
    const afterTab2 = await readIdbSnapshot(tab1);
    expect(afterTab2.sessionMeta[0]?.generation).toBe(gen1);
    expect(afterTab2.sessionMeta[0]?.nonce).toBe(nonce1);

    // Tab 2 saves a genuine edit cleanly while sharing G1
    await tab2.getByRole("textbox", { name: "Resume name" }).fill("Shared Session Edit");
    await expect(tab2.locator("header").getByRole("status")).toContainText("All changes saved", { timeout: 6000 });
    expect(backend.getServer().revision).toBe(12);
    expect(backend.getServer().title).toBe("Shared Session Edit");
    await tab2.close();

    // Non-destructive v3 -> v4 migration preserves both resume_drafts and discard_watermarks
    const activeDoc = makeResume(RESUME_ID, "Preserved v3 Draft", 12, "Preserved v3 Draft", UID_A);
    await tab1.evaluate(
      async ({ uid, resId, d, hash }) => {
        await new Promise<void>((res) => {
          const del = indexedDB.deleteDatabase("rb_workspace_drafts_v1");
          del.onsuccess = del.onerror = del.onblocked = () => res();
        });
        await new Promise<void>((res, rej) => {
          const q = indexedDB.open("rb_workspace_drafts_v1", 3);
          q.onupgradeneeded = () => {
            const db = q.result;
            const ds = db.createObjectStore("resume_drafts", { keyPath: "key" });
            ds.createIndex("by_uid", "uid", { unique: false });
            ds.createIndex("by_uid_resume", ["uid", "resumeId"], { unique: false });
            const ws = db.createObjectStore("discard_watermarks", { keyPath: "key" });
            ws.createIndex("by_uid", "uid", { unique: false });
            ws.createIndex("by_uid_resume", ["uid", "resumeId"], { unique: false });
          };
          q.onsuccess = () => {
            const db = q.result;
            const tx = db.transaction(["resume_drafts", "discard_watermarks"], "readwrite");
            tx.objectStore("resume_drafts").put({
              key: `${uid}:${resId}:w-v3`,
              uid,
              resumeId: resId,
              writerId: "w-v3",
              baseRevision: 12,
              lastConfirmedRevision: 12,
              localRevision: 1,
              schemaVersion: 2,
              dirty: true,
              payloadHash: hash,
              updatedAtMs: Date.now(),
              draft: d,
            });
            tx.objectStore("discard_watermarks").put({
              key: `${uid}:${resId}:w-old-v3`,
              uid,
              resumeId: resId,
              writerId: "w-old-v3",
              writerGeneration: 0,
              discardedThroughLocalRevision: 2,
              discardedBaseRevision: 10,
              discardedAgainstServerRevision: 11,
              recordedAtMs: Date.now() - 5000,
            });
            tx.oncomplete = () => { db.close(); res(); };
            tx.onerror = () => rej(tx.error);
          };
          q.onerror = () => rej(q.error);
        });
      },
      { uid: UID_A, resId: RESUME_ID, d: activeDoc, hash: hashPayloadLikeApp(activeDoc) }
    );

    await tab1.goto(`/resumes/${RESUME_ID}`);
    await expect.poll(async () => (await readIdbSnapshot(tab1)).version, { timeout: 5000 }).toBe(4);
    const migrated = await readIdbSnapshot(tab1);
    expect(migrated.stores).toContain("session_meta");
    expect(migrated.watermarks.find((w) => w.writerId === "w-old-v3")?.discardedThroughLocalRevision).toBe(2);
    // Active v3 draft migrated cleanly and recovered at matching revision 12 -> 13!
    await expect(tab1.getByRole("textbox", { name: "Resume name" })).toHaveValue("Preserved v3 Draft", { timeout: 6000 });
    expect(backend.getServer().revision).toBe(13);
  });
});
