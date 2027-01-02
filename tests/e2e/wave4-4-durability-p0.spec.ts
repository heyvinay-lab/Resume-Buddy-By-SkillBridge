import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const UID = "uid-dr-p0-alice";
const EMAIL = "dr.p0.alice@example.test";
const NAME = "Alice Durability";
const RESUME_ID = "55555555-5555-4555-8555-555555555555";
const OTHER_ID = "66666666-6666-4666-8666-666666666666";

function makeFakeJwt() {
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
    user_id: UID,
    sub: UID,
    iat: now,
    exp: now + 3600,
    email: EMAIL,
    email_verified: true,
    name: NAME,
    firebase: { identities: { email: [EMAIL] }, sign_in_provider: "password" },
  })}.test-signature`;
}

function makeResume(id: string, title: string, revision: number, summary = `Summary for ${title}.`) {
  const now = new Date().toISOString();
  return {
    id,
    user_id: UID,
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
        phone: "+1 555-010-9090",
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

async function setupMockBackend(context: BrowserContext) {
  let currentServer = makeResume(RESUME_ID, "Server Rev 11", 11, "SERVER-REV-11-SUMMARY");
  const otherServer = makeResume(OTHER_ID, "Other Resume", 5, "OTHER-RESUME-SUMMARY");
  let force401 = false;
  let patchCount = 0;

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
        body: JSON.stringify({ status: "ok", resumes: [currentServer, otherServer] }),
      });
    }
    if (p === `/api/resumes/${RESUME_ID}/publication`) {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ publication: null }) });
    }
    if (p === `/api/resumes/${RESUME_ID}`) {
      if (force401) {
        return route.fulfill({
          status: 401,
          contentType: "application/json",
          body: JSON.stringify({ error: "Your session expired." }),
        });
      }
      if (req.method() === "GET") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ status: "ok", resume: currentServer }),
        });
      }
      if (req.method() === "PATCH") {
        patchCount += 1;
        return route.fulfill({
          status: 409,
          contentType: "application/json",
          body: JSON.stringify({ error: "Version conflict" }),
        });
      }
    }
    if (p === `/api/resumes/${OTHER_ID}`) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", resume: otherServer }),
      });
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "ok" }) });
  });

  return {
    setServer: (r: ReturnType<typeof makeResume>) => {
      currentServer = r;
    },
    setForce401: (v: boolean) => {
      force401 = v;
    },
    getPatchCount: () => patchCount,
  };
}

async function signIn(page: Page) {
  await page.goto("/sign-in");
  await page.getByRole("textbox", { name: "Email address" }).fill(EMAIL);
  await page.locator('input[name="password"]').fill("pass12345");
  await page.locator('button[type="submit"]').click();
  await page.waitForURL("**/dashboard");
}

async function seedBranch(
  page: Page,
  opts: {
    title: string;
    baseRevision?: number;
    localRevision?: number;
    writerId?: string;
    payloadHash?: string;
    uid?: string;
    resumeId?: string;
    updatedAtMs?: number;
  }
) {
  const uid = opts.uid ?? UID;
  const resumeId = opts.resumeId ?? RESUME_ID;
  const baseRevision = opts.baseRevision ?? 10;
  const localRevision = opts.localRevision ?? 1;
  const writerId = opts.writerId ?? "writer-seed-p0b";
  const localDoc = makeResume(resumeId, opts.title, baseRevision, `LOCAL-MARKER-${opts.title}`);
  await page.evaluate(
    async ({ u, id, doc, baseRev, localRev, wId, hash, ts }) => {
      await new Promise<void>((resolve, reject) => {
        const q = indexedDB.open("rb_workspace_drafts_v1");
        q.onupgradeneeded = () => {
          const db = q.result;
          const store = db.objectStoreNames.contains("resume_drafts")
            ? q.transaction!.objectStore("resume_drafts")
            : db.createObjectStore("resume_drafts", { keyPath: "key" });
          if (!store.indexNames.contains("by_uid")) store.createIndex("by_uid", "uid", { unique: false });
          if (!store.indexNames.contains("by_uid_resume")) store.createIndex("by_uid_resume", ["uid", "resumeId"], { unique: false });
        };
        q.onsuccess = () => {
          const tx = q.result.transaction("resume_drafts", "readwrite");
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
            draft: doc,
          });
          tx.oncomplete = () => {
            q.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
        q.onerror = () => reject(q.error);
      });
    },
    {
      u: uid,
      id: resumeId,
      doc: localDoc,
      baseRev: baseRevision,
      localRev: localRevision,
      wId: writerId,
      hash: opts.payloadHash ?? "999:p0bstale",
      ts: opts.updatedAtMs ?? Date.now(),
    }
  );
}

async function readBranches(page: Page, resumeId = RESUME_ID) {
  return page.evaluate(
    async ({ uid, id }) =>
      new Promise<
        Array<{ key: string; baseRevision: number; localRevision: number; dirty: boolean; title: string; summary: string }>
      >((resolve) => {
        const q = indexedDB.open("rb_workspace_drafts_v1");
        q.onsuccess = () => {
          const tx = q.result.transaction("resume_drafts", "readonly");
          const req = tx.objectStore("resume_drafts").getAll();
          req.onsuccess = () => {
            const rows = (req.result || [])
              .filter((r: { uid: string; resumeId: string }) => r.uid === uid && r.resumeId === id)
              .map(
                (r: {
                  key: string;
                  baseRevision: number;
                  localRevision?: number;
                  dirty: boolean;
                  draft: { title: string; tailored_content?: { summary?: string } };
                }) => ({
                  key: r.key,
                  baseRevision: r.baseRevision,
                  localRevision: r.localRevision ?? 0,
                  dirty: r.dirty,
                  title: r.draft.title,
                  summary: r.draft.tailored_content?.summary ?? "",
                })
              );
            q.result.close();
            resolve(rows);
          };
          req.onerror = () => {
            q.result.close();
            resolve([]);
          };
        };
        q.onerror = () => resolve([]);
      }),
    { uid: UID, id: resumeId }
  );
}

test.describe("P0-B (PERSISTENCE-DURABILITY-P0) — Non-Destructive Conflict Recovery (Chromium + Real IndexedDB)", () => {
  test("DR-P0-01: rev 11 -> rev 14 during cleanup with forced QuotaExceededError on put NEVER loses the durable recovery record or lies about preservation", async ({ context }) => {
    const backend = await setupMockBackend(context);
    const page = await context.newPage();

    // Force QuotaExceededError on EVERY put once armed (simulates device out of storage during recovery!)
    // AND deterministically pause the IDB op that conflict recovery executes (read-only pre-check OR delete).
    await page.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      w.__drArmQuota = false;
      w.__drPauseArmed = false;
      w.__drPaused = false;
      w.__drRelease = null;

      const origPut = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore["put"]>) {
        if (w.__drArmQuota && this.name === "resume_drafts") {
          throw new DOMException("Simulated QuotaExceededError", "QuotaExceededError");
        }
        return origPut.apply(this, args);
      };

      const nativeDesc = Object.getOwnPropertyDescriptor(IDBTransaction.prototype, "oncomplete");
      const wrapTx = (tx: IDBTransaction) => {
        const gate = new Promise<void>((res) => {
          w.__drRelease = res;
        });
        let handler: ((this: IDBTransaction, ev: Event) => unknown) | null =
          nativeDesc?.get?.call(tx) ?? tx.oncomplete;
        Object.defineProperty(tx, "oncomplete", {
          configurable: true,
          get() { return handler; },
          set(fn: ((this: IDBTransaction, ev: Event) => unknown) | null) {
            handler = fn;
            nativeDesc?.set?.call(tx, function (this: IDBTransaction, ev: Event) {
              w.__drPaused = true;
              void gate.then(() => {
                handler?.call(tx, ev);
              });
            });
          },
        });
        if (handler) {
          nativeDesc?.set?.call(tx, function (this: IDBTransaction, ev: Event) {
            w.__drPaused = true;
            void gate.then(() => {
              handler?.call(tx, ev);
            });
          });
        }
      };

      const origDelete = IDBObjectStore.prototype.delete;
      IDBObjectStore.prototype.delete = function (...args: Parameters<IDBObjectStore["delete"]>) {
        const req = origDelete.apply(this, args);
        if (w.__drPauseArmed && !w.__drPaused && this.name === "resume_drafts") {
          w.__drPauseArmed = false;
          wrapTx(this.transaction);
        }
        return req;
      };

      const origGetAll = IDBIndex.prototype.getAll;
      IDBIndex.prototype.getAll = function (...args: Parameters<IDBIndex["getAll"]>) {
        const req = origGetAll.apply(this, args);
        if (w.__drPauseArmed && !w.__drPaused && this.objectStore.name === "resume_drafts") {
          w.__drPauseArmed = false;
          wrapTx(this.objectStore.transaction);
        }
        return req;
      };
    });

    await signIn(page);
    backend.setServer(makeResume(RESUME_ID, "Server Rev 11", 11, "SERVER-REV-11-SUMMARY"));
    await seedBranch(page, { title: "Local Recoverable Title", baseRevision: 10 });

    await page.goto(`/resumes/${RESUME_ID}`);
    await page.getByRole("button", { name: "Review", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();

    // Arm quota exhaustion + deterministic cleanup barrier right before clicking Keep latest
    await page.evaluate(() => {
      const w = window as unknown as Record<string, unknown>;
      w.__drArmQuota = true;
      w.__drPauseArmed = true;
    });

    await page.getByRole("button", { name: "Keep latest saved version", exact: true }).click();
    await page.waitForFunction(() => (window as unknown as Record<string, unknown>).__drPaused === true, { timeout: 10000 });

    // Announce rev 14 while cleanup is paused!
    backend.setServer(makeResume(RESUME_ID, "Server Rev 14 Winner", 14, "SERVER-REV-14-SUMMARY"));
    await page.evaluate(
      ({ uid, id }) => {
        const ch = new BroadcastChannel("rb-draft-sync");
        ch.postMessage({ uid, resumeId: id, revision: 14 });
        ch.close();
      },
      { uid: UID, id: RESUME_ID }
    );

    // Wait for BroadcastChannel handler to update floor (deterministic microtask/event yield)
    await page.waitForFunction(
      () => document.body.innerText.includes("Server Rev 14 Winner") || document.body.innerText.includes("Revision 14"),
      { timeout: 5000 }
    );

    // Release cleanup barrier
    await page.evaluate(() => {
      const fn = (window as unknown as Record<string, unknown>).__drRelease as (() => void) | null;
      fn?.();
    });

    // Wait deterministically for the conflict alert or resolution error to settle
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.waitForFunction(
      () => Boolean(document.querySelector('[role="dialog"] [role="alert"]')?.textContent?.trim()),
      { timeout: 5000 }
    );

    // 1. Actual IndexedDB record MUST still exist with exact content marker!
    const branches = await readBranches(page);
    expect(branches.length).toBe(1);
    expect(branches[0].dirty).toBe(true);
    expect(branches[0].title).toBe("Local Recoverable Title");
    expect(branches[0].summary).toBe("LOCAL-MARKER-Local Recoverable Title");

    // 2. Visible editor title MUST still show the local draft (NOT stale rev 11)
    expect(await page.getByRole("textbox", { name: "Resume name" }).inputValue()).toBe("Local Recoverable Title");

    // 3. Reopen/reload in the same persistent browser context MUST recover the durable draft!
    await page.reload();
    await expect(page.getByRole("textbox", { name: "Resume name" })).toHaveValue("Local Recoverable Title");
  });

  test("DR-P0-21 & DR-P0-22: quota failure with no backup vs older durable backup displays truthful durability warnings", async ({ context }) => {
    const backend = await setupMockBackend(context);
    const page = await context.newPage();

    await page.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      w.__drArmQuota2 = false;
      const origPut = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore["put"]>) {
        if (w.__drArmQuota2 && this.name === "resume_drafts") {
          throw new DOMException("Simulated QuotaExceededError", "QuotaExceededError");
        }
        return origPut.apply(this, args);
      };
    });

    await signIn(page);
    backend.setServer(makeResume(RESUME_ID, "Server Rev 11", 11, "SERVER-REV-11-SUMMARY"));

    // DR-P0-21: clean start (NO prior durable draft) + quota error during typing
    await page.goto(`/resumes/${RESUME_ID}`);
    await expect(page.getByRole("textbox", { name: "Resume name" })).toHaveValue("Server Rev 11");
    await page.evaluate(() => {
      (window as unknown as Record<string, unknown>).__drArmQuota2 = true;
    });
    await page.getByRole("textbox", { name: "Resume name" }).fill("Memory Only Edit");
    await expect(page.getByText(/only in this tab|not backed up/i).first()).toBeVisible({ timeout: 5000 });
    expect(await page.evaluate(() => document.body.innerText)).not.toContain("Your local draft was preserved.");

    // DR-P0-22: older durable draft exists on IDB + quota error when editing further
    await page.evaluate(() => {
      (window as unknown as Record<string, unknown>).__drArmQuota2 = false;
    });
    await seedBranch(page, { title: "Older Durable Draft", baseRevision: 10 });
    await page.goto(`/resumes/${RESUME_ID}`);
    await expect(page.getByRole("textbox", { name: "Resume name" })).toHaveValue("Older Durable Draft");
    await page.evaluate(() => {
      (window as unknown as Record<string, unknown>).__drArmQuota2 = true;
    });
    await page.getByRole("textbox", { name: "Resume name" }).fill("Newer Unbacked Edit");
    await expect(page.getByText(/earlier draft is saved|previous draft is available/i).first()).toBeVisible({ timeout: 5000 });
    expect(await page.getByText(/not backed up/i).first()).toBeVisible();
  });

  test("DR-P0-10 & DR-P0-11: reload while recovery is pending recovers the intact durable draft", async ({ context }) => {
    const backend = await setupMockBackend(context);
    const page = await context.newPage();

    await signIn(page);
    backend.setServer(makeResume(RESUME_ID, "Server Rev 11", 11));
    await seedBranch(page, { title: "Pending Reload Survivor", baseRevision: 10 });

    await page.goto(`/resumes/${RESUME_ID}`);
    await page.getByRole("button", { name: "Review", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();

    // Reload browser while conflict/recovery is open
    await page.reload();
    await expect(page.getByRole("textbox", { name: "Resume name" })).toHaveValue("Pending Reload Survivor");
    const branches = await readBranches(page);
    expect(branches.some((b) => b.dirty && b.title === "Pending Reload Survivor")).toBe(true);
  });

  test("DR-P0-15: authentication expiration (401) during storage failure keeps BOTH sign-in and retry/unbacked warning", async ({ context }) => {
    const backend = await setupMockBackend(context);
    const page = await context.newPage();

    await page.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      w.__drArmQuota401 = false;
      const origPut = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore["put"]>) {
        if (w.__drArmQuota401 && this.name === "resume_drafts") {
          throw new DOMException("Simulated QuotaExceededError", "QuotaExceededError");
        }
        return origPut.apply(this, args);
      };
    });

    await signIn(page);
    backend.setServer(makeResume(RESUME_ID, "Server Rev 11", 11));
    await seedBranch(page, { title: "Auth Plus Quota Draft", baseRevision: 10 });

    await page.goto(`/resumes/${RESUME_ID}`);
    await page.getByRole("button", { name: "Review", exact: true }).click();
    await page.evaluate(() => {
      (window as unknown as Record<string, unknown>).__drArmQuota401 = true;
    });
    backend.setForce401(true);
    await page.getByRole("button", { name: "Keep latest saved version", exact: true }).click();

    await expect(page.getByRole("link", { name: /sign in/i }).first()).toBeVisible({ timeout: 5000 });
    expect((await readBranches(page)).length).toBe(1);
    expect((await readBranches(page))[0].title).toBe("Auth Plus Quota Draft");
  });

  test("DR-P0-17, DR-P0-18 & DR-P0-23: successful resolution removes ONLY obsolete snapshots, preserves unrelated/newer identical-content branches, and does not resurrect discarded content", async ({ context }) => {
    const backend = await setupMockBackend(context);
    const page = await context.newPage();

    await signIn(page);
    backend.setServer(makeResume(RESUME_ID, "Server Rev 11", 11, "SERVER-REV-11-SUMMARY"));
    // Obsolete branch that user selects and discards
    await seedBranch(page, {
      title: "Obsolete Branch To Discard",
      baseRevision: 10,
      localRevision: 1,
      writerId: "writer-obsolete",
      payloadHash: "111:obsolete",
      updatedAtMs: Date.now() - 5000,
    });
    // Unrelated writer's branch that MUST remain untouched
    await seedBranch(page, {
      title: "Unrelated Writer Survivor",
      baseRevision: 10,
      localRevision: 3,
      writerId: "writer-unrelated",
      payloadHash: "222:unrelated",
      updatedAtMs: Date.now(),
    });

    await page.goto(`/resumes/${RESUME_ID}`);
    await page.getByRole("button", { name: "Review", exact: true }).click();
    // Pick the obsolete branch explicitly if selectable
    const obsoleteOption = page.getByText("Obsolete Branch To Discard").first();
    if (await obsoleteOption.isVisible().catch(() => false)) {
      await obsoleteOption.click().catch(() => {});
    }
    await page.getByRole("button", { name: "Keep latest saved version", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeHidden({ timeout: 5000 });

    const remaining = await readBranches(page);
    expect(remaining.some((b) => b.key.endsWith("writer-obsolete"))).toBe(false);
    expect(remaining.some((b) => b.key.endsWith("writer-unrelated"))).toBe(true);
    expect(backend.getPatchCount()).toBe(0);
  });

  test("DR-P0-23 & DR-P0-18: after successful resolution, discarded draft does not resurrect on reload; identical content with higher localRevision survives", async ({ context }) => {
    const backend = await setupMockBackend(context);
    const page = await context.newPage();

    await signIn(page);
    backend.setServer(makeResume(RESUME_ID, "Server Rev 11", 11, "SERVER-REV-11-SUMMARY"));
    await seedBranch(page, {
      title: "Discarded Draft No Resurrect",
      baseRevision: 10,
      localRevision: 1,
      writerId: "writer-discard-single",
      payloadHash: "111:discard-single",
    });

    await page.goto(`/resumes/${RESUME_ID}`);
    await page.getByRole("button", { name: "Review", exact: true }).click();
    await page.getByRole("button", { name: "Keep latest saved version", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeHidden({ timeout: 5000 });
    expect(await page.getByRole("textbox", { name: "Resume name" }).inputValue()).toBe("Server Rev 11");

    // Reload: discarded local content MUST NOT resurrect!
    await page.reload();
    await expect(page.getByRole("textbox", { name: "Resume name" })).toHaveValue("Server Rev 11");
    expect((await readBranches(page)).length).toBe(0);

    // DR-P0-18: identical content with higher localRevision bumped during recovery read survives!
    await page.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      w.__drBumpArmed = false;
      w.__drBumped = false;
      const nativeDesc = Object.getOwnPropertyDescriptor(IDBTransaction.prototype, "oncomplete");
      const origGetAll = IDBIndex.prototype.getAll;
      IDBIndex.prototype.getAll = function (...args: Parameters<IDBIndex["getAll"]>) {
        const req = origGetAll.apply(this, args);
        if (w.__drBumpArmed && !w.__drBumped && this.objectStore.name === "resume_drafts") {
          w.__drBumped = true;
          const tx = this.objectStore.transaction;
          let handler: ((this: IDBTransaction, ev: Event) => unknown) | null =
            nativeDesc?.get?.call(tx) ?? tx.oncomplete;
          const runBump = (ev: Event) => {
            const q = indexedDB.open("rb_workspace_drafts_v1");
            q.onsuccess = () => {
              const wtx = q.result.transaction("resume_drafts", "readwrite");
              const store = wtx.objectStore("resume_drafts");
              const g = store.getAll();
              g.onsuccess = () => {
                for (const row of g.result || []) {
                  if (row.writerId === "writer-ident-bump") {
                    row.localRevision = (row.localRevision || 0) + 1;
                    store.put(row);
                  }
                }
              };
              wtx.oncomplete = () => {
                q.result.close();
                handler?.call(tx, ev);
              };
            };
          };
          Object.defineProperty(tx, "oncomplete", {
            configurable: true,
            get() { return handler; },
            set(fn: ((this: IDBTransaction, ev: Event) => unknown) | null) {
              handler = fn;
              nativeDesc?.set?.call(tx, runBump);
            },
          });
          if (handler) {
            nativeDesc?.set?.call(tx, runBump);
          }
        }
        return req;
      };
    });

    await seedBranch(page, {
      title: "Identical Content Bump",
      baseRevision: 10,
      localRevision: 2,
      writerId: "writer-ident-bump",
      payloadHash: "555:ident-same",
    });
    await page.goto(`/resumes/${RESUME_ID}`);
    await page.getByRole("button", { name: "Review", exact: true }).click();
    await page.evaluate(() => {
      (window as unknown as Record<string, unknown>).__drBumpArmed = true;
    });
    await page.getByRole("button", { name: "Keep latest saved version", exact: true }).click();
    await page.waitForFunction(() => (window as unknown as Record<string, unknown>).__drBumped === true, { timeout: 5000 });
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("dialog").getByRole("alert")).toContainText(/newer draft update|kept intact/i, { timeout: 5000 });
    const survivors = await readBranches(page);
    expect(survivors.some((b) => b.key.endsWith("writer-ident-bump") && b.localRevision === 3)).toBe(true);
  });

  test("DR-P0-04, DR-P0-05 & DR-P0-16: IDB read unavailable blocks unsafe commit without deleting; storage recovery lets retry finish cleanly", async ({ context }) => {
    const backend = await setupMockBackend(context);
    const page = await context.newPage();

    await page.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      w.__drBlockRead = false;
      const origGetAll = IDBIndex.prototype.getAll;
      IDBIndex.prototype.getAll = function (...args: Parameters<IDBIndex["getAll"]>) {
        if (w.__drBlockRead && this.objectStore.name === "resume_drafts") {
          throw new DOMException("Simulated IDB abort during read", "AbortError");
        }
        return origGetAll.apply(this, args);
      };
    });

    await signIn(page);
    backend.setServer(makeResume(RESUME_ID, "Server Rev 11", 11));
    await seedBranch(page, { title: "Abort Safe Survivor", baseRevision: 10 });

    await page.goto(`/resumes/${RESUME_ID}`);
    await page.getByRole("button", { name: "Review", exact: true }).click();
    await page.evaluate(() => {
      (window as unknown as Record<string, unknown>).__drBlockRead = true;
    });
    await page.getByRole("button", { name: "Keep latest saved version", exact: true }).click();
    await expect(page.getByRole("dialog").getByRole("alert")).toContainText(/could not verify|only in this tab/i, { timeout: 5000 });
    expect((await readBranches(page)).length).toBe(1);
    expect(await page.getByRole("textbox", { name: "Resume name" }).inputValue()).toBe("Abort Safe Survivor");

    // Storage recovers -> retry resolves cleanly with 0 remaining records
    await page.evaluate(() => {
      (window as unknown as Record<string, unknown>).__drBlockRead = false;
    });
    await page.getByRole("button", { name: "Keep latest saved version", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeHidden({ timeout: 5000 });
    expect(await page.getByRole("textbox", { name: "Resume name" }).inputValue()).toBe("Server Rev 11");
    expect((await readBranches(page)).length).toBe(0);
  });
});
