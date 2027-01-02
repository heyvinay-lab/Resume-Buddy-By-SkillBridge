import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const UID = "synthetic-user-A";
const OTHER_UID = "synthetic-user-B";
const EMAIL = "dw.alice@example.test";
const NAME = "Alice Watermark";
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

function makeResume(id: string, title: string, revision: number, summary = title, uid = UID) {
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
  expectedRevision: number | undefined;
  title: string | undefined;
  summary: string | undefined;
  status: number;
  resultingRevision: number;
}

async function setupRevisionCheckedBackend(context: BrowserContext) {
  let server = makeResume(RESUME_ID, "Accepted Server Content", 11, "Accepted Server Content");
  const otherResume = makeResume(OTHER_RESUME_ID, "Other Resume", 4, "Other Resume");
  const patchRequests: PatchLogEntry[] = [];
  let holdPatches = false;

  await context.route("https://identitytoolkit.googleapis.com/**", async (route) => {
    const token = makeFakeJwt();
    if (route.request().url().includes("accounts:signInWithPassword")) {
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
            providerUserInfo: [{ providerId: "password", displayName: NAME, email: EMAIL, rawId: EMAIL }],
          },
        ],
      }),
    });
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
    const p = new URL(req.url()).pathname;
    if (p === "/api/profile") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          profile: { id: UID, full_name: NAME, email: EMAIL, onboarding_completed_at: new Date().toISOString() },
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
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "ok", resume: server }) });
      }
      if (req.method() === "PATCH") {
        if (holdPatches) {
          return route.abort("failed");
        }
        const body = req.postDataJSON() as {
          revision?: number;
          title?: string;
          tailored_content?: typeof server.tailored_content;
          diff_items?: typeof server.diff_items;
        };
        if (body.revision !== server.revision) {
          patchRequests.push({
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
          tailored_content: body.tailored_content ?? server.tailored_content,
          diff_items: body.diff_items ?? server.diff_items,
          updated_at: new Date().toISOString(),
        };
        patchRequests.push({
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
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "ok", resume: otherResume }) });
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "ok" }) });
  });

  return {
    getServer: () => server,
    getPatchRequests: () => [...patchRequests],
    setHoldPatches: (v: boolean) => {
      holdPatches = v;
    },
  };
}

async function signIn(page: Page) {
  await page.goto("/sign-in");
  await page.getByRole("textbox", { name: "Email address" }).fill(EMAIL);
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
    writerId: string;
    title: string;
    summary?: string;
    baseRevision?: number;
    localRevision?: number;
    updatedAtMs?: number;
  }
) {
  const uid = opts.uid ?? UID;
  const resumeId = opts.resumeId ?? RESUME_ID;
  const baseRevision = opts.baseRevision ?? 11;
  const localRevision = opts.localRevision ?? 1;
  const doc = makeResume(resumeId, opts.title, baseRevision, opts.summary ?? opts.title, uid);
  const payloadHash = hashPayloadLikeApp(doc);

  await page.evaluate(
    async ({ u, id, wId, baseRev, localRev, hash, ts, d }) => {
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open("rb_workspace_drafts_v1");
        req.onupgradeneeded = () => {
          const db = req.result;
          const store = db.objectStoreNames.contains("resume_drafts")
            ? req.transaction!.objectStore("resume_drafts")
            : db.createObjectStore("resume_drafts", { keyPath: "key" });
          if (!store.indexNames.contains("by_uid")) store.createIndex("by_uid", "uid", { unique: false });
          if (!store.indexNames.contains("by_uid_resume")) store.createIndex("by_uid_resume", ["uid", "resumeId"], { unique: false });
        };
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
    {
      u: uid,
      id: resumeId,
      wId: opts.writerId,
      baseRev: baseRevision,
      localRev: localRevision,
      hash: payloadHash,
      ts: opts.updatedAtMs ?? Date.now(),
      d: doc,
    }
  );
}

async function readIdbAllRows(page: Page) {
  return page.evaluate(async () =>
    new Promise<{
      version: number;
      stores: string[];
      drafts: Array<Record<string, unknown>>;
      watermarks: Array<Record<string, unknown>>;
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
        void Promise.all([
          readStore("resume_drafts"),
          readStore("discard_watermarks"),
        ]).then(([drafts, watermarks]) => {
          db.close();
          resolve({ version, stores, drafts, watermarks });
        });
      };
      q.onerror = () => resolve({ version: 0, stores: [], drafts: [], watermarks: [] });
    })
  );
}

test.describe("PERSISTENCE-WATERMARK-P0 — Delayed Writer Resurrection Closure (Chromium + Real IndexedDB)", () => {
  test("DW-01: delayed canonical saveLocalResumeDraft for writer-A (base 11, local 1, FirstDraft) released AFTER physical deletion is rejected as skipped_stale with zero PATCHes", async ({ context }) => {
    const backend = await setupRevisionCheckedBackend(context);
    const tab1 = await context.newPage();
    const tab2 = await context.newPage();

    // Pause ONLY the canonical saveLocalResumeDraft open.onsuccess callback in tab2
    // BEFORE its actual IndexedDB readwrite transaction begins.
    // Force tab2's first writerId UUID to "writer-A" deterministically without touching prod code.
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

      w.__dwArmPauseOpen = false;
      w.__dwOpenPaused = false;
      w.__dwReleaseOpen = null;
      const origOpen = indexedDB.open.bind(indexedDB);
      const nativeSuccessDesc = Object.getOwnPropertyDescriptor(IDBRequest.prototype, "onsuccess");

      indexedDB.open = function (...args: Parameters<IDBFactory["open"]>) {
        const req = origOpen(...args);
        if (w.__dwArmPauseOpen && !w.__dwOpenPaused && args[0] === "rb_workspace_drafts_v1") {
          w.__dwArmPauseOpen = false;
          let handler: ((this: IDBRequest, ev: Event) => unknown) | null = null;
          Object.defineProperty(req, "onsuccess", {
            configurable: true,
            get() { return handler; },
            set(fn: ((this: IDBRequest, ev: Event) => unknown) | null) {
              handler = fn;
              nativeSuccessDesc?.set?.call(req, function (this: IDBRequest, ev: Event) {
                w.__dwOpenPaused = true;
                const gate = new Promise<void>((res) => {
                  w.__dwReleaseOpen = res;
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

    // Optional AbortError injection on tab1 for DS-01 step 3
    await tab1.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      w.__dwAbortDelete = false;
      w.__dwAbortHits = 0;
      const origDelete = IDBObjectStore.prototype.delete;
      IDBObjectStore.prototype.delete = function (...args: Parameters<IDBObjectStore["delete"]>) {
        if (w.__dwAbortDelete && this.name === "resume_drafts") {
          w.__dwAbortHits = Number(w.__dwAbortHits || 0) + 1;
          try { this.transaction.abort(); } catch {}
          throw new DOMException("Simulated AbortError during cleanup", "AbortError");
        }
        return origDelete.apply(this, args);
      };
    });

    await signIn(tab1);

    // Open tab2 on the clean rev 11 server resume BEFORE seeding writer-A/writer-B.
    // Abort PATCHes solely on tab2 to model an offline tab with an in-flight local backup.
    await tab2.route(`**/api/resumes/${RESUME_ID}`, async (route) => {
      if (route.request().method() === "PATCH") {
        return route.abort("failed");
      }
      return route.fallback();
    });
    await tab2.goto(`/resumes/${RESUME_ID}`);
    await expect(tab2.getByRole("textbox", { name: "Resume name" })).toHaveValue("Accepted Server Content", { timeout: 10000 });
    await tab2.evaluate(() => {
      (window as unknown as Record<string, unknown>).__dwArmPauseOpen = true;
    });
    await tab2.getByRole("textbox", { name: "Resume name" }).fill("FirstDraft");
    await tab2.waitForFunction(() => (window as unknown as Record<string, unknown>).__dwOpenPaused === true, { timeout: 5000 });

    // Step 3: Seed writer-A (FirstDraft) and writer-B (SecondDraft) in IDB and execute DS-01 in tab1!
    await seedBranch(tab1, {
      writerId: "writer-A",
      baseRevision: 11,
      localRevision: 1,
      title: "FirstDraft",
      updatedAtMs: Date.now() - 2000,
    });
    await seedBranch(tab1, {
      writerId: "writer-B",
      baseRevision: 11,
      localRevision: 1,
      title: "SecondDraft",
      updatedAtMs: Date.now(),
    });

    await tab1.goto(`/resumes/${RESUME_ID}`);
    await tab1.getByRole("button", { name: "Review", exact: true }).click();
    await expect(tab1.getByRole("dialog")).toBeVisible();
    await tab1.getByRole("button", { name: /FirstDraft/ }).click();
    await tab1.evaluate(() => {
      (window as unknown as Record<string, unknown>).__dwAbortDelete = true;
    });
    await tab1.getByRole("button", { name: "Keep latest saved version", exact: true }).click();
    await tab1.waitForFunction(() => Number((window as unknown as Record<string, unknown>).__dwAbortHits || 0) >= 1, { timeout: 5000 });

    // Reload tab1 and discard SecondDraft with normal cleanup
    await tab1.reload();
    await tab1.getByRole("button", { name: "Review", exact: true }).click();
    await expect(tab1.getByRole("dialog")).toContainText("SecondDraft");
    await tab1.evaluate(() => {
      (window as unknown as Record<string, unknown>).__dwAbortDelete = false;
    });
    await tab1.getByRole("button", { name: "Keep latest saved version", exact: true }).click();
    await expect(tab1.getByRole("dialog")).toBeHidden({ timeout: 5000 });

    // Step 4 & 5: Reload tab1 until all obsolete draft payloads are physically deleted from resume_drafts
    await tab1.reload();
    await expect.poll(async () => {
      const snap = await readIdbAllRows(tab1);
      return snap.drafts.filter((r) => r.recordType !== "discard_watermark").length;
    }, { timeout: 5000 }).toBe(0);

    // Confirm watermark record persists in discard_watermarks even with 0 draft rows
    const beforeRelease = await readIdbAllRows(tab1);
    expect(beforeRelease.version).toBe(4);
    expect(beforeRelease.stores).toContain("discard_watermarks");
    const writerAWm = beforeRelease.watermarks.find((w) => w.writerId === "writer-A");
    expect(writerAWm).toBeTruthy();
    expect(writerAWm?.discardedThroughLocalRevision).toBe(1);
    expect(writerAWm?.discardedAgainstServerRevision).toBe(11);

    // Step 6: Verify ZERO automatic PATCH requests occurred so far
    expect(backend.getPatchRequests()).toHaveLength(0);
    expect(backend.getServer().revision).toBe(11);

    // Step 7: Release tab2's delayed canonical saveLocalResumeDraft!
    await tab2.evaluate(() => {
      const fn = (window as unknown as Record<string, unknown>).__dwReleaseOpen as (() => void) | null;
      fn?.();
    });

    // Wait deterministically for tab2's skipped_stale rejection to flip status to Conflict / not backed up
    await expect(tab2.locator("header").getByRole("status")).toContainText(/Conflict|not backed up/i, { timeout: 5000 });
    const tab2StatusAfterRelease = (await tab2.locator("header").getByRole("status").textContent()) ?? "";
    const tab2LabelAfterRelease = (await tab2.locator("header").getByRole("status").getAttribute("aria-label")) ?? "";
    await tab2.close();

    // Capture exact IDB state after delayed writer completed
    const afterDelayedWrite = await readIdbAllRows(tab1);
    const resurrectedDrafts = afterDelayedWrite.drafts.filter(
      (r) => r.recordType !== "discard_watermark" && r.dirty === true
    );
    expect(afterDelayedWrite.watermarks.find((w) => w.writerId === "writer-A")?.discardedThroughLocalRevision).toBe(1);

    // Step 8: Reload tab1 and wait past autosave debounce boundary
    await tab1.reload();
    await tab1.waitForLoadState("networkidle");
    await tab1.waitForTimeout(1200);

    const visibleTitle = await tab1.getByRole("textbox", { name: "Resume name" }).inputValue();
    const patches = backend.getPatchRequests();
    const serverState = backend.getServer();

    expect(
      resurrectedDrafts,
      `Delayed writer recreated active draft (tab2 status="${tab2StatusAfterRelease}" aria="${tab2LabelAfterRelease}"): ${JSON.stringify(resurrectedDrafts)}`
    ).toHaveLength(0);
    expect(patches, `Unexpected PATCH requests: ${JSON.stringify(patches)}`).toHaveLength(0);
    expect(visibleTitle).toBe("Accepted Server Content");
    expect(serverState.revision).toBe(11);
    expect(serverState.title).toBe("Accepted Server Content");
    expect(serverState.tailored_content.summary).toBe("Accepted Server Content");

    // Confirm a legitimate newer edit by the user after reload still saves cleanly (11 -> 12)
    await tab1.getByRole("textbox", { name: "Resume name" }).fill("Genuine User Edit After Discard");
    await expect(tab1.locator("header").getByRole("status")).toContainText("All changes saved", { timeout: 6000 });
    expect(backend.getServer().revision).toBe(12);
    expect(backend.getServer().title).toBe("Genuine User Edit After Discard");
  });

  test("DW-06/DW-07/DW-08/DW-20: watermark blocks rebased stale localRev=1 (base=15) while permitting genuine newer localRev=2 even with identical content, and stays clean when drafts store is empty", async ({ context }) => {
    const backend = await setupRevisionCheckedBackend(context);
    const page = await context.newPage();
    await signIn(page);

    // Seed writer-A (FirstDraft, stale base 10, local 1) so conflict Review dialog opens,
    // then discard it so watermark=1 is persisted against server rev 11.
    await seedBranch(page, {
      writerId: "writer-A",
      baseRevision: 10,
      localRevision: 1,
      title: "FirstDraft",
      updatedAtMs: Date.now() - 1000,
    });
    await page.goto(`/resumes/${RESUME_ID}`);
    await page.getByRole("button", { name: "Review", exact: true }).click();
    await page.getByRole("button", { name: "Keep latest saved version", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeHidden({ timeout: 5000 });

    // DW-20: wait for resume_drafts to be empty while watermark persists, reload, 0 PATCHes
    await expect.poll(async () => (await readIdbAllRows(page)).drafts.length, { timeout: 5000 }).toBe(0);
    await page.reload();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1000);
    expect(backend.getPatchRequests()).toHaveLength(0);
    expect((await readIdbAllRows(page)).watermarks.find((w) => w.writerId === "writer-A")?.discardedThroughLocalRevision).toBe(1);

    // DW-08: simulate a delayed rebased write from writer-A with localRevision=1 and HIGHER baseRevision=15
    // Directly invoke the canonical IndexedDB schema check via save-like transaction check or page reload
    const rebasedDoc = makeResume(RESUME_ID, "Stale Rebased FirstDraft", 15, "Stale Rebased FirstDraft");
    await seedBranch(page, {
      writerId: "writer-A",
      baseRevision: 15,
      localRevision: 1,
      title: rebasedDoc.title,
      updatedAtMs: Date.now(),
    });
    // Reload: readLocalResumeDraftBranchesDetailed must suppress watermark-blocked writer-A even with baseRevision=15!
    await page.reload();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1000);
    expect(backend.getPatchRequests()).toHaveLength(0);
    expect(await page.getByRole("textbox", { name: "Resume name" }).inputValue()).toBe("Accepted Server Content");

    // DW-06/DW-07: genuine newer edit from writer-A (localRevision=2) even with IDENTICAL title/summary IS visible & recoverable!
    await seedBranch(page, {
      writerId: "writer-A",
      baseRevision: 11,
      localRevision: 2,
      title: "FirstDraft",
      summary: "FirstDraft",
      updatedAtMs: Date.now() + 1000,
    });
    await page.reload();
    await expect(page.getByRole("textbox", { name: "Resume name" })).toHaveValue("FirstDraft", { timeout: 6000 });
    expect(backend.getServer().title).toBe("FirstDraft");
    expect(backend.getServer().revision).toBe(12);
  });

  test("DW-15: QuotaExceededError writing discard_watermarks aborts discard atomically without discarding draft", async ({ context }) => {
    const backend = await setupRevisionCheckedBackend(context);
    const page = await context.newPage();

    await page.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      w.__dwQuotaWatermark = false;
      w.__dwQuotaHits = 0;
      const origPut = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore["put"]>) {
        if (w.__dwQuotaWatermark && this.name === "discard_watermarks") {
          w.__dwQuotaHits = Number(w.__dwQuotaHits || 0) + 1;
          try { this.transaction.abort(); } catch {}
          throw new DOMException("Simulated QuotaExceededError on watermark store", "QuotaExceededError");
        }
        return origPut.apply(this, args);
      };
    });

    await signIn(page);
    await seedBranch(page, {
      writerId: "writer-Q",
      baseRevision: 11,
      localRevision: 1,
      title: "Uncommitted Draft Protected By Quota",
      updatedAtMs: Date.now(),
    });
    await seedBranch(page, {
      writerId: "writer-Q2",
      baseRevision: 11,
      localRevision: 1,
      title: "Second Branch",
      updatedAtMs: Date.now() - 1000,
    });

    await page.goto(`/resumes/${RESUME_ID}`);
    await page.getByRole("button", { name: "Review", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.evaluate(() => {
      (window as unknown as Record<string, unknown>).__dwQuotaWatermark = true;
    });
    await page.getByRole("button", { name: "Keep latest saved version", exact: true }).click();
    await page.waitForFunction(() => Number((window as unknown as Record<string, unknown>).__dwQuotaHits || 0) >= 1, { timeout: 5000 });
    await expect(page.getByRole("dialog")).toContainText("Your changes have not been discarded");

    const rows = await readIdbAllRows(page);
    const branchQ = rows.drafts.find((d) => d.writerId === "writer-Q");
    expect(branchQ?.dirty).toBe(true);
    expect(Boolean(branchQ?.discarded)).toBe(false);
    expect(rows.watermarks.find((w) => w.writerId === "writer-Q")).toBeUndefined();
    expect(backend.getPatchRequests()).toHaveLength(0);
    expect(backend.getServer().revision).toBe(11);
  });

  test("DW-16: watermark store read failure fails closed with zero auto-apply and zero PATCHes", async ({ context }) => {
    const backend = await setupRevisionCheckedBackend(context);
    const page = await context.newPage();

    await page.addInitScript(() => {
      const origGetAll = IDBIndex.prototype.getAll;
      IDBIndex.prototype.getAll = function (...args: Parameters<IDBIndex["getAll"]>) {
        if (sessionStorage.getItem("dwFailWmRead") === "1" && this.objectStore.name === "discard_watermarks") {
          sessionStorage.setItem("dwFailWmHits", String(Number(sessionStorage.getItem("dwFailWmHits") || "0") + 1));
          throw new DOMException("Simulated watermark read failure", "UnknownError");
        }
        return origGetAll.apply(this, args);
      };
    });

    await signIn(page);
    await seedBranch(page, {
      writerId: "writer-R",
      baseRevision: 11,
      localRevision: 1,
      title: "Must Not Auto Apply On Wm Error",
      updatedAtMs: Date.now(),
    });
    await page.evaluate(() => {
      sessionStorage.setItem("dwFailWmRead", "1");
      sessionStorage.setItem("dwFailWmHits", "0");
    });

    await page.goto(`/resumes/${RESUME_ID}`);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1200);
    expect(Number(await page.evaluate(() => sessionStorage.getItem("dwFailWmHits")))).toBeGreaterThanOrEqual(1);
    expect(await page.getByRole("textbox", { name: "Resume name" }).inputValue()).toBe("Accepted Server Content");
    expect(backend.getPatchRequests()).toHaveLength(0);
    expect(backend.getServer().revision).toBe(11);
  });

  test("DW-23 & DW-35: v2 -> v3 non-destructive migration preserves active drafts, migrates discarded rows into discard_watermarks, and keeps unrelated writers isolated", async ({ context }) => {
    const backend = await setupRevisionCheckedBackend(context);
    const page = await context.newPage();
    await signIn(page);

    // Explicitly recreate a v2 IndexedDB (NO discard_watermarks store!) with:
    //  1) discarded: true row for writer-old-disc (localRev 1, baseRev 11)
    //  2) active dirty: true row for writer-active (localRev 1, baseRev 11)
    const activeDoc = makeResume(RESUME_ID, "Preserved Active v2 Draft", 11, "Preserved Active v2 Draft");
    const discDoc = makeResume(RESUME_ID, "Legacy Discarded v2 Draft", 11, "Legacy Discarded v2 Draft");
    const otherDoc = makeResume(OTHER_RESUME_ID, "Other Resume Active", 4, "Other Resume Active");

    await page.evaluate(
      async ({ uid, otherUid, resId, otherResId, active, activeHash, disc, discHash, other, otherHash }) => {
        await new Promise<void>((res) => {
          const d = indexedDB.deleteDatabase("rb_workspace_drafts_v1");
          d.onsuccess = () => res();
          d.onerror = () => res();
          d.onblocked = () => res();
        });
        await new Promise<void>((resolve, reject) => {
          const req = indexedDB.open("rb_workspace_drafts_v1", 2);
          req.onupgradeneeded = () => {
            const db = req.result;
            const store = db.createObjectStore("resume_drafts", { keyPath: "key" });
            store.createIndex("by_uid", "uid", { unique: false });
            store.createIndex("by_uid_resume", ["uid", "resumeId"], { unique: false });
          };
          req.onsuccess = () => {
            const db = req.result;
            const tx = db.transaction("resume_drafts", "readwrite");
            const store = tx.objectStore("resume_drafts");
            store.put({
              key: `${uid}:${resId}:writer-old-disc`,
              uid,
              resumeId: resId,
              writerId: "writer-old-disc",
              baseRevision: 11,
              lastConfirmedRevision: 11,
              localRevision: 1,
              schemaVersion: 2,
              dirty: false,
              discarded: true,
              discardedAtMs: Date.now() - 5000,
              discardedAgainstServerRevision: 11,
              payloadHash: discHash,
              updatedAtMs: Date.now() - 5000,
              draft: disc,
            });
            store.put({
              key: `${uid}:${resId}:writer-active`,
              uid,
              resumeId: resId,
              writerId: "writer-active",
              baseRevision: 11,
              lastConfirmedRevision: 11,
              localRevision: 1,
              schemaVersion: 2,
              dirty: true,
              payloadHash: activeHash,
              updatedAtMs: Date.now() - 1000,
              draft: active,
            });
            store.put({
              key: `${otherUid}:${otherResId}:writer-other-acct`,
              uid: otherUid,
              resumeId: otherResId,
              writerId: "writer-other-acct",
              baseRevision: 4,
              lastConfirmedRevision: 4,
              localRevision: 1,
              schemaVersion: 2,
              dirty: true,
              payloadHash: otherHash,
              updatedAtMs: Date.now() - 1000,
              draft: other,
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
      {
        uid: UID,
        otherUid: OTHER_UID,
        resId: RESUME_ID,
        otherResId: OTHER_RESUME_ID,
        active: activeDoc,
        activeHash: hashPayloadLikeApp(activeDoc),
        disc: discDoc,
        discHash: hashPayloadLikeApp(discDoc),
        other: otherDoc,
        otherHash: hashPayloadLikeApp(otherDoc),
      }
    );

    // Navigate to resume -> app opens v4 and runs v2 -> v4 non-destructive upgrade!
    await page.goto(`/resumes/${RESUME_ID}`);
    await expect.poll(async () => {
      const snap = await readIdbAllRows(page);
      return snap.version;
    }, { timeout: 5000 }).toBe(4);

    // Discarded v2 row was migrated into discard_watermarks AND active draft + other account row preserved!
    const snap = await readIdbAllRows(page);
    expect(snap.stores).toContain("discard_watermarks");
    const migratedWm = snap.watermarks.find((w) => w.writerId === "writer-old-disc");
    expect(migratedWm?.discardedThroughLocalRevision).toBe(1);
    expect(migratedWm?.discardedAgainstServerRevision).toBe(11);
    expect(snap.drafts.find((d) => d.writerId === "writer-active")).toBeTruthy();
    expect(snap.drafts.find((d) => d.uid === OTHER_UID && d.resumeId === OTHER_RESUME_ID)).toBeTruthy();
    // Because writer-old-disc exists as a discarded sibling at load, app does NOT silently auto-overwrite server!
    expect(backend.getPatchRequests()).toHaveLength(0);
    await expect(page.getByRole("button", { name: "Review", exact: true })).toBeVisible();
  });
});
