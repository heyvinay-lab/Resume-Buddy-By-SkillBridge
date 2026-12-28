import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const UID = "uid-ds-p0-alice";
const OTHER_UID = "uid-ds-p0-bob";
const EMAIL = "ds.p0.alice@example.test";
const NAME = "Alice DiscardP0";
const RESUME_ID = "synthetic-resume-01";
const OTHER_RESUME_ID = "synthetic-resume-02";

function makeFakeJwt(uid = UID, email = EMAIL, name = NAME) {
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

function makeResume(
  id: string,
  title: string,
  revision: number,
  summary = title,
  uid = UID
) {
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
  url: string;
  expectedRevision: number | undefined;
  title: string | undefined;
  summary: string | undefined;
  status: number;
  resultingRevision: number;
}

/**
 * Realistic optimistic revision-checking in-memory server (NOT always-409!).
 * Matching expected revision accepts the update and increments revision.
 * Stale expected revision returns HTTP 409.
 */
async function setupRevisionCheckedBackend(
  context: BrowserContext,
  options?: { uid?: string; email?: string; name?: string }
) {
  const uid = options?.uid ?? UID;
  const email = options?.email ?? EMAIL;
  const name = options?.name ?? NAME;
  let server = makeResume(RESUME_ID, "Accepted Server Content", 11, "Accepted Server Content", uid);
  const otherResume = makeResume(OTHER_RESUME_ID, "Other Resume Content", 4, "Other Resume Content", uid);
  const patchRequests: PatchLogEntry[] = [];
  let getCount = 0;

  await context.route("https://identitytoolkit.googleapis.com/**", async (route) => {
    const url = route.request().url();
    const token = makeFakeJwt(uid, email, name);
    if (url.includes("accounts:signInWithPassword")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          kind: "identitytoolkit#VerifyPasswordResponse",
          localId: uid,
          email,
          displayName: name,
          idToken: token,
          registered: true,
          refreshToken: `refresh-${uid}`,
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
            localId: uid,
            email,
            displayName: name,
            emailVerified: true,
            providerUserInfo: [{ providerId: "password", displayName: name, email, rawId: email }],
          },
        ],
      }),
    });
  });

  await context.route("https://securetoken.googleapis.com/**", async (route) => {
    const token = makeFakeJwt(uid, email, name);
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        access_token: token,
        expires_in: "3600",
        token_type: "Bearer",
        refresh_token: `refresh-${uid}`,
        id_token: token,
        user_id: uid,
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
          profile: { id: uid, full_name: name, email, onboarding_completed_at: new Date().toISOString() },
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
        body: JSON.stringify({ status: "ok", resumes: [server, otherResume] }),
      });
    }
    if (p === `/api/resumes/${RESUME_ID}/publication`) {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ publication: null }) });
    }
    if (p === `/api/resumes/${RESUME_ID}`) {
      if (req.method() === "GET") {
        getCount += 1;
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ status: "ok", resume: server }),
        });
      }
      if (req.method() === "PATCH") {
        const body = req.postDataJSON() as {
          revision?: number;
          title?: string;
          template_id?: "classic";
          spacing_mode?: "auto";
          tailored_content?: typeof server.tailored_content;
          diff_items?: typeof server.diff_items;
        };
        if (body.revision !== server.revision) {
          patchRequests.push({
            url: req.url(),
            expectedRevision: body.revision,
            title: body.title,
            summary: body.tailored_content?.summary,
            status: 409,
            resultingRevision: server.revision,
          });
          return route.fulfill({
            status: 409,
            contentType: "application/json",
            body: JSON.stringify({ error: "Version conflict" }),
          });
        }
        server = {
          ...server,
          revision: server.revision + 1,
          title: body.title ?? server.title,
          template_id: body.template_id ?? server.template_id,
          spacing_mode: body.spacing_mode ?? server.spacing_mode,
          tailored_content: body.tailored_content ?? server.tailored_content,
          diff_items: body.diff_items ?? server.diff_items,
          updated_at: new Date().toISOString(),
        };
        patchRequests.push({
          url: req.url(),
          expectedRevision: body.revision,
          title: body.title,
          summary: body.tailored_content?.summary,
          status: 200,
          resultingRevision: server.revision,
        });
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ status: "ok", resume: server }),
        });
      }
    }
    if (p === `/api/resumes/${OTHER_RESUME_ID}`) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", resume: otherResume }),
      });
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "ok" }) });
  });

  return {
    getServer: () => server,
    setServer: (r: ReturnType<typeof makeResume>) => {
      server = r;
    },
    getPatchRequests: () => [...patchRequests],
    getGetCount: () => getCount,
  };
}

async function signIn(page: Page, email = EMAIL) {
  await page.goto("/sign-in");
  await page.getByRole("textbox", { name: "Email address" }).fill(email);
  await page.locator('input[name="password"]').fill("pass12345");
  await page.locator('button[type="submit"]').click();
  await page.waitForURL("**/dashboard");
}

function hashPayloadLikeApp(resume: ReturnType<typeof makeResume>) {
  const { analysis_snapshot: _ignored, ...contentWithoutSnapshot } =
    resume.tailored_content as typeof resume.tailored_content & { analysis_snapshot?: unknown };
  void _ignored;
  const serialized = JSON.stringify([
    resume.title.trim() || "Untitled resume",
    resume.template_id,
    resume.spacing_mode,
    contentWithoutSnapshot,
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
  opts: {
    uid?: string;
    resumeId?: string;
    writerId?: string;
    title: string;
    summary?: string;
    baseRevision?: number;
    localRevision?: number;
    schemaVersion?: number | undefined;
    updatedAtMs?: number;
    dirty?: boolean;
  }
) {
  const uid = opts.uid ?? UID;
  const resumeId = opts.resumeId ?? RESUME_ID;
  const baseRevision = opts.baseRevision ?? 11;
  const localRevision = opts.localRevision ?? 1;
  const writerId = opts.writerId;
  const doc = makeResume(resumeId, opts.title, baseRevision, opts.summary ?? opts.title, uid);
  const payloadHash = hashPayloadLikeApp(doc);

  await page.evaluate(
    async ({ u, id, wId, baseRev, localRev, schemaVer, dirty, hash, ts, d }) => {
      await new Promise<void>((resolve, reject) => {
        const openReq = indexedDB.open("rb_workspace_drafts_v1");
        openReq.onupgradeneeded = () => {
          const db = openReq.result;
          const store = db.objectStoreNames.contains("resume_drafts")
            ? openReq.transaction!.objectStore("resume_drafts")
            : db.createObjectStore("resume_drafts", { keyPath: "key" });
          if (!store.indexNames.contains("by_uid")) store.createIndex("by_uid", "uid", { unique: false });
          if (!store.indexNames.contains("by_uid_resume")) store.createIndex("by_uid_resume", ["uid", "resumeId"], { unique: false });
        };
        openReq.onsuccess = () => {
          const db = openReq.result;
          const tx = db.transaction("resume_drafts", "readwrite");
          const rec: Record<string, unknown> = {
            key: wId ? `${u}:${id}:${wId}` : `${u}:${id}`,
            uid: u,
            resumeId: id,
            baseRevision: baseRev,
            lastConfirmedRevision: baseRev,
            localRevision: localRev,
            dirty,
            payloadHash: hash,
            updatedAtMs: ts,
            draft: d,
          };
          if (wId) rec.writerId = wId;
          if (schemaVer !== undefined) rec.schemaVersion = schemaVer;
          tx.objectStore("resume_drafts").put(rec);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
        openReq.onerror = () => reject(openReq.error);
      });
    },
    {
      u: uid,
      id: resumeId,
      wId: writerId,
      baseRev: baseRevision,
      localRev: localRevision,
      schemaVer: opts.schemaVersion,
      dirty: opts.dirty ?? true,
      hash: payloadHash,
      ts: opts.updatedAtMs ?? Date.now(),
      d: doc,
    }
  );
}

interface StoredBranchRow {
  key: string;
  uid: string;
  resumeId: string;
  writerId?: string;
  baseRevision: number;
  localRevision?: number;
  dirty: boolean;
  payloadHash: string;
  title: string;
  summary: string;
  discarded?: boolean;
}

async function readIdbSnapshot(page: Page, uid = UID, resumeId = RESUME_ID) {
  return page.evaluate(
    async ({ u, id }) =>
      new Promise<{
        stores: string[];
        version: number;
        branches: StoredBranchRow[];
        discards: Array<Record<string, unknown>>;
      }>((resolve) => {
        const q = indexedDB.open("rb_workspace_drafts_v1");
        q.onsuccess = () => {
          const db = q.result;
          const stores = Array.from(db.objectStoreNames);
          const version = db.version;
          const readStore = (name: string) =>
            new Promise<Array<Record<string, unknown>>>((res) => {
              if (!db.objectStoreNames.contains(name)) return res([]);
              const tx = db.transaction(name, "readonly");
              const req = tx.objectStore(name).getAll();
              req.onsuccess = () => res(Array.isArray(req.result) ? req.result : []);
              req.onerror = () => res([]);
            });
          void Promise.all([readStore("resume_drafts"), readStore("discard_markers")]).then(
            ([draftRows, discardRows]) => {
              db.close();
              const branches = draftRows
                .filter((r) => r.uid === u && r.resumeId === id)
                .map((r) => {
                  const d = r.draft as { title?: string; tailored_content?: { summary?: string } } | undefined;
                  return {
                    key: String(r.key),
                    uid: String(r.uid),
                    resumeId: String(r.resumeId),
                    writerId: typeof r.writerId === "string" ? r.writerId : undefined,
                    baseRevision: Number(r.baseRevision),
                    localRevision: typeof r.localRevision === "number" ? r.localRevision : undefined,
                    dirty: Boolean(r.dirty),
                    payloadHash: String(r.payloadHash),
                    title: d?.title ?? "",
                    summary: d?.tailored_content?.summary ?? "",
                    discarded: Boolean(r.discarded),
                  };
                });
              const discards = discardRows.filter((r) => r.uid === u && r.resumeId === id);
              resolve({ stores, version, branches, discards });
            }
          );
        };
        q.onerror = () => resolve({ stores: [], version: 0, branches: [], discards: [] });
      }),
    { u: uid, id: resumeId }
  );
}

test.describe("PERSISTENCE-DISCARD-P0 — Durable Exact-Snapshot Discard Protection (Chromium + Real IndexedDB)", () => {
  test("DS-01 & DS-02: FirstDraft failed AbortError cleanup -> reload -> SecondDraft cleanup succeeds -> reload NEVER resurrects or PATCHes FirstDraft", async ({ context }) => {
    const backend = await setupRevisionCheckedBackend(context);
    const page = await context.newPage();

    await page.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      w.__dsAbortDelete = false;
      w.__dsDeleteAbortHits = 0;
      const origDelete = IDBObjectStore.prototype.delete;
      IDBObjectStore.prototype.delete = function (...args: Parameters<IDBObjectStore["delete"]>) {
        if (w.__dsAbortDelete && this.name === "resume_drafts") {
          w.__dsDeleteAbortHits = Number(w.__dsDeleteAbortHits || 0) + 1;
          try {
            this.transaction.abort();
          } catch {
            // ignore
          }
          throw new DOMException("Simulated AbortError during cleanup", "AbortError");
        }
        return origDelete.apply(this, args);
      };
    });

    await signIn(page);
    // Step 1: persist both independent dirty branches at server baseRevision 11
    await seedBranch(page, {
      writerId: "writer-A",
      baseRevision: 11,
      localRevision: 1,
      title: "FirstDraft",
      summary: "FirstDraft",
      updatedAtMs: Date.now() - 2000,
    });
    await seedBranch(page, {
      writerId: "writer-B",
      baseRevision: 11,
      localRevision: 1,
      title: "SecondDraft",
      summary: "SecondDraft",
      updatedAtMs: Date.now(),
    });

    // Step 2: open actual editor
    await page.goto(`/resumes/${RESUME_ID}`);
    await page.getByRole("button", { name: "Review", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();

    // Step 3 & 4: select FirstDraft, force AbortError on cleanup deletion, click Keep latest saved version
    await page.getByRole("button", { name: /FirstDraft/ }).click();
    await page.evaluate(() => {
      (window as unknown as Record<string, unknown>).__dsAbortDelete = true;
    });
    await page.getByRole("button", { name: "Keep latest saved version", exact: true }).click();

    // Wait deterministically for the injected AbortError to actually fire!
    await page.waitForFunction(
      () => Number((window as unknown as Record<string, unknown>).__dsDeleteAbortHits || 0) >= 1,
      { timeout: 5000 }
    );
    await expect(page.getByRole("textbox", { name: "Resume name" })).toHaveValue("Accepted Server Content", { timeout: 5000 });

    // Step 5: confirm both records still exist in IndexedDB (cleanup failed!)
    const afterFirstDiscard = await readIdbSnapshot(page);
    expect(afterFirstDiscard.branches.some((b) => b.writerId === "writer-A")).toBe(true);
    expect(afterFirstDiscard.branches.some((b) => b.writerId === "writer-B")).toBe(true);

    // Step 6: reload the application
    await page.reload();
    await page.waitForLoadState("domcontentloaded");

    // Step 7 & 8: resolve SecondDraft with cleanup allowed to succeed.
    // Because FirstDraft is already durably marked discarded, only SecondDraft appears for review.
    await expect(page.getByRole("button", { name: "Review", exact: true })).toBeVisible({ timeout: 5000 });
    await page.getByRole("button", { name: "Review", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("dialog")).toContainText("SecondDraft");
    await expect(page.getByRole("dialog")).not.toContainText("FirstDraft");
    await page.evaluate(() => {
      (window as unknown as Record<string, unknown>).__dsAbortDelete = false;
    });
    await page.getByRole("button", { name: "Keep latest saved version", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeHidden({ timeout: 5000 });

    // Step 9: inspect resulting IndexedDB records
    const afterSecondDiscard = await readIdbSnapshot(page);
    expect(afterSecondDiscard.branches.some((b) => b.writerId === "writer-B")).toBe(false);

    // Step 10: reload the application again
    await page.reload();
    await page.waitForLoadState("domcontentloaded");
    await expect(page.getByRole("textbox", { name: "Resume name" })).toBeVisible({ timeout: 5000 });

    // Step 14: wait past actual autosave debounce window deterministically via networkidle + 1200ms margin
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1200);

    // Step 11, 12, 13: assert editor, PATCH requests, and authoritative server state!
    const visibleTitle = await page.getByRole("textbox", { name: "Resume name" }).inputValue();
    const serverState = backend.getServer();
    const patches = backend.getPatchRequests();

    expect(patches, `Unexpected PATCH requests: ${JSON.stringify(patches)}`).toHaveLength(0);
    expect(visibleTitle).toBe("Accepted Server Content");
    expect(serverState.revision).toBe(11);
    expect(serverState.title).toBe("Accepted Server Content");
    expect(serverState.tailored_content.summary).toBe("Accepted Server Content");

    // Verify DS-25 & DS-26: second extra reload keeps everything clean with zero discarded residue
    await page.reload();
    await page.waitForLoadState("networkidle");
    const afterThirdLoad = await readIdbSnapshot(page);
    expect(afterThirdLoad.branches.filter((b) => b.dirty)).toHaveLength(0);
    expect(await page.getByRole("textbox", { name: "Resume name" }).inputValue()).toBe("Accepted Server Content");
    expect(backend.getPatchRequests()).toHaveLength(0);
    expect(backend.getServer().revision).toBe(11);
  });

  test("DS-03, DS-04, DS-06, DS-08 & DS-25: both cleanups fail, first succeeds/second fails, and reload before cleanup never resurrects or PATCHes", async ({ context }) => {
    const backend = await setupRevisionCheckedBackend(context);
    const page = await context.newPage();

    await page.addInitScript(() => {
      const origDelete = IDBObjectStore.prototype.delete;
      IDBObjectStore.prototype.delete = function (...args: Parameters<IDBObjectStore["delete"]>) {
        if (sessionStorage.getItem("dsFailAllDel") === "1" && this.name === "resume_drafts") {
          sessionStorage.setItem("dsFailAllDelHits", String(Number(sessionStorage.getItem("dsFailAllDelHits") || "0") + 1));
          try { this.transaction.abort(); } catch {}
          throw new DOMException("Simulated AbortError", "AbortError");
        }
        return origDelete.apply(this, args);
      };
    });

    await signIn(page);
    await seedBranch(page, { writerId: "writer-A", baseRevision: 11, localRevision: 1, title: "FirstDraft", updatedAtMs: Date.now() - 2000 });
    await seedBranch(page, { writerId: "writer-B", baseRevision: 11, localRevision: 1, title: "SecondDraft", updatedAtMs: Date.now() });

    await page.goto(`/resumes/${RESUME_ID}`);
    await page.evaluate(() => {
      sessionStorage.setItem("dsFailAllDel", "1");
      sessionStorage.setItem("dsFailAllDelHits", "0");
    });

    // DS-03: Both cleanups fail (flag persists in sessionStorage across reload!)
    await page.getByRole("button", { name: "Review", exact: true }).click();
    await page.getByRole("button", { name: /FirstDraft/ }).click();
    await page.getByRole("button", { name: "Keep latest saved version", exact: true }).click();
    await expect(page.getByRole("textbox", { name: "Resume name" })).toHaveValue("Accepted Server Content", { timeout: 5000 });
    await expect(page.getByRole("button", { name: /older draft couldn't be removed/i })).toBeVisible({ timeout: 5000 });

    // DS-06 / DS-08: Immediate reload before physical cleanup finishes
    await page.reload();
    await expect(page.getByRole("button", { name: "Review", exact: true })).toBeVisible({ timeout: 5000 });
    await page.getByRole("button", { name: "Review", exact: true }).click();
    await expect(page.getByRole("dialog")).toContainText("SecondDraft");
    await expect(page.getByRole("dialog")).not.toContainText("FirstDraft");
    await page.getByRole("button", { name: "Keep latest saved version", exact: true }).click();
    await expect(page.getByRole("textbox", { name: "Resume name" })).toHaveValue("Accepted Server Content", { timeout: 5000 });

    // Verify both AbortErrors actually fired and both records remain dirty:false, discarded:true
    const abortHits = await page.evaluate(() => Number(sessionStorage.getItem("dsFailAllDelHits") || "0"));
    expect(abortHits).toBeGreaterThanOrEqual(2);
    const snap = await readIdbSnapshot(page);
    expect(snap.branches.filter((b) => b.dirty)).toHaveLength(0);
    expect(snap.branches.filter((b) => b.discarded)).toHaveLength(2);

    // Repeated reloads never resurrect or PATCH!
    await page.reload();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1100);
    expect(await page.getByRole("textbox", { name: "Resume name" }).inputValue()).toBe("Accepted Server Content");
    expect(backend.getPatchRequests()).toHaveLength(0);
    expect(backend.getServer().revision).toBe(11);

    // DS-19: Storage recovers -> reload opportunistically removes leftover discarded records
    await page.evaluate(() => {
      sessionStorage.setItem("dsFailAllDel", "0");
    });
    await page.reload();
    await page.waitForLoadState("networkidle");
    await expect.poll(async () => (await readIdbSnapshot(page)).branches.length, { timeout: 5000 }).toBe(0);
    expect(backend.getPatchRequests()).toHaveLength(0);
  });

  test("DS-05 & DS-30: QuotaExceededError persisting discard decision aborts safely with honest message and never claims resolution complete", async ({ context }) => {
    const backend = await setupRevisionCheckedBackend(context);
    const page = await context.newPage();

    await page.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      w.__dsFailPut = false;
      w.__dsFailPutHits = 0;
      const origPut = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore["put"]>) {
        if (w.__dsFailPut && this.name === "resume_drafts") {
          w.__dsFailPutHits = Number(w.__dsFailPutHits || 0) + 1;
          throw new DOMException("Simulated QuotaExceededError on discard", "QuotaExceededError");
        }
        return origPut.apply(this, args);
      };
    });

    await signIn(page);
    await seedBranch(page, { writerId: "writer-A", baseRevision: 10, localRevision: 1, title: "QuotaProtectedDraft" });

    await page.goto(`/resumes/${RESUME_ID}`);
    await page.getByRole("button", { name: "Review", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.evaluate(() => {
      (window as unknown as Record<string, unknown>).__dsFailPut = true;
    });
    await page.getByRole("button", { name: "Keep latest saved version", exact: true }).click();

    await page.waitForFunction(() => Number((window as unknown as Record<string, unknown>).__dsFailPutHits || 0) >= 1, { timeout: 5000 });
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("dialog").getByRole("alert")).toContainText(/have not been discarded/i);
    expect(await page.getByRole("textbox", { name: "Resume name" }).inputValue()).toBe("QuotaProtectedDraft");
    const snap = await readIdbSnapshot(page);
    expect(snap.branches).toHaveLength(1);
    expect(snap.branches[0].dirty).toBe(true);
    expect(snap.branches[0].discarded).toBe(false);
    expect(backend.getPatchRequests()).toHaveLength(0);
    expect(backend.getServer().revision).toBe(11);
  });

  test("DS-09, DS-10, DS-12, DS-13, DS-14 & DS-27: newer localRevision (even identical text), 3 drafts, and other resumes/accounts survive", async ({ context }) => {
    const backend = await setupRevisionCheckedBackend(context);
    const page = await context.newPage();

    await page.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      w.__dsFailDelOnce = false;
      const origDelete = IDBObjectStore.prototype.delete;
      IDBObjectStore.prototype.delete = function (...args: Parameters<IDBObjectStore["delete"]>) {
        if (w.__dsFailDelOnce && this.name === "resume_drafts") {
          try { this.transaction.abort(); } catch {}
          throw new DOMException("Simulated AbortError", "AbortError");
        }
        return origDelete.apply(this, args);
      };
    });

    await signIn(page);
    // 3 drafts on RESUME_ID at baseRevision 11
    await seedBranch(page, { writerId: "writer-A", baseRevision: 11, localRevision: 1, title: "DraftOne", updatedAtMs: Date.now() - 3000 });
    await seedBranch(page, { writerId: "writer-B", baseRevision: 11, localRevision: 1, title: "DraftTwo", updatedAtMs: Date.now() - 2000 });
    await seedBranch(page, { writerId: "writer-C", baseRevision: 11, localRevision: 1, title: "DraftThree", updatedAtMs: Date.now() - 1000 });
    // Separate resume & separate account MUST remain untouched
    await seedBranch(page, { uid: UID, resumeId: OTHER_RESUME_ID, writerId: "writer-other-res", baseRevision: 4, localRevision: 1, title: "OtherResumeDraft" });
    await seedBranch(page, { uid: OTHER_UID, resumeId: RESUME_ID, writerId: "writer-other-uid", baseRevision: 11, localRevision: 1, title: "OtherAccountDraft" });

    await page.goto(`/resumes/${RESUME_ID}`);
    await page.evaluate(() => {
      (window as unknown as Record<string, unknown>).__dsFailDelOnce = true;
    });
    await page.getByRole("button", { name: "Review", exact: true }).click();
    await page.getByRole("button", { name: /DraftOne/ }).click();
    await page.getByRole("button", { name: "Keep latest saved version", exact: true }).click();
    await expect(page.getByRole("textbox", { name: "Resume name" })).toHaveValue("Accepted Server Content", { timeout: 5000 });

    // Reload: DraftOne stays suppressed; DraftTwo & DraftThree appear!
    await page.reload();
    await page.getByRole("button", { name: "Review", exact: true }).click();
    await expect(page.getByRole("dialog")).toContainText("DraftTwo");
    await expect(page.getByRole("dialog")).toContainText("DraftThree");
    await expect(page.getByRole("dialog")).not.toContainText("DraftOne");

    // DS-09 & DS-10: Bump writer-A to localRevision: 2 with IDENTICAL content ("DraftOne")
    await seedBranch(page, {
      writerId: "writer-A",
      baseRevision: 11,
      localRevision: 2,
      title: "DraftOne",
      summary: "DraftOne",
      dirty: true,
      updatedAtMs: Date.now(),
    });
    await page.evaluate(() => {
      (window as unknown as Record<string, unknown>).__dsFailDelOnce = false;
    });
    await page.reload();
    await page.getByRole("button", { name: "Review", exact: true }).click();
    // Newer localRevision 2 from writer-A with identical content MUST reappear as recoverable!
    await expect(page.getByRole("dialog")).toContainText("DraftOne");
    await expect(page.getByRole("dialog")).toContainText("DraftTwo");
    await expect(page.getByRole("dialog")).toContainText("DraftThree");

    // Other resume & other account untouched
    const otherResSnap = await readIdbSnapshot(page, UID, OTHER_RESUME_ID);
    const otherUidSnap = await readIdbSnapshot(page, OTHER_UID, RESUME_ID);
    expect(otherResSnap.branches).toHaveLength(1);
    expect(otherResSnap.branches[0].title).toBe("OtherResumeDraft");
    expect(otherUidSnap.branches).toHaveLength(1);
    expect(otherUidSnap.branches[0].title).toBe("OtherAccountDraft");
    expect(backend.getPatchRequests()).toHaveLength(0);
    expect(backend.getServer().revision).toBe(11);
  });

  test("DS-22 & DS-24: legitimate single offline draft at matching server revision still auto-recovers with exactly 1 PATCH", async ({ context }) => {
    const backend = await setupRevisionCheckedBackend(context);
    const page = await context.newPage();

    await signIn(page);
    await seedBranch(page, {
      writerId: "writer-legit",
      baseRevision: 11,
      localRevision: 3,
      title: "Legit Offline Draft",
      summary: "Legit Offline Draft",
      dirty: true,
    });

    await page.goto(`/resumes/${RESUME_ID}`);
    await expect(page.getByRole("textbox", { name: "Resume name" })).toHaveValue("Legit Offline Draft", { timeout: 5000 });
    await expect(page.locator("header").getByRole("status")).toContainText("All changes saved", { timeout: 5000 });
    const patches = backend.getPatchRequests();
    expect(patches).toHaveLength(1);
    expect(patches[0]).toMatchObject({ expectedRevision: 11, status: 200, resultingRevision: 12, title: "Legit Offline Draft" });
    expect(backend.getServer().revision).toBe(12);
    expect((await readIdbSnapshot(page)).branches).toHaveLength(0);
  });
});
