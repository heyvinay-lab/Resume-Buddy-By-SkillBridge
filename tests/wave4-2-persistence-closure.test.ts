import { afterEach, describe, expect, it, vi } from "vitest";
import {
  canApplyFreshServerVersion,
  deriveSavePresentation,
  hasDiffItemsChanged,
  hasTailoredContentChanged,
  resolveBroadcastFetchOutcome,
  shouldAcceptLocalAck,
} from "@/lib/resume/draft-controller";
import { emptyResume } from "@/lib/resume/document";
import {
  deleteLocalResumeDraftBranch,
  readLocalResumeDraftBranches,
  saveLocalResumeDraft,
  type LocalResumeDraftRecord,
} from "@/lib/resume/local-drafts";
import type { TailoredResume } from "@/types/resume";

const NOW = "2026-12-24T00:00:00.000Z";
const UID = "uid-w42-a";
const RESUME_ID = "11111111-1111-4111-8111-111111111111";

function makeResume(overrides: Partial<TailoredResume> = {}): TailoredResume {
  return {
    id: RESUME_ID,
    user_id: UID,
    title: "Wave 4.2 Synthetic Resume",
    kind: "base",
    revision: 10,
    job_title: null,
    job_description: "",
    template_id: "classic",
    spacing_mode: "auto",
    ats_score_before: null,
    ats_score_after: null,
    diff_items: [],
    missing_skills: [],
    published: false,
    created_at: NOW,
    updated_at: NOW,
    tailored_content: {
      ...emptyResume("Taylor Synthetic"),
      summary: "Reliable resume summary.",
    },
    ...overrides,
  };
}

interface FakeTxHooks {
  onBeforeDelete?: (key: string, map: Map<string, LocalResumeDraftRecord>) => void;
}

function makeTransactionalFakeIdb(
  initial: LocalResumeDraftRecord[] = [],
  options: { unavailable?: boolean; hooks?: FakeTxHooks } = {}
) {
  const map = new Map<string, LocalResumeDraftRecord>();
  for (const rec of initial) map.set(rec.key, { ...rec });

  if (options.unavailable) {
    return { indexedDB: undefined, map };
  }

  const indexNames = new Set(["by_uid", "by_uid_resume"]);
  const indexedDB = {
    open: vi.fn(() => {
      const req: Record<string, unknown> = {
        result: null,
        transaction: null,
        onsuccess: null,
        onerror: null,
        onblocked: null,
        onupgradeneeded: null,
      };
      queueMicrotask(() => {
        const makeStore = (tx: { _track: (fn: () => void) => void; mode: string }) => ({
          indexNames: { contains: (n: string) => indexNames.has(n) },
          createIndex: (n: string) => {
            indexNames.add(n);
            return {};
          },
          get: (key: string) => {
            const r: Record<string, unknown> = { result: undefined, onsuccess: null, onerror: null };
            tx._track(() => {
              r.result = map.has(key) ? { ...map.get(key)! } : undefined;
              (r.onsuccess as (() => void) | null)?.();
            });
            return r;
          },
          put: (value: LocalResumeDraftRecord) => {
            const r: Record<string, unknown> = { onsuccess: null, onerror: null };
            tx._track(() => {
              map.set(value.key, { ...value });
              (r.onsuccess as (() => void) | null)?.();
            });
            return r;
          },
          delete: (key: string) => {
            const r: Record<string, unknown> = { onsuccess: null, onerror: null };
            tx._track(() => {
              options.hooks?.onBeforeDelete?.(key, map);
              map.delete(key);
              (r.onsuccess as (() => void) | null)?.();
            });
            return r;
          },
          getAll: () => {
            const r: Record<string, unknown> = { result: [], onsuccess: null, onerror: null };
            tx._track(() => {
              r.result = Array.from(map.values()).map((v) => ({ ...v }));
              (r.onsuccess as (() => void) | null)?.();
            });
            return r;
          },
          index: (idxName: string) => ({
            getAll: (query: unknown) => {
              const r: Record<string, unknown> = { result: [], onsuccess: null, onerror: null };
              tx._track(() => {
                if (idxName === "by_uid_resume" && Array.isArray(query)) {
                  const [u, id] = query;
                  r.result = Array.from(map.values())
                    .filter((rec) => rec.uid === u && rec.resumeId === id)
                    .map((v) => ({ ...v }));
                } else if (idxName === "by_uid") {
                  r.result = Array.from(map.values())
                    .filter((rec) => rec.uid === query)
                    .map((v) => ({ ...v }));
                }
                (r.onsuccess as (() => void) | null)?.();
              });
              return r;
            },
            getAllKeys: (query: unknown) => {
              const r: Record<string, unknown> = { result: [], onsuccess: null, onerror: null };
              tx._track(() => {
                if (idxName === "by_uid_resume" && Array.isArray(query)) {
                  const [u, id] = query;
                  r.result = Array.from(map.values())
                    .filter((rec) => rec.uid === u && rec.resumeId === id)
                    .map((rec) => rec.key);
                } else if (idxName === "by_uid") {
                  r.result = Array.from(map.values())
                    .filter((rec) => rec.uid === query)
                    .map((rec) => rec.key);
                }
                (r.onsuccess as (() => void) | null)?.();
              });
              return r;
            },
          }),
        });

        const db = {
          objectStoreNames: { contains: (name: string) => name === "resume_drafts" },
          close: vi.fn(),
          onversionchange: null,
          transaction: (_store: string, mode = "readonly") => {
            let pending = 0;
            let done = false;
            const tx: Record<string, unknown> = {
              mode,
              oncomplete: null,
              onerror: null,
              onabort: null,
              error: null,
              abort: () => {
                done = true;
                (tx.onabort as (() => void) | null)?.();
              },
              _track: (fn: () => void) => {
                pending += 1;
                queueMicrotask(() => {
                  fn();
                  pending -= 1;
                  if (!done && pending === 0) {
                    done = true;
                    (tx.oncomplete as (() => void) | null)?.();
                  }
                });
              },
            };
            tx.objectStore = () =>
              makeStore(tx as { _track: (fn: () => void) => void; mode: string });
            return tx;
          },
        };
        req.result = db;
        (req.onsuccess as (() => void) | null)?.();
      });
      return req;
    }),
  };

  return { indexedDB, map };
}

type ExtendedDeleteOpts = Parameters<typeof deleteLocalResumeDraftBranch>[3] & {
  expectedWriterId?: string;
  expectedLocalRevision?: number;
  expectedBaseRevision?: number;
};

describe("Wave 4.2 — Behavioral Regression Suite (W42-01..W42-04)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  // ------------------------------------------------------------------
  // W42-01: Conditional conflict branch cleanup
  // ------------------------------------------------------------------

  it("W42-01-A: obsolete conflict cleanup cannot delete a branch overwritten by another writer identity", async () => {
    const key = `${UID}:${RESUME_ID}:shared-slot`;
    const fake = makeTransactionalFakeIdb([
      {
        key,
        uid: UID,
        resumeId: RESUME_ID,
        writerId: "writer-2-newer",
        baseRevision: 10,
        localRevision: 4,
        schemaVersion: 2,
        dirty: true,
        payloadHash: "hash-same",
        updatedAtMs: 2_000,
        draft: makeResume({ title: "Writer 2 Newer Edit", revision: 10 }),
      },
    ]);
    vi.stubGlobal("window", { indexedDB: fake.indexedDB });

    const deleted = await deleteLocalResumeDraftBranch(UID, RESUME_ID, key, {
      expectedWriterId: "writer-1-old",
      expectedBaseRevision: 10,
      expectedLocalRevision: 4,
      expectedHash: "hash-same",
      maxBaseRevision: 12,
    } as ExtendedDeleteOpts);

    expect(deleted).toBe(false);
    expect(fake.map.get(key)?.draft.title).toBe("Writer 2 Newer Edit");
  });

  it("W42-01-B: same writer and identical content hash with newer localRevision cannot be deleted by obsolete cleanup", async () => {
    const key = `${UID}:${RESUME_ID}:writer-a`;
    const fake = makeTransactionalFakeIdb([
      {
        key,
        uid: UID,
        resumeId: RESUME_ID,
        writerId: "writer-a",
        baseRevision: 10,
        localRevision: 5,
        schemaVersion: 2,
        dirty: true,
        payloadHash: "hash-identical",
        updatedAtMs: 3_000,
        draft: makeResume({ title: "Same Content Newer Seq", revision: 10 }),
      },
    ]);
    vi.stubGlobal("window", { indexedDB: fake.indexedDB });

    const deleted = await deleteLocalResumeDraftBranch(UID, RESUME_ID, key, {
      expectedWriterId: "writer-a",
      expectedBaseRevision: 10,
      expectedLocalRevision: 2,
      expectedHash: "hash-identical",
      maxBaseRevision: 12,
    } as ExtendedDeleteOpts);

    expect(deleted).toBe(false);
    expect(fake.map.get(key)?.localRevision).toBe(5);
  });

  it("W42-01-C: same writer with modified content hash at matching base revision cannot be deleted by original hash", async () => {
    const key = `${UID}:${RESUME_ID}:writer-a`;
    const fake = makeTransactionalFakeIdb([
      {
        key,
        uid: UID,
        resumeId: RESUME_ID,
        writerId: "writer-a",
        baseRevision: 10,
        localRevision: 3,
        schemaVersion: 2,
        dirty: true,
        payloadHash: "hash-modified-new",
        updatedAtMs: 3_000,
        draft: makeResume({ title: "Modified New Content", revision: 10 }),
      },
    ]);
    vi.stubGlobal("window", { indexedDB: fake.indexedDB });

    const deleted = await deleteLocalResumeDraftBranch(UID, RESUME_ID, key, {
      expectedWriterId: "writer-a",
      expectedBaseRevision: 10,
      expectedLocalRevision: 3,
      expectedHash: "hash-original-old",
      maxBaseRevision: 12,
    } as ExtendedDeleteOpts);

    expect(deleted).toBe(false);
    expect(fake.map.get(key)?.draft.title).toBe("Modified New Content");
  });

  it("W42-01-D & F: exact matching snapshot deletes only the selected branch and preserves unrelated writers at same baseRevision", async () => {
    const key1 = `${UID}:${RESUME_ID}:writer-1`;
    const key2 = `${UID}:${RESUME_ID}:writer-2`;
    const fake = makeTransactionalFakeIdb([
      {
        key: key1,
        uid: UID,
        resumeId: RESUME_ID,
        writerId: "writer-1",
        baseRevision: 10,
        localRevision: 2,
        schemaVersion: 2,
        dirty: true,
        payloadHash: "hash-w1",
        updatedAtMs: 1_000,
        draft: makeResume({ title: "Branch One", revision: 10 }),
      },
      {
        key: key2,
        uid: UID,
        resumeId: RESUME_ID,
        writerId: "writer-2",
        baseRevision: 10,
        localRevision: 2,
        schemaVersion: 2,
        dirty: true,
        payloadHash: "hash-w2",
        updatedAtMs: 2_000,
        draft: makeResume({ title: "Branch Two", revision: 10 }),
      },
    ]);
    vi.stubGlobal("window", { indexedDB: fake.indexedDB });

    const deleted = await deleteLocalResumeDraftBranch(UID, RESUME_ID, key1, {
      expectedWriterId: "writer-1",
      expectedBaseRevision: 10,
      expectedLocalRevision: 2,
      expectedHash: "hash-w1",
      maxBaseRevision: 11,
    } as ExtendedDeleteOpts);

    expect(deleted).toBe(true);
    expect(fake.map.has(key1)).toBe(false);
    const remaining = await readLocalResumeDraftBranches(UID, RESUME_ID);
    expect(remaining.map((r) => r.draft.title)).toEqual(["Branch Two"]);
  });

  it("W42-01-E: baseRevision mismatch prevents deleting a rebased branch even if maxBaseRevision is higher", async () => {
    const key = `${UID}:${RESUME_ID}:writer-rebased`;
    const fake = makeTransactionalFakeIdb([
      {
        key,
        uid: UID,
        resumeId: RESUME_ID,
        writerId: "writer-rebased",
        baseRevision: 11,
        localRevision: 2,
        schemaVersion: 2,
        dirty: true,
        payloadHash: "hash-w1",
        updatedAtMs: 2_000,
        draft: makeResume({ title: "Rebased Branch", revision: 11 }),
      },
    ]);
    vi.stubGlobal("window", { indexedDB: fake.indexedDB });

    const deleted = await deleteLocalResumeDraftBranch(UID, RESUME_ID, key, {
      expectedWriterId: "writer-rebased",
      expectedBaseRevision: 10,
      expectedLocalRevision: 2,
      expectedHash: "hash-w1",
      maxBaseRevision: 12,
    } as ExtendedDeleteOpts);

    expect(deleted).toBe(false);
    expect(fake.map.has(key)).toBe(true);
  });

  it("W42-01-G: unavailable local storage reports false instead of falsely confirming deletion", async () => {
    const fake = makeTransactionalFakeIdb([], { unavailable: true });
    vi.stubGlobal("window", { indexedDB: fake.indexedDB });

    const deleted = await deleteLocalResumeDraftBranch(
      UID,
      RESUME_ID,
      `${UID}:${RESUME_ID}:writer-1`,
      {
        expectedWriterId: "writer-1",
        expectedBaseRevision: 10,
        expectedLocalRevision: 1,
        expectedHash: "hash-w1",
      } as ExtendedDeleteOpts
    );
    expect(deleted).toBe(false);
  });

  it("W42-01-H: reopen discoverability keeps non-matching newer branch while removing stale clean save attempts", async () => {
    const key1 = `${UID}:${RESUME_ID}:w1`;
    const key2 = `${UID}:${RESUME_ID}:w2`;
    const fake = makeTransactionalFakeIdb();
    vi.stubGlobal("window", { indexedDB: fake.indexedDB });

    await saveLocalResumeDraft(UID, RESUME_ID, {
      writerId: "w1",
      baseRevision: 10,
      localRevision: 2,
      dirty: true,
      payloadHash: "h1",
      draft: makeResume({ title: "W1 Draft", revision: 10 }),
    });
    await saveLocalResumeDraft(UID, RESUME_ID, {
      writerId: "w2",
      baseRevision: 10,
      localRevision: 3,
      dirty: true,
      payloadHash: "h2",
      draft: makeResume({ title: "W2 Draft", revision: 10 }),
    });
    // W1 advances before obsolete cleanup runs
    await saveLocalResumeDraft(UID, RESUME_ID, {
      writerId: "w1",
      baseRevision: 10,
      localRevision: 4,
      dirty: true,
      payloadHash: "h1-new",
      draft: makeResume({ title: "W1 Newer Draft", revision: 10 }),
    });

    const del = await deleteLocalResumeDraftBranch(UID, RESUME_ID, key1, {
      expectedWriterId: "w1",
      expectedBaseRevision: 10,
      expectedLocalRevision: 2,
      expectedHash: "h1",
    } as ExtendedDeleteOpts);
    expect(del).toBe(false);

    const reopened = await readLocalResumeDraftBranches(UID, RESUME_ID);
    expect(reopened.map((r) => `${r.key}:${r.draft.title}`).sort()).toEqual([
      `${key1}:W1 Newer Draft`,
      `${key2}:W2 Draft`,
    ]);
  });

  // ------------------------------------------------------------------
  // W42-03: Broadcast revision validation (pure behavioral checks)
  // ------------------------------------------------------------------

  it("W42-03-A: rejects fetched revision 8 when broadcast announced revision 10 (clean tab)", () => {
    const local = makeResume({ revision: 7, title: "Clean Local 7" });
    const staleFetched = makeResume({ revision: 8, title: "Stale Server 8" });

    const outcome = resolveBroadcastFetchOutcome({
      fetchSeq: 1,
      latestFetchSeq: 1,
      generation: 1,
      currentGeneration: 1,
      isDirtyNow: false,
      fetched: staleFetched,
      fallbackRevision: 10,
      local,
      localRevisionBase: 7,
    });

    // Must NOT accept rev 8 as authoritative refresh when rev 10 was announced!
    expect(outcome.action).not.toBe("refresh");
    if (outcome.action === "conflict") {
      expect(outcome.serverResume).toBeNull();
    }
  });

  it("W42-03-A2: rejects fetched revision 8 when dirty tab expects announced revision 10", () => {
    const local = makeResume({ revision: 7, title: "Dirty Local 7" });
    const staleFetched = makeResume({ revision: 8, title: "Stale Server 8" });

    const outcome = resolveBroadcastFetchOutcome({
      fetchSeq: 1,
      latestFetchSeq: 1,
      generation: 1,
      currentGeneration: 1,
      isDirtyNow: true,
      fetched: staleFetched,
      fallbackRevision: 10,
      local,
      localRevisionBase: 7,
    });

    if (outcome.action === "conflict") {
      // Must NOT install rev 8 as authoritative conflict snapshot!
      expect(outcome.serverResume).toBeNull();
      expect(outcome.conflictInfo.serverRevision).toBe(10);
      expect(outcome.conflictInfo.serverSnapshotAvailable).toBe(false);
    }
  });

  it("W42-03-B & C: accepts fetched revision 10 and revision 12 when revision 10 was announced", () => {
    const local = makeResume({ revision: 7, title: "Clean Local 7" });
    for (const rev of [10, 12]) {
      const outcome = resolveBroadcastFetchOutcome({
        fetchSeq: 1,
        latestFetchSeq: 1,
        generation: 1,
        currentGeneration: 1,
        isDirtyNow: false,
        fetched: makeResume({ revision: rev, title: `Server ${rev}` }),
        fallbackRevision: 10,
        local,
        localRevisionBase: 7,
      });
      expect(outcome.action).toBe("refresh");
      if (outcome.action === "refresh") {
        expect(outcome.serverResume.revision).toBe(rev);
      }
    }
  });

  it("W42-03-D: rejects mismatched resume ID inside broadcast response", () => {
    const local = makeResume({ revision: 7, title: "Clean Local 7" });
    const foreign = makeResume({
      id: "99999999-9999-4999-8999-999999999999",
      revision: 12,
      title: "Wrong Resume",
    });

    const outcome = resolveBroadcastFetchOutcome({
      fetchSeq: 1,
      latestFetchSeq: 1,
      generation: 1,
      currentGeneration: 1,
      isDirtyNow: false,
      fetched: foreign,
      fallbackRevision: 10,
      local,
      localRevisionBase: 7,
    });

    expect(outcome.action).not.toBe("refresh");
  });

  // ------------------------------------------------------------------
  // W42-04: Dynamic minimum revision validation (sanity contract)
  // ------------------------------------------------------------------

  it("W42-04: canApplyFreshServerVersion rejects revision 10 once required minimum advances to 12", () => {
    expect(
      canApplyFreshServerVersion({
        expectedResumeId: RESUME_ID,
        currentMinRevision: 12,
        seqBeforeFetch: 3,
        currentSeq: 3,
        fetched: makeResume({ revision: 10, title: "Stale 10" }),
      })
    ).toEqual({ ok: false, reason: "stale_revision" });
  });

  // ------------------------------------------------------------------
  // W42-02: Local acknowledgement & historical recovery copy invariants
  // ------------------------------------------------------------------

  it("W42-02-D: older local write acknowledgement cannot satisfy a newer edit sequence or payload hash", () => {
    expect(
      shouldAcceptLocalAck({
        attemptId: 2,
        currentAttemptId: 3,
        seq: 2,
        currentSeq: 3,
        generation: 1,
        currentGeneration: 1,
        payloadHash: "hash-old",
        currentHash: "hash-new",
      })
    ).toBe(false);

    expect(
      shouldAcceptLocalAck({
        attemptId: 3,
        currentAttemptId: 3,
        seq: 3,
        currentSeq: 3,
        generation: 1,
        currentGeneration: 1,
        payloadHash: "hash-new",
        currentHash: "hash-new",
      })
    ).toBe(true);
  });

  it("W42-02-B/C/F/I: distinguishes historical recovery record from active pending/failed/unbacked edits", () => {
    const failedHist = deriveSavePresentation({
      auth: "AUTHENTICATED",
      cloud: "CONFLICT",
      local: "FAILED",
      hasHistoricalDraft: true,
    });
    expect(failedHist.text).toBe(
      "A previous draft is available. Your latest changes are not backed up. Keep this page open."
    );
    expect(failedHist.showConflictActions).toBe(true);

    const pendingHist = deriveSavePresentation({
      auth: "AUTHENTICATED",
      cloud: "CONFLICT",
      local: "PENDING",
      hasHistoricalDraft: true,
    });
    expect(pendingHist.text).toBe(
      "A previous draft is available. Backup of your latest changes is in progress."
    );

    const reauthFailedHist = deriveSavePresentation({
      auth: "REAUTH_REQUIRED",
      cloud: "CONFLICT",
      local: "FAILED",
      hasHistoricalDraft: true,
    });
    expect(reauthFailedHist.text).toContain("Sign in again to sync.");
    expect(reauthFailedHist.text).toContain("A previous draft is available.");
    expect(reauthFailedHist.text).toContain("Your latest changes are not backed up.");
    expect(reauthFailedHist.showReauthLink).toBe(true);
    expect(reauthFailedHist.showConflictActions).toBe(true);
  });

  it("DENSE-PAYLOAD-VAR: omits identical tailored_content/diff_items clones after overlapping PATCH while never dropping real edits", () => {
    const base = makeResume();
    // Same reference fast path
    expect(hasTailoredContentChanged(base.tailored_content, base.tailored_content)).toBe(false);
    expect(hasDiffItemsChanged(base.diff_items, base.diff_items)).toBe(false);

    // Fresh JSON.parse clone with identical content (overlapping PATCH response case)
    const cloned = JSON.parse(JSON.stringify(base.tailored_content)) as TailoredResume["tailored_content"];
    expect(cloned).not.toBe(base.tailored_content);
    expect(hasTailoredContentChanged(cloned, base.tailored_content)).toBe(false);

    // Server-hydrated analysis_snapshot ignored when candidate content is unchanged
    const withSnapshot = {
      ...cloned,
      analysis_snapshot: {
        schemaVersion: 1,
        resumeId: base.id,
        resumeVersion: "10",
      } as unknown as TailoredResume["tailored_content"]["analysis_snapshot"],
    };
    expect(hasTailoredContentChanged(base.tailored_content, withSnapshot)).toBe(false);

    // Real edit always detected
    const edited = { ...cloned, summary: "Updated summary wording." };
    expect(hasTailoredContentChanged(edited, base.tailored_content)).toBe(true);

    // diff_items clone vs edit
    const diffBase: TailoredResume["diff_items"] = [
      {
        id: "d1",
        section: "summary",
        source_item_id: null,
        bullet_index: null,
        original_text: "A",
        suggested_text: "B",
        matched_keywords: [],
        rationale: "R",
        status: "pending",
      },
    ];
    const diffClone = JSON.parse(JSON.stringify(diffBase)) as TailoredResume["diff_items"];
    const diffEdited = [{ ...diffClone[0], status: "accepted" as const }];
    expect(hasDiffItemsChanged(diffClone, diffBase)).toBe(false);
    expect(hasDiffItemsChanged(diffEdited, diffBase)).toBe(true);
  });
});
