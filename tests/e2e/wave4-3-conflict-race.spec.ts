import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const UID = "uid-w43-alice";
const EMAIL = "w43.alice@example.test";
const NAME = "Alice Wave43";
const RESUME_ID = "33333333-3333-4333-8333-333333333333";
const OTHER_ID = "44444444-4444-4444-8444-444444444444";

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
    ats_score_after: 88,
    missing_skills: [],
    created_at: now,
    updated_at: now,
  };
}

async function setupMockBackend(context: BrowserContext) {
  let currentServer = makeResume(RESUME_ID, "Server Rev 11", 11, "SERVER-REV-11-SUMMARY");
  const otherServer = makeResume(OTHER_ID, "Other Resume", 5, "OTHER-RESUME-SUMMARY");
  let getCount = 0;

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
      if (req.method() === "GET") {
        getCount += 1;
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "ok", resume: currentServer }) });
      }
      if (req.method() === "PATCH") {
        return route.fulfill({
          status: 409,
          contentType: "application/json",
          body: JSON.stringify({ error: "Version conflict" }),
        });
      }
    }
    if (p === `/api/resumes/${OTHER_ID}`) {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "ok", resume: otherServer }) });
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "ok" }) });
  });

  return {
    setServer: (r: ReturnType<typeof makeResume>) => {
      currentServer = r;
    },
    getCount: () => getCount,
  };
}

async function signIn(page: Page) {
  await page.goto("/sign-in");
  await page.getByRole("textbox", { name: "Email address" }).fill(EMAIL);
  await page.locator('input[name="password"]').fill("pass12345");
  await page.locator('button[type="submit"]').click();
  await page.waitForURL("**/dashboard");
}

async function seedStaleBranch(page: Page, localTitle: string, baseRevision = 10, writerId = "writer-seed") {
  const localDoc = makeResume(RESUME_ID, localTitle, baseRevision, `LOCAL-DRAFT-${localTitle}`);
  await page.evaluate(
    async ({ uid, id, doc, baseRev, wId }) => {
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
            key: `${uid}:${id}:${wId}`,
            uid,
            resumeId: id,
            writerId: wId,
            baseRevision: baseRev,
            lastConfirmedRevision: baseRev,
            localRevision: 1,
            schemaVersion: 2,
            dirty: true,
            payloadHash: "123:stalehash",
            updatedAtMs: Date.now(),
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
    { uid: UID, id: RESUME_ID, doc: localDoc, baseRev: baseRevision, wId: writerId }
  );
}

async function readBranches(page: Page) {
  return page.evaluate(
    async ({ uid, id }) =>
      new Promise<Array<{ key: string; baseRevision: number; dirty: boolean; title: string }>>((resolve) => {
        const q = indexedDB.open("rb_workspace_drafts_v1");
        q.onsuccess = () => {
          const tx = q.result.transaction("resume_drafts", "readonly");
          const req = tx.objectStore("resume_drafts").getAll();
          req.onsuccess = () => {
            const rows = (req.result || [])
              .filter((r: { uid: string; resumeId: string }) => r.uid === uid && r.resumeId === id)
              .map((r: { key: string; baseRevision: number; dirty: boolean; draft: { title: string } }) => ({
                key: r.key,
                baseRevision: r.baseRevision,
                dirty: r.dirty,
                title: r.draft.title,
              }));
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
    { uid: UID, id: RESUME_ID }
  );
}

test.describe("PERSISTENCE-W43-01 — Conflict Cleanup Race Closure (Chromium + Real IndexedDB)", () => {
  test("W43-01: revision 14 announced while IDB cleanup is paused prevents applying rev 11 and preserves recovery draft", async ({ context }) => {
    const backend = await setupMockBackend(context);
    const page = await context.newPage();

    // Deterministic barrier pausing pre-commit IDB read validation (or delete on older delete-first builds).
    // Uses an `oncomplete` property wrapper because local-drafts.ts assigns tx.oncomplete AFTER calling getAll().
    await page.addInitScript(() => {
      const origDelete = IDBObjectStore.prototype.delete;
      const origGetAll = IDBIndex.prototype.getAll;
      const nativeDesc = Object.getOwnPropertyDescriptor(IDBTransaction.prototype, "oncomplete");
      let pausedOnce = false;
      const w = window as unknown as Record<string, unknown>;
      w.__w43DeleteEntered = false;
      w.__w43ReleaseDelete = null;
      w.__w43ArmPause = false;
      const wrapTx = (tx: IDBTransaction) => {
        pausedOnce = true;
        const gate = new Promise<void>((res) => {
          w.__w43ReleaseDelete = res;
        });
        let handler: ((this: IDBTransaction, ev: Event) => unknown) | null =
          nativeDesc?.get?.call(tx) ?? tx.oncomplete;
        Object.defineProperty(tx, "oncomplete", {
          configurable: true,
          get() { return handler; },
          set(fn: ((this: IDBTransaction, ev: Event) => unknown) | null) {
            handler = fn;
            nativeDesc?.set?.call(tx, function (this: IDBTransaction, ev: Event) {
              w.__w43DeleteEntered = true;
              void gate.then(() => {
                handler?.call(tx, ev);
              });
            });
          },
        });
        if (handler) {
          nativeDesc?.set?.call(tx, function (this: IDBTransaction, ev: Event) {
            w.__w43DeleteEntered = true;
            void gate.then(() => {
              handler?.call(tx, ev);
            });
          });
        }
      };
      IDBObjectStore.prototype.delete = function (...args: Parameters<IDBObjectStore["delete"]>) {
        const req = origDelete.apply(this, args);
        if (w.__w43ArmPause && !pausedOnce && this.name === "resume_drafts") {
          wrapTx(this.transaction);
        }
        return req;
      };
      IDBIndex.prototype.getAll = function (...args: Parameters<IDBIndex["getAll"]>) {
        const req = origGetAll.apply(this, args);
        if (w.__w43ArmPause && !pausedOnce && this.objectStore.name === "resume_drafts") {
          wrapTx(this.objectStore.transaction);
        }
        return req;
      };
    });

    await signIn(page);
    backend.setServer(makeResume(RESUME_ID, "Server Rev 11", 11, "SERVER-REV-11-SUMMARY"));
    await seedStaleBranch(page, "Local Recoverable Title", 10);

    await page.goto(`/resumes/${RESUME_ID}`);
    await page.getByRole("button", { name: "Review", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();

    // Arm barrier right before clicking Keep latest saved version
    await page.evaluate(() => {
      (window as unknown as Record<string, unknown>).__w43ArmPause = true;
    });
    // Click Keep latest saved version -> fetches rev 11 -> pauses inside pre-commit recovery validation!
    await page.getByRole("button", { name: "Keep latest saved version", exact: true }).click();
    await page.waitForFunction(() => (window as unknown as Record<string, unknown>).__w43DeleteEntered === true, { timeout: 10000 });

    // While cleanup validation is paused, another tab announces revision 14 (and server moves to 14)
    backend.setServer(makeResume(RESUME_ID, "Server Rev 14 Winner", 14, "SERVER-REV-14-SUMMARY"));
    await page.evaluate(
      ({ uid, id }) => {
        const ch = new BroadcastChannel("rb-draft-sync");
        ch.postMessage({ uid, resumeId: id, revision: 14 });
        ch.close();
      },
      { uid: UID, id: RESUME_ID }
    );
    await page.waitForFunction(
      () => document.body.innerText.includes("Server Rev 14 Winner") || document.body.innerText.includes("Revision 14"),
      { timeout: 5000 }
    );

    // Release the paused barrier!
    await page.evaluate(() => {
      const fn = (window as unknown as Record<string, unknown>).__w43ReleaseDelete as (() => void) | null;
      fn?.();
    });
    await page.waitForFunction(
      () => Boolean(document.querySelector('[role="dialog"] [role="alert"]')?.textContent?.trim()),
      { timeout: 5000 }
    );

    // ASSERTIONS:
    // 1. Stale revision 11 MUST NOT have been applied!
    const titleVal = await page.getByRole("textbox", { name: "Resume name" }).inputValue();
    expect(titleVal).not.toBe("Server Rev 11");
    expect(titleVal).toBe("Local Recoverable Title");

    // 2. Conflict dialog MUST remain open and actionable!
    await expect(page.getByRole("dialog")).toBeVisible();

    // 3. Recoverable local draft MUST still exist in IndexedDB!
    const branches = await readBranches(page);
    expect(branches.some((b) => b.dirty && b.title === "Local Recoverable Title")).toBe(true);
  });

  test("W43-02: user typing during paused cleanup prevents applying stale rev 11 and preserves typed text", async ({ context }) => {
    const backend = await setupMockBackend(context);
    const page = await context.newPage();

    await page.addInitScript(() => {
      const origDelete = IDBObjectStore.prototype.delete;
      const origGetAll = IDBIndex.prototype.getAll;
      const nativeDesc = Object.getOwnPropertyDescriptor(IDBTransaction.prototype, "oncomplete");
      let pausedOnce = false;
      const w = window as unknown as Record<string, unknown>;
      w.__w43DeleteEntered2 = false;
      w.__w43ReleaseDelete2 = null;
      w.__w43ArmPause2 = false;
      const wrapTx = (tx: IDBTransaction) => {
        pausedOnce = true;
        const gate = new Promise<void>((res) => {
          w.__w43ReleaseDelete2 = res;
        });
        let handler: ((this: IDBTransaction, ev: Event) => unknown) | null =
          nativeDesc?.get?.call(tx) ?? tx.oncomplete;
        Object.defineProperty(tx, "oncomplete", {
          configurable: true,
          get() { return handler; },
          set(fn: ((this: IDBTransaction, ev: Event) => unknown) | null) {
            handler = fn;
            nativeDesc?.set?.call(tx, function (this: IDBTransaction, ev: Event) {
              w.__w43DeleteEntered2 = true;
              void gate.then(() => {
                handler?.call(tx, ev);
              });
            });
          },
        });
        if (handler) {
          nativeDesc?.set?.call(tx, function (this: IDBTransaction, ev: Event) {
            w.__w43DeleteEntered2 = true;
            void gate.then(() => {
              handler?.call(tx, ev);
            });
          });
        }
      };
      IDBObjectStore.prototype.delete = function (...args: Parameters<IDBObjectStore["delete"]>) {
        const req = origDelete.apply(this, args);
        if (w.__w43ArmPause2 && !pausedOnce && this.name === "resume_drafts") {
          wrapTx(this.transaction);
        }
        return req;
      };
      IDBIndex.prototype.getAll = function (...args: Parameters<IDBIndex["getAll"]>) {
        const req = origGetAll.apply(this, args);
        if (w.__w43ArmPause2 && !pausedOnce && this.objectStore.name === "resume_drafts") {
          wrapTx(this.objectStore.transaction);
        }
        return req;
      };
    });

    await signIn(page);
    backend.setServer(makeResume(RESUME_ID, "Server Rev 11", 11, "SERVER-REV-11-SUMMARY"));
    await seedStaleBranch(page, "Initial Local Title", 10);

    await page.goto(`/resumes/${RESUME_ID}`);
    await page.getByRole("button", { name: "Review", exact: true }).click();
    await page.evaluate(() => {
      (window as unknown as Record<string, unknown>).__w43ArmPause2 = true;
    });
    await page.getByRole("button", { name: "Keep latest saved version", exact: true }).click();
    await page.waitForFunction(() => (window as unknown as Record<string, unknown>).__w43DeleteEntered2 === true, { timeout: 10000 });

    // Edit title while dialog/cleanup validation is in flight
    await page.keyboard.press("Escape").catch(() => {});
    const nameInput = page.getByRole("textbox", { name: "Resume name" });
    await nameInput.fill("Typed During Cleanup Survivor");
    await page.evaluate(() => {
      const fn = (window as unknown as Record<string, unknown>).__w43ReleaseDelete2 as (() => void) | null;
      fn?.();
    });
    await page.waitForFunction(
      () => Boolean(document.querySelector('[role="dialog"] [role="alert"]')?.textContent?.trim()),
      { timeout: 5000 }
    );

    expect(await nameInput.inputValue()).toBe("Typed During Cleanup Survivor");
  });

  test("W43-06 & W43-08: IDB cleanup failure keeps conflict open with recovery intact; retry with latest rev resolves cleanly", async ({ context }) => {
    const backend = await setupMockBackend(context);
    const page = await context.newPage();

    await page.addInitScript(() => {
      const origDelete = IDBObjectStore.prototype.delete;
      (window as unknown as Record<string, unknown>).__w43FailDelete = true;
      IDBObjectStore.prototype.delete = function (...args: Parameters<IDBObjectStore["delete"]>) {
        if ((window as unknown as Record<string, unknown>).__w43FailDelete && this.name === "resume_drafts") {
          throw new DOMException("Simulated IDB delete failure", "InvalidStateError");
        }
        return origDelete.apply(this, args);
      };
    });

    await signIn(page);
    backend.setServer(makeResume(RESUME_ID, "Server Rev 11", 11));
    await seedStaleBranch(page, "Local Protected Draft", 10);

    await page.goto(`/resumes/${RESUME_ID}`);
    await page.getByRole("button", { name: "Review", exact: true }).click();
    await page.getByRole("button", { name: "Keep latest saved version", exact: true }).click();
    await page.waitForTimeout(300);

    // Under Option A (commit before delete), server rev 11 commits while cleanup failure is
    // surfaced honestly in the header live status with a Retry button (NEVER "All changes saved"),
    // and the un-removed record stays in IDB until Retry succeeds.
    const cleanupBtn = page.getByRole("button", { name: /older draft couldn't be removed/i });
    await expect(cleanupBtn).toBeVisible({ timeout: 5000 });
    expect((await readBranches(page)).length).toBe(1);
    expect(await page.locator("header").getByRole("status").textContent()).not.toContain("All changes saved");

    // Now allow cleanup -> clicking the header Retry button finishes deleting the obsolete snapshot!
    await page.evaluate(() => {
      (window as unknown as Record<string, unknown>).__w43FailDelete = false;
    });
    await cleanupBtn.click();
    await expect(page.locator("header").getByRole("status")).toContainText("All changes saved", { timeout: 5000 });
    expect(await page.getByRole("textbox", { name: "Resume name" }).inputValue()).toBe("Server Rev 11");
    expect((await readBranches(page)).length).toBe(0);
  });

  test("W43-04, W43-05 & W43-11: unrelated broadcast ignored, monotonic floor 12->14->17 enforced, and double-click triggers single cleanup", async ({ context }) => {
    const backend = await setupMockBackend(context);
    const page = await context.newPage();

    await page.addInitScript(() => {
      const origDelete = IDBObjectStore.prototype.delete;
      (window as unknown as Record<string, unknown>).__w43DeleteCalls = 0;
      IDBObjectStore.prototype.delete = function (...args: Parameters<IDBObjectStore["delete"]>) {
        if (this.name === "resume_drafts") {
          (window as unknown as Record<string, unknown>).__w43DeleteCalls =
            Number((window as unknown as Record<string, unknown>).__w43DeleteCalls || 0) + 1;
        }
        return origDelete.apply(this, args);
      };
    });

    await signIn(page);
    backend.setServer(makeResume(RESUME_ID, "Server Rev 17 Winner", 17));
    await seedStaleBranch(page, "Local Multi Broadcast", 10);

    await page.goto(`/resumes/${RESUME_ID}`);
    // Unrelated resume broadcast must not affect this draft
    await page.evaluate(({ uid, otherId }) => {
      const ch = new BroadcastChannel("rb-draft-sync");
      ch.postMessage({ uid, resumeId: otherId, revision: 99 });
      ch.close();
    }, { uid: UID, otherId: OTHER_ID });

    // Monotonic bursts on this resume: 12 -> 14 -> 17 -> 13
    await page.evaluate(({ uid, id }) => {
      const ch = new BroadcastChannel("rb-draft-sync");
      for (const rev of [12, 14, 17, 13]) {
        ch.postMessage({ uid, resumeId: id, revision: rev });
      }
      ch.close();
    }, { uid: UID, id: RESUME_ID });

    await page.getByRole("button", { name: "Review", exact: true }).click();
    // Stale rev 14 retry must NOT resolve when floor is 17
    backend.setServer(makeResume(RESUME_ID, "Stale Rev 14", 14));
    const keepBtn = page.getByRole("button", { name: "Keep latest saved version", exact: true });
    await keepBtn.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await page.getByRole("textbox", { name: "Resume name" }).inputValue()).toBe("Local Multi Broadcast");

    // Valid rev 17 + rapid double click must execute only 1 destructive delete
    backend.setServer(makeResume(RESUME_ID, "Server Rev 17 Winner", 17));
    await keepBtn.dblclick();
    await expect(page.getByRole("dialog")).toBeHidden({ timeout: 5000 });
    expect(await page.getByRole("textbox", { name: "Resume name" }).inputValue()).toBe("Server Rev 17 Winner");
    const delCalls = await page.evaluate(() => Number((window as unknown as Record<string, unknown>).__w43DeleteCalls || 0));
    expect(delCalls).toBe(1);
  });
});
