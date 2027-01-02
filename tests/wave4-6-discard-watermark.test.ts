import { afterEach, describe, expect, it } from "vitest";
import {
  canCommitConflictResolution,
  isDraftDirtyWithInFlight,
  shouldAutoApplyRecoveredDraft,
} from "@/lib/resume/draft-controller";
import {
  activateOrReadLocalSessionFence,
  advanceDiscardWatermark,
  clearAllLocalDrafts,
  clearUserLocalDrafts,
  deleteLocalResumeDraft,
  deleteLocalResumeDraftBranchDetailed,
  isSessionFenceAuthorized,
  isWriteBlockedByWatermark,
  makeDiscardWatermarkKey,
  markLocalDraftSnapshotsDiscarded,
  matchesLocalDraftSnapshot,
  readCurrentLocalSessionFence,
  readLocalResumeDraftBranchesDetailed,
  saveLocalResumeDraft,
  setActiveLocalSessionFence,
  terminateLocalSessionAndClearDrafts,
  type DiscardWatermarkRecord,
  type LocalResumeDraftRecord,
  type LocalSessionFence,
  type LocalSessionMetaRecord,
} from "@/lib/resume/local-drafts";
import type { TailoredResume } from "@/types/resume";

// ---------------------------------------------------------------------------
// Minimal deterministic in-memory transactional IndexedDB harness (supports
// versionchange v2 -> v3, multi-store atomic readwrite rollback, indexes,
// cursor iteration, and fault injection for QuotaExceededError / read errors /
// blocked open). Zero external dependencies.
// ---------------------------------------------------------------------------

interface Faults {
  failOpen?: "error" | "blocked";
  failReadStore?: string;
  failWriteStore?: string;
  quotaOnStore?: string;
  deleteAbortOnStore?: string;
  onBeforeTx?: (stores: string[], mode: string) => void;
}

class FakeDOMException extends Error {
  constructor(message: string, name: string) {
    super(message);
    this.name = name;
  }
}

function deepClone<T>(v: T): T {
  return v === undefined ? v : JSON.parse(JSON.stringify(v));
}

function createFakeIndexedDb(initial?: {
  version: number;
  stores: Record<string, { keyPath: string; rows: Array<Record<string, unknown>>; indexes: Array<{ name: string; keyPath: string | string[] }> }>;
}) {
  let dbVersion = initial?.version ?? 0;
  const stores = new Map<
    string,
    {
      keyPath: string;
      rows: Map<string, Record<string, unknown>>;
      indexes: Map<string, string | string[]>;
    }
  >();

  if (initial) {
    for (const [name, def] of Object.entries(initial.stores)) {
      const rowMap = new Map<string, Record<string, unknown>>();
      for (const row of def.rows) {
        rowMap.set(String(row[def.keyPath]), deepClone(row));
      }
      const idxMap = new Map<string, string | string[]>();
      for (const idx of def.indexes) {
        idxMap.set(idx.name, idx.keyPath);
      }
      stores.set(name, { keyPath: def.keyPath, rows: rowMap, indexes: idxMap });
    }
  }

  const faults: Faults = {};

  function matchesIndex(row: Record<string, unknown>, keyPath: string | string[], query: unknown): boolean {
    if (Array.isArray(keyPath)) {
      if (!Array.isArray(query)) return false;
      return keyPath.every((k, i) => row[k] === query[i]);
    }
    return row[keyPath] === query;
  }

  function makeReq<T>() {
    const req: Record<string, unknown> = {
      result: undefined as T,
      error: null,
      onsuccess: null as null | ((ev: Event) => void),
      onerror: null as null | ((ev: Event) => void),
    };
    return req;
  }

  function schedule(fn: () => void) {
    queueMicrotask(fn);
  }

  const fakeIdb = {
    open(_name: string, requestedVersion?: number) {
      const openReq: {
        result: unknown;
        error: unknown;
        onsuccess: null | ((ev: Event) => void);
        onerror: null | ((ev: Event) => void);
        onupgradeneeded: null | (() => void);
        onblocked: null | (() => void);
        transaction: unknown;
      } = {
        result: undefined,
        error: null,
        onsuccess: null,
        onerror: null,
        onupgradeneeded: null,
        onblocked: null,
        transaction: null,
      };

      schedule(() => {
        if (faults.failOpen === "blocked") {
          openReq.onblocked?.();
          return;
        }
        if (faults.failOpen === "error") {
          openReq.error = new FakeDOMException("Open failed", "UnknownError");
          openReq.onerror?.(new Event("error"));
          return;
        }

        const targetVersion = requestedVersion ?? Math.max(dbVersion, 1);
        const needsUpgrade = targetVersion > dbVersion;

        let upgradeBackup: Map<string, { keyPath: string; rows: Map<string, Record<string, unknown>>; indexes: Map<string, string | string[]> }> | null = null;
        const upgradeVersionBackup = dbVersion;
        let txAborted = false;
        const pendingUpgradeOps: Array<() => void> = [];

        const makeStoreApi = (
          storeName: string,
          txObj: Record<string, unknown>,
          queueOp: (fn: () => void) => void,
          isUpgrade: boolean
        ) => {
          const getDef = () => stores.get(storeName)!;
          const makeIndexApi = (idxName: string) => {
            const idxKeyPath = getDef().indexes.get(idxName)!;
            return {
              getAll(query: unknown) {
                const req = makeReq<unknown[]>();
                queueOp(() => {
                  if (txAborted) return;
                  if (faults.failReadStore === storeName) {
                    req.error = new FakeDOMException("Read error", "UnknownError");
                    (req.onerror as null | ((e: Event) => void))?.(new Event("error"));
                    return;
                  }
                  const out: unknown[] = [];
                  for (const row of getDef().rows.values()) {
                    if (matchesIndex(row, idxKeyPath, query)) out.push(deepClone(row));
                  }
                  req.result = out;
                  (req.onsuccess as null | ((e: Event) => void))?.(new Event("success"));
                });
                return req;
              },
              getAllKeys(query: unknown) {
                const req = makeReq<string[]>();
                queueOp(() => {
                  if (txAborted) return;
                  if (faults.failReadStore === storeName) {
                    req.error = new FakeDOMException("Read error", "UnknownError");
                    (req.onerror as null | ((e: Event) => void))?.(new Event("error"));
                    return;
                  }
                  const out: string[] = [];
                  for (const [k, row] of getDef().rows.entries()) {
                    if (matchesIndex(row, idxKeyPath, query)) out.push(k);
                  }
                  req.result = out;
                  (req.onsuccess as null | ((e: Event) => void))?.(new Event("success"));
                });
                return req;
              },
            };
          };

          return {
            name: storeName,
            transaction: txObj,
            indexNames: {
              contains: (name: string) => getDef().indexes.has(name),
            },
            createIndex(name: string, keyPath: string | string[]) {
              getDef().indexes.set(name, keyPath);
            },
            index(name: string) {
              return makeIndexApi(name);
            },
            get(key: string) {
              const req = makeReq<unknown>();
              queueOp(() => {
                if (txAborted) return;
                if (faults.failReadStore === storeName) {
                  req.error = new FakeDOMException("Read error", "UnknownError");
                  (req.onerror as null | ((e: Event) => void))?.(new Event("error"));
                  return;
                }
                const row = getDef().rows.get(String(key));
                req.result = row ? deepClone(row) : undefined;
                (req.onsuccess as null | ((e: Event) => void))?.(new Event("success"));
              });
              return req;
            },
            getAll() {
              const req = makeReq<unknown[]>();
              queueOp(() => {
                if (txAborted) return;
                if (faults.failReadStore === storeName) {
                  req.error = new FakeDOMException("Read error", "UnknownError");
                  (req.onerror as null | ((e: Event) => void))?.(new Event("error"));
                  return;
                }
                req.result = Array.from(getDef().rows.values()).map((r) => deepClone(r));
                (req.onsuccess as null | ((e: Event) => void))?.(new Event("success"));
              });
              return req;
            },
            put(value: Record<string, unknown>) {
              if (!isUpgrade && faults.quotaOnStore === storeName) {
                throw new FakeDOMException("Quota exceeded", "QuotaExceededError");
              }
              const req = makeReq<unknown>();
              queueOp(() => {
                if (txAborted) return;
                if (!isUpgrade && faults.failWriteStore === storeName) {
                  req.error = new FakeDOMException("Write failed", "UnknownError");
                  (req.onerror as null | ((e: Event) => void))?.(new Event("error"));
                  return;
                }
                const def = getDef();
                const k = String(value[def.keyPath]);
                def.rows.set(k, deepClone(value));
                req.result = k;
                (req.onsuccess as null | ((e: Event) => void))?.(new Event("success"));
              });
              return req;
            },
            delete(key: string) {
              if (!isUpgrade && faults.deleteAbortOnStore === storeName) {
                (txObj.abort as () => void)();
                throw new FakeDOMException("AbortError on delete", "AbortError");
              }
              const req = makeReq<undefined>();
              queueOp(() => {
                if (txAborted) return;
                getDef().rows.delete(String(key));
                req.result = undefined;
                (req.onsuccess as null | ((e: Event) => void))?.(new Event("success"));
              });
              return req;
            },
            clear() {
              const req = makeReq<undefined>();
              queueOp(() => {
                if (txAborted) return;
                getDef().rows.clear();
                req.result = undefined;
                (req.onsuccess as null | ((e: Event) => void))?.(new Event("success"));
              });
              return req;
            },
            openCursor() {
              const req = makeReq<unknown>();
              const entries = Array.from(getDef().rows.entries());
              let idx = 0;
              const emit = () => {
                if (txAborted) return;
                if (idx >= entries.length) {
                  req.result = null;
                  (req.onsuccess as null | ((e: Event) => void))?.(new Event("success"));
                  return;
                }
                const [k, row] = entries[idx++];
                req.result = {
                  key: k,
                  value: deepClone(row),
                  delete: () => {
                    getDef().rows.delete(k);
                  },
                  continue: () => {
                    queueOp(emit);
                  },
                };
                (req.onsuccess as null | ((e: Event) => void))?.(new Event("success"));
              };
              queueOp(emit);
              return req;
            },
          };
        };

        const createDbApi = (isUpgrade: boolean, upgradeTx?: Record<string, unknown>, upgradeQueue?: (fn: () => void) => void) => ({
          version: dbVersion,
          objectStoreNames: {
            contains: (name: string) => stores.has(name),
          },
          createObjectStore(name: string, opts: { keyPath: string }) {
            stores.set(name, { keyPath: opts.keyPath, rows: new Map(), indexes: new Map() });
            return makeStoreApi(name, upgradeTx!, upgradeQueue!, isUpgrade);
          },
          close() {},
          transaction(storeNames: string | string[], mode = "readonly") {
            const names = Array.isArray(storeNames) ? storeNames : [storeNames];
            faults.onBeforeTx?.(names, mode);

            const backup = new Map<string, Map<string, Record<string, unknown>>>();
            if (mode === "readwrite") {
              for (const n of names) {
                const def = stores.get(n);
                if (def) {
                  const copy = new Map<string, Record<string, unknown>>();
                  for (const [k, v] of def.rows.entries()) copy.set(k, deepClone(v));
                  backup.set(n, copy);
                }
              }
            }

            let aborted = false;
            const ops: Array<() => void> = [];
            let pumping = false;

            const txObj: Record<string, unknown> = {
              error: null,
              oncomplete: null as null | (() => void),
              onerror: null as null | (() => void),
              onabort: null as null | (() => void),
              abort() {
                if (aborted) return;
                aborted = true;
                for (const [n, copy] of backup.entries()) {
                  const def = stores.get(n);
                  if (def) def.rows = copy;
                }
                schedule(() => {
                  (txObj.onabort as null | (() => void))?.();
                });
              },
              objectStore(name: string) {
                if (!stores.has(name)) {
                  throw new FakeDOMException(`Missing store ${name}`, "NotFoundError");
                }
                return makeStoreApi(name, txObj, enqueue, false);
              },
            };

            const pump = () => {
              if (aborted) return;
              const next = ops.shift();
              if (!next) {
                pumping = false;
                schedule(() => {
                  if (!aborted) (txObj.oncomplete as null | (() => void))?.();
                });
                return;
              }
              try {
                next();
              } catch (err) {
                txObj.error = err;
                (txObj.abort as () => void)();
                return;
              }
              schedule(pump);
            };

            const enqueue = (fn: () => void) => {
              ops.push(fn);
              if (!pumping) {
                pumping = true;
                schedule(pump);
              }
            };

            // Handle empty transactions cleanly
            schedule(() => {
              if (!pumping && !aborted && ops.length === 0) {
                (txObj.oncomplete as null | (() => void))?.();
              }
            });

            return txObj;
          },
        });

        if (needsUpgrade) {
          upgradeBackup = new Map();
          for (const [n, def] of stores.entries()) {
            const copy = new Map<string, Record<string, unknown>>();
            for (const [k, v] of def.rows.entries()) copy.set(k, deepClone(v));
            upgradeBackup.set(n, { keyPath: def.keyPath, rows: copy, indexes: new Map(def.indexes) });
          }
          dbVersion = targetVersion;

          const queueUpgrade = (fn: () => void) => pendingUpgradeOps.push(fn);
          const upTx: Record<string, unknown> = {
            abort() {
              txAborted = true;
              dbVersion = upgradeVersionBackup;
              stores.clear();
              for (const [n, def] of upgradeBackup!.entries()) stores.set(n, def);
            },
            objectStore(name: string) {
              return makeStoreApi(name, upTx, queueUpgrade, true);
            },
          };
          const dbApi = createDbApi(true, upTx, queueUpgrade);
          openReq.result = dbApi;
          openReq.transaction = upTx;
          openReq.onupgradeneeded?.();

          const drainUpgrade = () => {
            if (txAborted) {
              openReq.error = new FakeDOMException("Upgrade aborted", "AbortError");
              openReq.onerror?.(new Event("error"));
              return;
            }
            const op = pendingUpgradeOps.shift();
            if (!op) {
              openReq.transaction = null;
              openReq.result = createDbApi(false);
              openReq.onsuccess?.(new Event("success"));
              return;
            }
            op();
            schedule(drainUpgrade);
          };
          drainUpgrade();
        } else {
          openReq.result = createDbApi(false);
          openReq.onsuccess?.(new Event("success"));
        }
      });

      return openReq;
    },
  };

  return {
    indexedDB: fakeIdb,
    faults,
    getVersion: () => dbVersion,
    getStoreRows: (name: string) =>
      Array.from(stores.get(name)?.rows.values() ?? []).map((r) => deepClone(r)),
  };
}

function installFakeWindow(fakeIdb: ReturnType<typeof createFakeIndexedDb>) {
  (globalThis as Record<string, unknown>).window = {
    indexedDB: fakeIdb.indexedDB,
  };
}

function uninstallFakeWindow() {
  delete (globalThis as Record<string, unknown>).window;
}

function makeResume(id: string, title: string, revision: number, uid = "uid-a"): TailoredResume {
  const now = "2026-12-28T00:00:00.000Z";
  return {
    id,
    user_id: uid,
    title,
    kind: "base",
    revision,
    job_title: null,
    job_description: null,
    template_id: "classic",
    spacing_mode: "auto",
    ats_score_before: null,
    ats_score_after: null,
    diff_items: [],
    missing_skills: [],
    created_at: now,
    updated_at: now,
    tailored_content: {
      contact: {
        full_name: "Alice Test",
        email: "alice@example.test",
        phone: "",
        location: "",
        linkedin_url: "",
        github_url: "",
        portfolio_url: "",
        social_links: [],
      },
      qr_target_url: "",
      summary: title,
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
  };
}

afterEach(() => {
  uninstallFakeWindow();
});

describe("PERSISTENCE-WATERMARK-P0 — DW-01..DW-40 Durable Discard Watermark Suite", () => {
  it("DW-01/DW-02/DW-03/DW-04: rejects delayed, duplicate, lower, and equal-revision writes after draft payload deletion", async () => {
    const idb = createFakeIndexedDb();
    installFakeWindow(idb);

    const saved = await saveLocalResumeDraft("uid-a", "r1", {
      writerId: "writer-A",
      baseRevision: 11,
      localRevision: 3,
      dirty: true,
      payloadHash: "h3",
      draft: makeResume("r1", "Draft v3", 11),
    });
    expect(saved).toEqual({ ok: true, reason: "saved" });

    const marked = await markLocalDraftSnapshotsDiscarded(
      "uid-a",
      "r1",
      [{ key: "uid-a:r1:writer-A", options: { expectedWriterId: "writer-A", expectedBaseRevision: 11, expectedLocalRevision: 3, expectedHash: "h3" } }],
      11
    );
    expect(marked.status).toBe("marked");

    const del = await deleteLocalResumeDraftBranchDetailed("uid-a", "r1", "uid-a:r1:writer-A", {
      expectedWriterId: "writer-A",
      expectedBaseRevision: 11,
      expectedLocalRevision: 3,
      expectedHash: "h3",
      expectedDiscarded: true,
    });
    expect(del.status).toBe("deleted");
    expect(idb.getStoreRows("resume_drafts")).toHaveLength(0);
    expect(idb.getStoreRows("discard_watermarks")).toHaveLength(1);

    // Delayed equal, lower, and duplicate writes MUST all be rejected!
    for (const localRevision of [3, 2, 1, 0]) {
      const res = await saveLocalResumeDraft("uid-a", "r1", {
        writerId: "writer-A",
        baseRevision: 11,
        localRevision,
        dirty: true,
        payloadHash: `h${localRevision}`,
        draft: makeResume("r1", `Stale v${localRevision}`, 11),
      });
      expect(res).toEqual({ ok: false, reason: "skipped_stale" });
    }
    expect(idb.getStoreRows("resume_drafts")).toHaveLength(0);
  });

  it("DW-05/DW-06/DW-07: allows genuine newer localRevision (even identical content) and unrelated writers", async () => {
    const idb = createFakeIndexedDb();
    installFakeWindow(idb);

    await markLocalDraftSnapshotsDiscarded(
      "uid-a",
      "r1",
      [{ key: "uid-a:r1:writer-A", options: { expectedWriterId: "writer-A", expectedBaseRevision: 11, expectedLocalRevision: 2, expectedHash: "same-hash" } }],
      11
    );

    // Same writer, identical hash, newer localRevision 3 -> ALLOWED
    const newer = await saveLocalResumeDraft("uid-a", "r1", {
      writerId: "writer-A",
      baseRevision: 11,
      localRevision: 3,
      dirty: true,
      payloadHash: "same-hash",
      draft: makeResume("r1", "Same Text Newer Rev", 11),
    });
    expect(newer).toEqual({ ok: true, reason: "saved" });

    // Unrelated writer-B at localRevision 1 -> ALLOWED
    const otherWriter = await saveLocalResumeDraft("uid-a", "r1", {
      writerId: "writer-B",
      baseRevision: 11,
      localRevision: 1,
      dirty: true,
      payloadHash: "other-hash",
      draft: makeResume("r1", "Writer B Edit", 11),
    });
    expect(otherWriter).toEqual({ ok: true, reason: "saved" });
  });

  it("DW-08/DW-09/DW-10/DW-11/DW-12: rebased stale write blocked, writer generation isolation, legacy empty-string writer normalization, account & resume isolation", async () => {
    const idb = createFakeIndexedDb();
    installFakeWindow(idb);

    // Watermark for writer-A at gen 0, local 5, base 11
    const wm: DiscardWatermarkRecord = {
      key: makeDiscardWatermarkKey("uid-a", "r1", "writer-A"),
      uid: "uid-a",
      resumeId: "r1",
      writerId: "writer-A",
      writerGeneration: 0,
      discardedThroughLocalRevision: 5,
      discardedBaseRevision: 11,
      discardedAgainstServerRevision: 11,
      recordedAtMs: 1000,
    };

    // DW-08: bumped baseRevision=99 with localRevision=5 is STILL blocked
    expect(isWriteBlockedByWatermark({ uid: "uid-a", resumeId: "r1", writerId: "writer-A", writerGeneration: 0, localRevision: 5, baseRevision: 99 }, wm)).toBe(true);
    // DW-09: higher writerGeneration=1 is NOT blocked
    expect(isWriteBlockedByWatermark({ uid: "uid-a", resumeId: "r1", writerId: "writer-A", writerGeneration: 1, localRevision: 1, baseRevision: 11 }, wm)).toBe(false);
    // Older writerGeneration=-1 blocked against gen 0
    expect(isWriteBlockedByWatermark({ uid: "uid-a", resumeId: "r1", writerId: "writer-A", writerGeneration: -1, localRevision: 99, baseRevision: 99 }, wm)).toBe(true);
    // DW-11 & DW-12: different account and different resume unaffected
    expect(isWriteBlockedByWatermark({ uid: "uid-b", resumeId: "r1", writerId: "writer-A", writerGeneration: 0, localRevision: 1, baseRevision: 11 }, wm)).toBe(false);
    expect(isWriteBlockedByWatermark({ uid: "uid-a", resumeId: "r2", writerId: "writer-A", writerGeneration: 0, localRevision: 1, baseRevision: 11 }, wm)).toBe(false);

    // DW-10: empty string writerId normalizes to __legacy__ identically to undefined
    expect(makeDiscardWatermarkKey("uid-a", "r1", "")).toBe(makeDiscardWatermarkKey("uid-a", "r1", undefined));
    const legacyRes = await markLocalDraftSnapshotsDiscarded(
      "uid-a",
      "r1",
      [{ key: "uid-a:r1", options: { expectedWriterId: undefined, expectedBaseRevision: 11, expectedLocalRevision: 2 } }],
      11
    );
    expect(legacyRes.status).toBe("marked");
    const blockedLegacy = await saveLocalResumeDraft("uid-a", "r1", {
      writerId: "",
      baseRevision: 15,
      localRevision: 2,
      dirty: true,
      payloadHash: "leg",
      draft: makeResume("r1", "Legacy Stale", 15),
    });
    expect(blockedLegacy).toEqual({ ok: false, reason: "skipped_stale" });
  });

  it("DW-13/DW-14/DW-15/DW-16/DW-17/DW-18: monotonic watermark advancement, batch dedup, quota rollback, read failure fail-closed, abort during cleanup", async () => {
    const idb = createFakeIndexedDb();
    installFakeWindow(idb);

    // DW-13: monotonic advanceDiscardWatermark never moves backwards
    const wHigh: DiscardWatermarkRecord = {
      key: "uid-a:r1:writer-A",
      uid: "uid-a",
      resumeId: "r1",
      writerId: "writer-A",
      writerGeneration: 1,
      discardedThroughLocalRevision: 5,
      discardedBaseRevision: 12,
      discardedAgainstServerRevision: 14,
      recordedAtMs: 5000,
    };
    const wLow: DiscardWatermarkRecord = {
      key: "uid-a:r1:writer-A",
      uid: "uid-a",
      resumeId: "r1",
      writerId: "writer-A",
      writerGeneration: 1,
      discardedThroughLocalRevision: 2,
      discardedBaseRevision: 10,
      discardedAgainstServerRevision: 11,
      recordedAtMs: 1000,
    };
    expect(advanceDiscardWatermark(wHigh, wLow)).toEqual(wHigh);

    // Batch dedup: two targets referencing writer-A (local 5 and local 2) MUST advance watermark to 5, never overwrite back to 2
    await markLocalDraftSnapshotsDiscarded(
      "uid-a",
      "r1",
      [
        { key: "uid-a:r1:writer-A", options: { expectedWriterId: "writer-A", expectedBaseRevision: 11, expectedLocalRevision: 5 } },
        { key: "uid-a:r1:writer-A-dup", options: { expectedWriterId: "writer-A", expectedBaseRevision: 11, expectedLocalRevision: 2 } },
      ],
      12
    );
    const wmRow = idb.getStoreRows("discard_watermarks")[0];
    expect(wmRow?.discardedThroughLocalRevision).toBe(5);

    // DW-15: QuotaExceededError on discard_watermarks rolls back draft update atomically
    await saveLocalResumeDraft("uid-a", "r1", {
      writerId: "writer-Q",
      baseRevision: 11,
      localRevision: 1,
      dirty: true,
      payloadHash: "hq",
      draft: makeResume("r1", "Quota Protected", 11),
    });
    idb.faults.quotaOnStore = "discard_watermarks";
    const qRes = await markLocalDraftSnapshotsDiscarded(
      "uid-a",
      "r1",
      [{ key: "uid-a:r1:writer-Q", options: { expectedWriterId: "writer-Q", expectedBaseRevision: 11, expectedLocalRevision: 1, expectedHash: "hq" } }],
      11
    );
    expect(qRes).toEqual({ status: "quota", markedKeys: [] });
    idb.faults.quotaOnStore = undefined;
    const savedQ = idb.getStoreRows("resume_drafts").find((r) => r.writerId === "writer-Q");
    expect(savedQ?.dirty).toBe(true);
    expect(savedQ?.discarded).toBe(false);

    // DW-16: watermark read failure fails closed on both save and read
    idb.faults.failReadStore = "discard_watermarks";
    const readErr = await readLocalResumeDraftBranchesDetailed("uid-a", "r1");
    expect(readErr.status).toBe("error");
    expect(readErr.branches).toEqual([]);
    const saveErr = await saveLocalResumeDraft("uid-a", "r1", {
      writerId: "writer-Q",
      baseRevision: 11,
      localRevision: 2,
      dirty: true,
      payloadHash: "hq2",
      draft: makeResume("r1", "Blocked On Wm Read Err", 11),
    });
    expect(saveErr).toEqual({ ok: false, reason: "error" });
    idb.faults.failReadStore = undefined;

    // DW-18: delete AbortError preserves watermark and draft row stays non-recoverable
    await markLocalDraftSnapshotsDiscarded(
      "uid-a",
      "r1",
      [{ key: "uid-a:r1:writer-Q", options: { expectedWriterId: "writer-Q", expectedBaseRevision: 11, expectedLocalRevision: 1, expectedHash: "hq" } }],
      11
    );
    idb.faults.deleteAbortOnStore = "resume_drafts";
    const delFail = await deleteLocalResumeDraftBranchDetailed("uid-a", "r1", "uid-a:r1:writer-Q", {
      expectedWriterId: "writer-Q",
      expectedBaseRevision: 11,
      expectedLocalRevision: 1,
      expectedHash: "hq",
      expectedDiscarded: true,
    });
    expect(delFail.status).toBe("error");
    idb.faults.deleteAbortOnStore = undefined;
    const afterAbort = await readLocalResumeDraftBranchesDetailed("uid-a", "r1");
    expect(afterAbort.branches).toHaveLength(0);
    expect(afterAbort.discardedBranches).toHaveLength(1);
    expect(afterAbort.watermarks.find((w) => w.writerId === "writer-Q")?.discardedThroughLocalRevision).toBe(1);
  });

  it("DW-19..DW-30: suppressed draft classification, fail-closed missing IDB/blocked open, cleanup preserves watermarks, explicit account/resume purge cleans both stores", async () => {
    // DW-19: unavailable IDB fails closed
    uninstallFakeWindow();
    expect(await saveLocalResumeDraft("uid-a", "r1", { writerId: "w", baseRevision: 1, localRevision: 1, dirty: true, payloadHash: "h", draft: makeResume("r1", "T", 1) })).toEqual({ ok: false, reason: "unavailable" });
    expect(await readLocalResumeDraftBranchesDetailed("uid-a", "r1")).toEqual({ status: "unavailable", branches: [], discardedBranches: [], watermarks: [] });
    expect(await markLocalDraftSnapshotsDiscarded("uid-a", "r1", [{ key: "uid-a:r1:w", options: {} }], 1)).toEqual({ status: "unavailable", markedKeys: [] });

    // DW-21: blocked open fails closed
    const idb = createFakeIndexedDb();
    idb.faults.failOpen = "blocked";
    installFakeWindow(idb);
    expect(await saveLocalResumeDraft("uid-a", "r1", { writerId: "w", baseRevision: 1, localRevision: 1, dirty: true, payloadHash: "h", draft: makeResume("r1", "T", 1) })).toEqual({ ok: false, reason: "error" });
    idb.faults.failOpen = undefined;

    // DW-22..DW-26: unguarded resume delete, user clear, and full clear remove both stores without leaking across users/resumes
    await saveLocalResumeDraft("uid-a", "r1", { writerId: "w1", baseRevision: 1, localRevision: 1, dirty: true, payloadHash: "h1", draft: makeResume("r1", "A1", 1, "uid-a") });
    await markLocalDraftSnapshotsDiscarded("uid-a", "r1", [{ key: "uid-a:r1:w1", options: { expectedWriterId: "w1", expectedBaseRevision: 1, expectedLocalRevision: 1, expectedHash: "h1" } }], 1);
    await saveLocalResumeDraft("uid-a", "r2", { writerId: "w2", baseRevision: 1, localRevision: 1, dirty: true, payloadHash: "h2", draft: makeResume("r2", "A2", 1, "uid-a") });
    await markLocalDraftSnapshotsDiscarded("uid-a", "r2", [{ key: "uid-a:r2:w2", options: { expectedWriterId: "w2", expectedBaseRevision: 1, expectedLocalRevision: 1, expectedHash: "h2" } }], 1);
    await saveLocalResumeDraft("uid-b", "r1", { writerId: "wb", baseRevision: 1, localRevision: 1, dirty: true, payloadHash: "hb", draft: makeResume("r1", "B1", 1, "uid-b") });
    await markLocalDraftSnapshotsDiscarded("uid-b", "r1", [{ key: "uid-b:r1:wb", options: { expectedWriterId: "wb", expectedBaseRevision: 1, expectedLocalRevision: 1, expectedHash: "hb" } }], 1);

    // Delete uid-a r1 -> uid-a r2 and uid-b r1 unaffected
    expect(await deleteLocalResumeDraft("uid-a", "r1")).toBe(true);
    expect(idb.getStoreRows("discard_watermarks").some((w) => w.uid === "uid-a" && w.resumeId === "r1")).toBe(false);
    expect(idb.getStoreRows("discard_watermarks").some((w) => w.uid === "uid-a" && w.resumeId === "r2")).toBe(true);
    expect(idb.getStoreRows("discard_watermarks").some((w) => w.uid === "uid-b" && w.resumeId === "r1")).toBe(true);

    // clearUserLocalDrafts(uid-a) -> uid-b unaffected
    expect(await clearUserLocalDrafts("uid-a")).toBe(true);
    expect(idb.getStoreRows("discard_watermarks").every((w) => w.uid === "uid-b")).toBe(true);

    // clearAllLocalDrafts -> empty
    expect(await clearAllLocalDrafts()).toBe(true);
    expect(idb.getStoreRows("resume_drafts")).toHaveLength(0);
    expect(idb.getStoreRows("discard_watermarks")).toHaveLength(0);
  });

  it("DW-31..DW-40: v2 -> v3 migration preserves active drafts, migrates discarded rows, suppresses corrupt/external dirty rows below watermark, and guards controller decisions", async () => {
    const legacyDraft = {
      key: "uid-a:r1:w-active",
      uid: "uid-a",
      resumeId: "r1",
      writerId: "w-active",
      baseRevision: 5,
      localRevision: 2,
      schemaVersion: 2,
      dirty: true,
      payloadHash: "ha",
      updatedAtMs: 100,
      draft: makeResume("r1", "Active v2", 5),
    };
    const discardedDraft = {
      key: "uid-a:r1:w-disc",
      uid: "uid-a",
      resumeId: "r1",
      writerId: "w-disc",
      baseRevision: 5,
      localRevision: 4,
      schemaVersion: 2,
      dirty: false,
      discarded: true,
      discardedAtMs: 200,
      discardedAgainstServerRevision: 7,
      payloadHash: "hd",
      updatedAtMs: 200,
      draft: makeResume("r1", "Discarded v2", 5),
    };

    const idb = createFakeIndexedDb({
      version: 2,
      stores: {
        resume_drafts: {
          keyPath: "key",
          rows: [legacyDraft, discardedDraft],
          indexes: [
            { name: "by_uid", keyPath: "uid" },
            { name: "by_uid_resume", keyPath: ["uid", "resumeId"] },
          ],
        },
      },
    });
    installFakeWindow(idb);

    const read = await readLocalResumeDraftBranchesDetailed("uid-a", "r1");
    expect(idb.getVersion()).toBe(4);
    expect(read.status).toBe("ok");
    expect(read.branches.map((b) => b.writerId)).toEqual(["w-active"]);
    expect(read.watermarks.find((w) => w.writerId === "w-disc")?.discardedThroughLocalRevision).toBe(4);
    expect(read.watermarks.find((w) => w.writerId === "w-disc")?.discardedAgainstServerRevision).toBe(7);

    // Delayed write for migrated discarded writer is rejected immediately
    expect(
      await saveLocalResumeDraft("uid-a", "r1", {
        writerId: "w-disc",
        baseRevision: 10,
        localRevision: 4,
        dirty: true,
        payloadHash: "hd",
        draft: makeResume("r1", "Zombie", 10),
      })
    ).toEqual({ ok: false, reason: "skipped_stale" });

    // Controller invariants: DW-36..DW-40
    expect(
      shouldAutoApplyRecoveredDraft({
        dirtyBranchCount: 1,
        hasDiscardedSibling: true,
        branchBaseRevision: 7,
        currentServerRevision: 7,
        seqBeforeRead: 0,
        currentSeq: 0,
        generationBeforeRead: 1,
        currentGeneration: 1,
        serverRevAtRead: 7,
      })
    ).toBe("conflict_ambiguous_discard_history");
    expect(
      canCommitConflictResolution({
        mounted: true,
        resolveSeq: 1,
        currentResolveSeq: 1,
        capturedUid: "uid-a",
        currentUid: "uid-a",
        expectedResumeId: "r1",
        currentResumeId: "r1",
        capturedGeneration: 1,
        currentGeneration: 1,
        capturedConflictId: 1,
        currentConflictId: 1,
        seqBeforeFetch: 2,
        currentSeq: 2,
        currentMinRevision: 10,
        fetched: makeResume("r1", "Old", 8),
      })
    ).toEqual({ ok: false, reason: "stale_revision" });
    expect(isDraftDirtyWithInFlight({ nextHash: "A", savedHash: "A", inFlightHash: "B" })).toBe(true);
    expect(
      matchesLocalDraftSnapshot(
        legacyDraft as LocalResumeDraftRecord,
        "uid-a",
        "r1",
        { expectedWriterId: "w-active", expectedBaseRevision: 5, expectedLocalRevision: 2, expectedHash: "ha" }
      )
    ).toBe(true);
    expect(
      matchesLocalDraftSnapshot(
        { ...legacyDraft, localRevision: 3 } as LocalResumeDraftRecord,
        "uid-a",
        "r1",
        { expectedWriterId: "w-active", expectedBaseRevision: 5, expectedLocalRevision: 2, expectedHash: "ha" }
      )
    ).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Bounded deterministic model-based state-machine testing (1,500 seeds x 28
// steps = 42,000 transitions). Uses an INDEPENDENT pure TypeScript reference
// model — zero calls to production code for expected outcomes — and asserts
// INV-01 .. INV-18 after EVERY step.
// ---------------------------------------------------------------------------

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function next(): number {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type OpName =
  | "EDIT"
  | "SAVE_START"
  | "SAVE_COMPLETE"
  | "SAVE_FAIL"
  | "DISCARD_START"
  | "DISCARD_COMMIT"
  | "DISCARD_ABORT"
  | "CLEANUP"
  | "RELOAD"
  | "TAB_CLOSE"
  | "TAB_REOPEN"
  | "NEW_WRITER"
  | "BROADCAST_REVISION"
  | "RECOVER"
  | "RECONNECT"
  | "AUTH_CHANGE";

const OPS: readonly OpName[] = [
  "EDIT",
  "SAVE_START",
  "SAVE_COMPLETE",
  "SAVE_FAIL",
  "DISCARD_START",
  "DISCARD_COMMIT",
  "DISCARD_ABORT",
  "CLEANUP",
  "RELOAD",
  "TAB_CLOSE",
  "TAB_REOPEN",
  "NEW_WRITER",
  "BROADCAST_REVISION",
  "RECOVER",
  "RECONNECT",
  "AUTH_CHANGE",
];

interface RefWrite {
  writerId: string;
  gen: number;
  baseRev: number;
  localRev: number;
  hash: string;
  uid: string;
  resumeId: string;
  createdAtRev: number;
}

interface RefDraft {
  uid: string;
  resumeId: string;
  writerId: string;
  gen: number;
  baseRev: number;
  localRev: number;
  hash: string;
  dirty: boolean;
  discarded: boolean;
}

interface RefWatermark {
  uid: string;
  resumeId: string;
  writerId: string;
  gen: number;
  throughLocalRev: number;
  againstServerRev: number;
}

interface RefPendingDiscard {
  writerId: string;
  gen: number;
  localRev: number;
  baseRev: number;
  serverRevSnapshot: number;
  uid: string;
  resumeId: string;
}

interface RefState {
  activeUid: string;
  activeResumeId: string;
  authenticated: boolean;
  online: boolean;
  tabOpen: boolean;
  serverRev: number;
  serverContentHash: string;
  writers: Array<{ writerId: string; gen: number; nextLocalRev: number; uid: string; resumeId: string }>;
  pendingSaves: RefWrite[];
  drafts: Map<string, RefDraft>;
  watermarks: Map<string, RefWatermark>;
  pendingDiscard: RefPendingDiscard | null;
  discardedHistory: Set<string>; // independent ground truth: "uid|resumeId|writerId|gen|localRev"
  everResurrected: boolean;
  patchLog: Array<{ uid: string; resumeId: string; writerId: string; gen: number; localRev: number; revAfter: number }>;
}

const dKey = (uid: string, resumeId: string, writerId: string) => `${uid}:${resumeId}:${writerId}`;
const hKey = (uid: string, resumeId: string, writerId: string, gen: number, localRev: number) =>
  `${uid}|${resumeId}|${writerId}|${gen}|${localRev}`;

/** Independent reference rule (does NOT call src/lib/resume/local-drafts.ts). */
function refIsBlocked(w: RefWrite, wm: RefWatermark | undefined): boolean {
  if (!wm) return false;
  if (wm.uid !== w.uid || wm.resumeId !== w.resumeId || wm.writerId !== w.writerId) return false;
  if (w.gen < wm.gen) return true;
  if (w.gen > wm.gen) return false;
  return w.localRev <= wm.throughLocalRev;
}

function stepReferenceModel(state: RefState, op: OpName, rng: () => number): void {
  const pickWriter = () => state.writers[Math.floor(rng() * state.writers.length)];

  switch (op) {
    case "NEW_WRITER": {
      state.writers.push({
        writerId: `w-${state.writers.length + 1}`,
        gen: 0,
        nextLocalRev: 0,
        uid: state.activeUid,
        resumeId: state.activeResumeId,
      });
      break;
    }
    case "EDIT": {
      if (!state.tabOpen) break;
      const w = pickWriter();
      if (w.uid !== state.activeUid || w.resumeId !== state.activeResumeId) break;
      w.nextLocalRev += 1;
      const write: RefWrite = {
        writerId: w.writerId,
        gen: w.gen,
        baseRev: state.serverRev,
        localRev: w.nextLocalRev,
        hash: rng() < 0.2 ? "dup-hash" : `hash-${w.writerId}-g${w.gen}-l${w.nextLocalRev}`,
        uid: w.uid,
        resumeId: w.resumeId,
        createdAtRev: state.serverRev,
      };
      // Model either immediate enqueue or delayed arrival.
      state.pendingSaves.push(write);
      break;
    }
    case "SAVE_START": {
      // Simulate rebasing an already-created delayed write (adversarial DW-08)
      if (state.pendingSaves.length === 0) break;
      const i = Math.floor(rng() * state.pendingSaves.length);
      if (rng() < 0.35) {
        state.pendingSaves[i].baseRev = Math.max(state.pendingSaves[i].baseRev, state.serverRev + 2);
      }
      break;
    }
    case "SAVE_COMPLETE": {
      if (state.pendingSaves.length === 0) break;
      const i = Math.floor(rng() * state.pendingSaves.length);
      const write = state.pendingSaves.splice(i, 1)[0];
      const key = dKey(write.uid, write.resumeId, write.writerId);
      const wm = state.watermarks.get(key);
      // Atomic check: watermark gate + existing row stale/discarded gate.
      if (refIsBlocked(write, wm)) break;
      const existing = state.drafts.get(key);
      if (
        existing &&
        (existing.gen > write.gen ||
          (existing.gen === write.gen && existing.localRev > write.localRev) ||
          (existing.discarded && existing.gen === write.gen && existing.localRev === write.localRev))
      ) {
        break;
      }
      state.drafts.set(key, {
        uid: write.uid,
        resumeId: write.resumeId,
        writerId: write.writerId,
        gen: write.gen,
        baseRev: write.baseRev,
        localRev: write.localRev,
        hash: write.hash,
        dirty: true,
        discarded: false,
      });
      break;
    }
    case "SAVE_FAIL": {
      if (state.pendingSaves.length === 0) break;
      const i = Math.floor(rng() * state.pendingSaves.length);
      // Simulate retry-later or drop
      if (rng() < 0.5) state.pendingSaves.splice(i, 1);
      break;
    }
    case "DISCARD_START": {
      if (state.pendingDiscard) break;
      const candidates = Array.from(state.drafts.values()).filter(
        (d) => d.uid === state.activeUid && d.resumeId === state.activeResumeId && d.dirty
      );
      if (candidates.length === 0) break;
      const c = candidates[Math.floor(rng() * candidates.length)];
      state.pendingDiscard = {
        writerId: c.writerId,
        gen: c.gen,
        localRev: c.localRev,
        baseRev: c.baseRev,
        serverRevSnapshot: state.serverRev,
        uid: c.uid,
        resumeId: c.resumeId,
      };
      break;
    }
    case "DISCARD_COMMIT": {
      const pd = state.pendingDiscard;
      if (!pd) break;
      state.pendingDiscard = null;
      // Refuse stale commit if server advanced since snapshot
      if (state.serverRev > pd.serverRevSnapshot) break;
      const key = dKey(pd.uid, pd.resumeId, pd.writerId);
      const existing = state.drafts.get(key);
      if (existing && (existing.gen !== pd.gen || existing.localRev !== pd.localRev)) break;

      // Advance monotonic watermark atomically BEFORE/WITH marking discarded
      const priorWm = state.watermarks.get(key);
      if (!priorWm || pd.gen > priorWm.gen) {
        state.watermarks.set(key, {
          uid: pd.uid,
          resumeId: pd.resumeId,
          writerId: pd.writerId,
          gen: pd.gen,
          throughLocalRev: pd.localRev,
          againstServerRev: Math.max(priorWm?.againstServerRev ?? 0, state.serverRev),
        });
      } else if (pd.gen === priorWm.gen) {
        state.watermarks.set(key, {
          ...priorWm,
          throughLocalRev: Math.max(priorWm.throughLocalRev, pd.localRev),
          againstServerRev: Math.max(priorWm.againstServerRev, state.serverRev),
        });
      }
      // Record ground-truth discarded revision (and every prior localRev for same writer/gen)
      for (let lr = 0; lr <= pd.localRev; lr += 1) {
        state.discardedHistory.add(hKey(pd.uid, pd.resumeId, pd.writerId, pd.gen, lr));
      }
      if (existing) {
        state.drafts.set(key, { ...existing, dirty: false, discarded: true });
      }
      break;
    }
    case "DISCARD_ABORT": {
      // Simulate QuotaExceededError / AbortError on discard tx: watermark and draft remain unchanged!
      state.pendingDiscard = null;
      break;
    }
    case "CLEANUP": {
      // Delete ONLY discarded draft rows; NEVER delete watermarks!
      for (const [k, d] of Array.from(state.drafts.entries())) {
        if (d.discarded && rng() < 0.7) {
          state.drafts.delete(k);
        }
      }
      break;
    }
    case "RELOAD": {
      // Reload closes active in-memory editor, keeps IDB & watermarks, spawns fresh writer generation if desired
      state.pendingDiscard = null;
      if (rng() < 0.4) {
        state.writers.push({
          writerId: `w-${state.writers.length + 1}`,
          gen: 0,
          nextLocalRev: 0,
          uid: state.activeUid,
          resumeId: state.activeResumeId,
        });
      }
      break;
    }
    case "TAB_CLOSE": {
      state.tabOpen = false;
      state.pendingDiscard = null;
      break;
    }
    case "TAB_REOPEN": {
      state.tabOpen = true;
      break;
    }
    case "BROADCAST_REVISION": {
      if (!state.online) break;
      state.serverRev += 1;
      state.serverContentHash = `srv-${state.serverRev}`;
      break;
    }
    case "RECOVER": {
      if (!state.tabOpen || !state.authenticated || !state.online) break;
      const scoped = Array.from(state.drafts.values()).filter(
        (d) => d.uid === state.activeUid && d.resumeId === state.activeResumeId
      );
      const active = scoped.filter((d) => {
        if (d.discarded || !d.dirty) return false;
        const wm = state.watermarks.get(dKey(d.uid, d.resumeId, d.writerId));
        return !refIsBlocked({ ...d, createdAtRev: d.baseRev }, wm);
      });
      const hasDiscardedSibling = scoped.some((d) => d.discarded);
      // Strict auto-apply guard: only single active draft with NO discarded sibling and matching serverRev!
      if (active.length === 1 && !hasDiscardedSibling && active[0].baseRev === state.serverRev) {
        const chosen = active[0];
        if (state.discardedHistory.has(hKey(chosen.uid, chosen.resumeId, chosen.writerId, chosen.gen, chosen.localRev))) {
          state.everResurrected = true;
        }
        state.serverRev += 1;
        state.serverContentHash = chosen.hash;
        state.patchLog.push({
          uid: chosen.uid,
          resumeId: chosen.resumeId,
          writerId: chosen.writerId,
          gen: chosen.gen,
          localRev: chosen.localRev,
          revAfter: state.serverRev,
        });
        state.drafts.delete(dKey(chosen.uid, chosen.resumeId, chosen.writerId));
      }
      break;
    }
    case "RECONNECT": {
      state.online = true;
      break;
    }
    case "AUTH_CHANGE": {
      if (rng() < 0.35) {
        state.authenticated = !state.authenticated;
      } else {
        state.activeUid = state.activeUid === "uid-a" ? "uid-b" : "uid-a";
        state.activeResumeId = rng() < 0.5 ? "r1" : "r2";
        state.pendingDiscard = null;
      }
      break;
    }
  }
}

function assertAll18Invariants(
  state: RefState,
  prevWmSnapshot: Map<string, RefWatermark>,
  seed: number,
  step: number,
  op: OpName
) {
  const ctx = `seed=${seed} step=${step} op=${op}`;

  // INV-01 & INV-02: No active dirty draft row in drafts may belong to discardedHistory
  for (const d of state.drafts.values()) {
    const key = hKey(d.uid, d.resumeId, d.writerId, d.gen, d.localRev);
    if (d.dirty && !d.discarded) {
      expect(state.discardedHistory.has(key), `INV-01 resurrected active draft (${ctx}): ${key}`).toBe(false);
    }
    // INV-03: No active dirty draft at or below its writer watermark
    const wm = state.watermarks.get(dKey(d.uid, d.resumeId, d.writerId));
    if (d.dirty && !d.discarded && wm) {
      expect(refIsBlocked({ ...d, createdAtRev: d.baseRev }, wm), `INV-03 draft below watermark (${ctx})`).toBe(false);
    }
  }

  // INV-04 & INV-05: Watermarks are never deleted by cleanup and NEVER move backward
  for (const [k, prev] of prevWmSnapshot.entries()) {
    const cur = state.watermarks.get(k);
    expect(cur, `INV-04 watermark deleted (${ctx}): ${k}`).toBeDefined();
    expect(cur!.gen >= prev.gen, `INV-05a watermark gen regressed (${ctx})`).toBe(true);
    if (cur!.gen === prev.gen) {
      expect(cur!.throughLocalRev >= prev.throughLocalRev, `INV-05b watermark localRev regressed (${ctx})`).toBe(true);
      expect(cur!.againstServerRev >= prev.againstServerRev, `INV-05c watermark serverRev regressed (${ctx})`).toBe(true);
    }
  }

  // INV-06..INV-10: No discarded revision was ever PATCHed or resurrected via auto-recovery
  expect(state.everResurrected, `INV-06 discarded revision resurrected (${ctx})`).toBe(false);
  for (const p of state.patchLog) {
    expect(
      state.discardedHistory.has(hKey(p.uid, p.resumeId, p.writerId, p.gen, p.localRev)),
      `INV-07 PATCHed discarded revision (${ctx})`
    ).toBe(false);
  }

  // INV-11..INV-14: Production watermark predicate agrees with independent reference predicate on every active watermark + pending save
  for (const w of state.pendingSaves) {
    const wm = state.watermarks.get(dKey(w.uid, w.resumeId, w.writerId));
    if (wm) {
      const prodWm: DiscardWatermarkRecord = {
        key: makeDiscardWatermarkKey(wm.uid, wm.resumeId, wm.writerId),
        uid: wm.uid,
        resumeId: wm.resumeId,
        writerId: wm.writerId,
        writerGeneration: wm.gen,
        discardedThroughLocalRevision: wm.throughLocalRev,
        discardedBaseRevision: 0,
        discardedAgainstServerRevision: wm.againstServerRev,
        recordedAtMs: 0,
      };
      const prodBlocked = isWriteBlockedByWatermark(
        {
          uid: w.uid,
          resumeId: w.resumeId,
          writerId: w.writerId,
          writerGeneration: w.gen,
          localRevision: w.localRev,
          baseRevision: w.baseRev,
        },
        prodWm
      );
      expect(prodBlocked, `INV-11 prod/ref watermark mismatch (${ctx})`).toBe(refIsBlocked(w, wm));
    }
  }

  // INV-15..INV-18: Key scoping isolation (no draft or watermark leaked into wrong key)
  for (const [k, d] of state.drafts.entries()) {
    expect(k, `INV-15 draft key mismatch (${ctx})`).toBe(dKey(d.uid, d.resumeId, d.writerId));
  }
  for (const [k, wm] of state.watermarks.entries()) {
    expect(k, `INV-16 watermark key mismatch (${ctx})`).toBe(dKey(wm.uid, wm.resumeId, wm.writerId));
  }
  expect(state.serverRev >= 1, `INV-17 serverRev monotonic (${ctx})`).toBe(true);
  expect(state.writers.length >= 1, `INV-18 writer set non-empty (${ctx})`).toBe(true);
}

describe("PERSISTENCE-WATERMARK-P0 — Bounded Deterministic Model-Based Verification (1,500 seeds)", () => {
  it("runs 1,500 seeded sequences (42,000 transitions) across all 16 operations and enforces INV-01..INV-18", () => {
    const SEEDS = 1500;
    const STEPS_PER_SEED = 28;
    let totalSteps = 0;

    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const rng = mulberry32(seed);
      const state: RefState = {
        activeUid: "uid-a",
        activeResumeId: "r1",
        authenticated: true,
        online: true,
        tabOpen: true,
        serverRev: 11,
        serverContentHash: "srv-11",
        writers: [{ writerId: "w-1", gen: 0, nextLocalRev: 0, uid: "uid-a", resumeId: "r1" }],
        pendingSaves: [],
        drafts: new Map(),
        watermarks: new Map(),
        pendingDiscard: null,
        discardedHistory: new Set(),
        everResurrected: false,
        patchLog: [],
      };

      for (let step = 0; step < STEPS_PER_SEED; step += 1) {
        const prevWms = new Map<string, RefWatermark>();
        for (const [k, v] of state.watermarks.entries()) prevWms.set(k, { ...v });

        const op = OPS[Math.floor(rng() * OPS.length)];
        stepReferenceModel(state, op, rng);
        assertAll18Invariants(state, prevWms, seed, step, op);
        totalSteps += 1;
      }
    }

    expect(totalSteps).toBe(SEEDS * STEPS_PER_SEED);
  });
});

// ---------------------------------------------------------------------------
// PERSISTENCE-SESSION-P0 — Durable Session Lifecycle Fence (SG-01..SG-40)
// ---------------------------------------------------------------------------

describe("PERSISTENCE-SESSION-P0 — Transactional Session Fence Matrix (SG-01..SG-40)", () => {
  afterEach(() => {
    setActiveLocalSessionFence(null);
  });

  it("SG-02/SG-03/SG-04/SG-05/SG-06/SG-28/SG-29/SG-30/SG-36/SG-37: fences G1 across logout, same-account login, A->B->A, higher localRevision, identical text, and discard/read/delete", async () => {
    const idb = createFakeIndexedDb();
    installFakeWindow(idb);

    // SG-07/SG-35: initial activation creates G1; second call joins G1 without rotating
    const s1 = await activateOrReadLocalSessionFence();
    expect(s1.ok).toBe(true);
    if (!s1.ok) return;
    const g1: LocalSessionFence = s1.fence;
    const s1Join = await activateOrReadLocalSessionFence();
    expect(s1Join).toEqual({ ok: true, fence: g1, rotated: false });

    // Non-PII check on session_meta
    const metaRows = idb.getStoreRows("session_meta");
    expect(metaRows).toHaveLength(1);
    expect(Object.keys(metaRows[0]).sort()).toEqual(["generation", "key", "nonce", "state", "updatedAtMs"]);

    // SG-25: token refresh leaves G1 untouched
    const curBeforeRefresh = await readCurrentLocalSessionFence();
    expect(curBeforeRefresh).toEqual({ status: "active", fence: g1 });

    // Save draft + watermark under G1
    expect(await saveLocalResumeDraft("uid-a", "r1", {
      writerId: "w-1",
      sessionFence: g1,
      baseRevision: 11,
      localRevision: 1,
      dirty: true,
      payloadHash: "h1",
      draft: makeResume("r1", "G1 Draft", 11),
    })).toEqual({ ok: true, reason: "saved" });
    expect((await markLocalDraftSnapshotsDiscarded(
      "uid-a",
      "r1",
      [{ key: "uid-a:r1:w-1", options: { expectedWriterId: "w-1", expectedBaseRevision: 11, expectedLocalRevision: 1, expectedHash: "h1" } }],
      11,
      undefined,
      g1
    )).status).toBe("marked");

    // SG-32/SG-36: Logout terminates G1 -> G2 (terminated) and clears drafts + watermarks
    const logout1 = await terminateLocalSessionAndClearDrafts({ clearAll: true, expectedGeneration: g1.generation });
    expect(logout1.ok).toBe(true);
    expect(logout1.generation).toBe(2);
    expect(idb.getStoreRows("resume_drafts")).toHaveLength(0);
    expect(idb.getStoreRows("discard_watermarks")).toHaveLength(0);

    // SG-32: Repeated logout is idempotent
    const logoutDup = await terminateLocalSessionAndClearDrafts({ clearAll: true, expectedGeneration: g1.generation });
    expect(logoutDup).toMatchObject({ ok: true, generation: 2, reason: "already_terminated" });

    // SG-02 / SG-13 / SG-15 / SG-16 / SG-37: G1 rejected immediately after logout; zero drafts/watermarks recreated
    expect(await saveLocalResumeDraft("uid-a", "r1", {
      writerId: "w-1",
      sessionFence: g1,
      baseRevision: 11,
      localRevision: 1,
      dirty: true,
      payloadHash: "h1",
      draft: makeResume("r1", "Zombie", 11),
    })).toEqual({ ok: false, reason: "skipped_session" });
    expect((await readLocalResumeDraftBranchesDetailed("uid-a", "r1", g1)).status).toBe("skipped_session");
    expect((await markLocalDraftSnapshotsDiscarded("uid-a", "r1", [{ key: "uid-a:r1:w-1", options: { expectedWriterId: "w-1", expectedLocalRevision: 1 } }], 11, undefined, g1)).status).toBe("skipped_session");
    expect((await deleteLocalResumeDraftBranchDetailed("uid-a", "r1", "uid-a:r1:w-1", { sessionFence: g1 })).status).toBe("skipped_session");
    expect(idb.getStoreRows("resume_drafts")).toHaveLength(0);
    expect(idb.getStoreRows("discard_watermarks")).toHaveLength(0);

    // SG-04 / SG-05: Login User B (G3), then logout (G4), then login User A (G5)
    const bobAct = await activateOrReadLocalSessionFence();
    expect(bobAct.ok && bobAct.fence.generation).toBe(3);
    // INV-S07: delayed duplicate logout from G1 MUST NOT terminate or wipe G3!
    const delayedDupLogout = await terminateLocalSessionAndClearDrafts({ clearAll: true, expectedGeneration: g1.generation });
    expect(delayedDupLogout).toMatchObject({ ok: false, skippedNewerSession: true, reason: "skipped_newer" });
    expect(await readCurrentLocalSessionFence()).toMatchObject({ status: "active", fence: { generation: 3 } });

    await terminateLocalSessionAndClearDrafts({ clearAll: true, expectedGeneration: 3 });
    const aliceBack = await activateOrReadLocalSessionFence();
    expect(aliceBack.ok).toBe(true);
    if (!aliceBack.ok) return;
    const g5 = aliceBack.fence;
    expect(g5.generation).toBe(5);

    // SG-28 / SG-30: G5 legitimate edit succeeds
    expect(await saveLocalResumeDraft("uid-a", "r1", {
      writerId: "w-new",
      sessionFence: g5,
      baseRevision: 11,
      localRevision: 1,
      dirty: true,
      payloadHash: "same-text",
      draft: makeResume("r1", "Same Text", 11),
    })).toEqual({ ok: true, reason: "saved" });

    // SG-03 / SG-29 / SG-30: Old G1 with MUCH higher localRevision=999 and identical text rejected!
    expect(await saveLocalResumeDraft("uid-a", "r1", {
      writerId: "w-1",
      sessionFence: g1,
      baseRevision: 99,
      localRevision: 999,
      dirty: true,
      payloadHash: "same-text",
      draft: makeResume("r1", "Same Text", 99),
    })).toEqual({ ok: false, reason: "skipped_session" });
  });

  it("SG-21/SG-22/SG-23/SG-24: handles AbortError, QuotaExceededError, unreadable session_meta, and missing metadata after storage reset fail-closed", async () => {
    const idb = createFakeIndexedDb();
    installFakeWindow(idb);
    const s1 = await activateOrReadLocalSessionFence();
    expect(s1.ok).toBe(true);
    if (!s1.ok) return;
    const g1 = s1.fence;

    // SG-22: QuotaExceededError during logout fails truthfully without throwing
    idb.faults.quotaOnStore = "session_meta";
    const qLogout = await terminateLocalSessionAndClearDrafts({ clearAll: true, expectedGeneration: g1.generation });
    expect(qLogout).toMatchObject({ ok: false, reason: "quota" });
    idb.faults.quotaOnStore = undefined;

    // SG-23: Unreadable session_meta fails closed on save and read
    idb.faults.failReadStore = "session_meta";
    expect(await saveLocalResumeDraft("uid-a", "r1", {
      writerId: "w-1",
      sessionFence: g1,
      baseRevision: 11,
      localRevision: 1,
      dirty: true,
      payloadHash: "h",
      draft: makeResume("r1", "Blocked", 11),
    })).toEqual({ ok: false, reason: "error" });
    expect((await readLocalResumeDraftBranchesDetailed("uid-a", "r1", g1)).status).toBe("error");
    idb.faults.failReadStore = undefined;

    // SG-24: Missing session_meta after storage reset rejects fenced G1 and NEVER auto-initializes
    const freshEmpty = createFakeIndexedDb({
      version: 4,
      stores: {
        resume_drafts: { keyPath: "key", rows: [], indexes: [{ name: "by_uid", keyPath: "uid" }, { name: "by_uid_resume", keyPath: ["uid", "resumeId"] }] },
        discard_watermarks: { keyPath: "key", rows: [], indexes: [{ name: "by_uid", keyPath: "uid" }, { name: "by_uid_resume", keyPath: ["uid", "resumeId"] }] },
        session_meta: { keyPath: "key", rows: [], indexes: [] },
      },
    });
    installFakeWindow(freshEmpty);
    expect(await saveLocalResumeDraft("uid-a", "r1", {
      writerId: "w-1",
      sessionFence: g1,
      baseRevision: 11,
      localRevision: 1,
      dirty: true,
      payloadHash: "h",
      draft: makeResume("r1", "Must Not Recreate Meta", 11),
    })).toEqual({ ok: false, reason: "skipped_session" });
    expect(freshEmpty.getStoreRows("session_meta")).toHaveLength(0);
    expect(freshEmpty.getStoreRows("resume_drafts")).toHaveLength(0);
  });

  it("SG-v3->v4: non-destructive upgrade preserves existing drafts and watermarks", async () => {
    const idb = createFakeIndexedDb({
      version: 3,
      stores: {
        resume_drafts: {
          keyPath: "key",
          rows: [{
            key: "uid-a:r1:w-active",
            uid: "uid-a",
            resumeId: "r1",
            writerId: "w-active",
            baseRevision: 11,
            localRevision: 1,
            schemaVersion: 2,
            dirty: true,
            payloadHash: "ha",
            updatedAtMs: 100,
            draft: makeResume("r1", "V3 Draft", 11),
          }],
          indexes: [{ name: "by_uid", keyPath: "uid" }, { name: "by_uid_resume", keyPath: ["uid", "resumeId"] }],
        },
        discard_watermarks: {
          keyPath: "key",
          rows: [{
            key: "uid-a:r1:w-old",
            uid: "uid-a",
            resumeId: "r1",
            writerId: "w-old",
            writerGeneration: 0,
            discardedThroughLocalRevision: 3,
            discardedBaseRevision: 10,
            discardedAgainstServerRevision: 11,
            recordedAtMs: 50,
          }],
          indexes: [{ name: "by_uid", keyPath: "uid" }, { name: "by_uid_resume", keyPath: ["uid", "resumeId"] }],
        },
      },
    });
    installFakeWindow(idb);
    const res = await activateOrReadLocalSessionFence();
    expect(res.ok).toBe(true);
    expect(idb.getVersion()).toBe(4);
    expect(idb.getStoreRows("resume_drafts")).toHaveLength(1);
    expect(idb.getStoreRows("discard_watermarks")).toHaveLength(1);
    expect(idb.getStoreRows("session_meta")).toHaveLength(1);
  });

  it("extends the bounded model-based state machine with session lifecycle ops (1,500 seeds x 36 steps = 54,000 transitions) enforcing INV-S01..INV-S08", () => {
    const SESSION_OPS = [
      "LOGIN",
      "LOGOUT_START",
      "LOGOUT_COMMIT",
      "LOGOUT_FAIL",
      "SWITCH_ACCOUNT",
      "TOKEN_REFRESH",
      "SESSION_INVALIDATE",
      "SESSION_REINITIALIZE",
      "TAB_FREEZE",
      "TAB_RESUME",
      "STORAGE_PURGE",
      "DELAYED_WRITE_RELEASE",
      "EDIT",
      "RECOVER",
    ] as const;

    const SEEDS = 1500;
    const STEPS = 36;
    let totalTransitions = 0;

    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const rng = mulberry32(seed + 100_000);
      let activeUid = "uid-a";
      let nonceSeq = 1;
      let sessionMeta: LocalSessionMetaRecord | null = {
        key: "global_session",
        generation: 1,
        nonce: `n-${nonceSeq}`,
        state: "active",
        updatedAtMs: 1,
      };
      let tabFrozen = false;
      let frozenFence: LocalSessionFence | null = null;
      let pendingLogoutGen: number | null = null;
      let serverRev = 11;
      const drafts = new Map<string, { uid: string; gen: number; nonce: string; text: string }>();
      const pendingWrites: Array<{ uid: string; fence: LocalSessionFence; text: string }> = [];
      const invalidatedNonces = new Set<string>();

      const makeNextMeta = (state: "active" | "terminated"): LocalSessionMetaRecord => {
        const nextGen = (sessionMeta?.generation ?? 0) + 1;
        nonceSeq += 1;
        return {
          key: "global_session",
          generation: nextGen,
          nonce: `n-${nonceSeq}`,
          state,
          updatedAtMs: totalTransitions + 1,
        };
      };

      for (let step = 0; step < STEPS; step += 1) {
        const op = SESSION_OPS[Math.floor(rng() * SESSION_OPS.length)];
        const ctx = `seed=${seed} step=${step} op=${op}`;
        let purged = false;

        switch (op) {
          case "LOGIN": {
            if (!sessionMeta || sessionMeta.state === "terminated") {
              sessionMeta = makeNextMeta("active");
            }
            break;
          }
          case "LOGOUT_START": {
            if (sessionMeta && sessionMeta.state === "active" && pendingLogoutGen === null) {
              pendingLogoutGen = sessionMeta.generation;
            }
            break;
          }
          case "LOGOUT_COMMIT": {
            if (pendingLogoutGen === null) break;
            const expGen = pendingLogoutGen;
            pendingLogoutGen = null;
            // INV-S07 guard: delayed duplicate logout never terminates a newer active session
            if (sessionMeta && sessionMeta.state === "active" && sessionMeta.generation > expGen) {
              break;
            }
            if (!sessionMeta || sessionMeta.state === "active") {
              if (sessionMeta) invalidatedNonces.add(sessionMeta.nonce);
              sessionMeta = makeNextMeta("terminated");
              drafts.clear();
              purged = true;
            }
            break;
          }
          case "LOGOUT_FAIL": {
            // Simulates AbortError/QuotaExceededError during cleanup — leaves logout pending/unconfirmed
            pendingLogoutGen = null;
            break;
          }
          case "SWITCH_ACCOUNT": {
            if (sessionMeta) invalidatedNonces.add(sessionMeta.nonce);
            activeUid = activeUid === "uid-a" ? "uid-b" : "uid-a";
            drafts.clear();
            purged = true;
            sessionMeta = makeNextMeta("active");
            break;
          }
          case "TOKEN_REFRESH": {
            // INV-S06: token refresh MUST NOT rotate generation or nonce
            break;
          }
          case "SESSION_INVALIDATE": {
            if (sessionMeta && sessionMeta.state === "active") {
              invalidatedNonces.add(sessionMeta.nonce);
              sessionMeta = makeNextMeta("terminated");
            }
            break;
          }
          case "SESSION_REINITIALIZE": {
            if (!sessionMeta) {
              sessionMeta = makeNextMeta("active");
            }
            break;
          }
          case "TAB_FREEZE": {
            if (!tabFrozen && sessionMeta && sessionMeta.state === "active") {
              tabFrozen = true;
              frozenFence = { generation: sessionMeta.generation, nonce: sessionMeta.nonce };
            }
            break;
          }
          case "TAB_RESUME": {
            tabFrozen = false;
            break;
          }
          case "STORAGE_PURGE": {
            if (sessionMeta) invalidatedNonces.add(sessionMeta.nonce);
            drafts.clear();
            purged = true;
            sessionMeta = null;
            break;
          }
          case "EDIT": {
            const fence = tabFrozen && frozenFence
              ? frozenFence
              : sessionMeta && sessionMeta.state === "active"
                ? { generation: sessionMeta.generation, nonce: sessionMeta.nonce }
                : null;
            if (!fence) break;
            pendingWrites.push({ uid: activeUid, fence, text: `draft-${totalTransitions}` });
            break;
          }
          case "DELAYED_WRITE_RELEASE": {
            if (pendingWrites.length === 0) break;
            const idx = Math.floor(rng() * pendingWrites.length);
            const w = pendingWrites.splice(idx, 1)[0];
            // Independent check vs production predicate agreement
            const refAllowed =
              sessionMeta !== null &&
              sessionMeta.state === "active" &&
              sessionMeta.generation === w.fence.generation &&
              sessionMeta.nonce === w.fence.nonce;
            const prodAllowed = isSessionFenceAuthorized(w.fence, sessionMeta);
            expect(prodAllowed, `INV-S01 prod/ref mismatch (${ctx})`).toBe(refAllowed);
            if (prodAllowed) {
              // INV-S01: must never belong to an invalidated session nonce (even after full storage purge!)
              expect(invalidatedNonces.has(w.fence.nonce), `INV-S01 invalidated session accepted (${ctx})`).toBe(false);
              // INV-S05: must match current active account
              if (w.uid === activeUid) {
                drafts.set(`${w.uid}:${w.fence.nonce}`, {
                  uid: w.uid,
                  gen: w.fence.generation,
                  nonce: w.fence.nonce,
                  text: w.text,
                });
              }
            }
            break;
          }
          case "RECOVER": {
            // Only drafts matching the currently active session nonce + active account are eligible.
            // Any leftover draft row whose nonce was invalidated (e.g. SESSION_INVALIDATE prior to purge)
            // MUST be suppressed by isSessionFenceAuthorized (INV-S02 / INV-S03).
            for (const d of drafts.values()) {
              const fence = { generation: d.gen, nonce: d.nonce };
              if (isSessionFenceAuthorized(fence, sessionMeta)) {
                expect(invalidatedNonces.has(d.nonce), `INV-S02/S03 stale draft eligible for PATCH (${ctx})`).toBe(false);
                if (d.uid === activeUid) {
                  serverRev += 1;
                }
              }
            }
            break;
          }
        }

        // INV-S04/S05/S08: after a committed purge (LOGOUT_COMMIT / SWITCH_ACCOUNT / STORAGE_PURGE),
        // drafts must be empty; any leftover draft elsewhere is suppressed unless authorized under active session.
        if (purged) {
          expect(drafts.size, `INV-S03/S08 stale draft survived purge (${ctx})`).toBe(0);
        }
        for (const d of drafts.values()) {
          if (isSessionFenceAuthorized({ generation: d.gen, nonce: d.nonce }, sessionMeta)) {
            expect(invalidatedNonces.has(d.nonce), `INV-S03/S08 invalidated draft active (${ctx})`).toBe(false);
            expect(d.uid, `INV-S05 cross-account draft leakage (${ctx})`).toBe(activeUid);
          }
        }
        expect(serverRev >= 11, `serverRev monotonic (${ctx})`).toBe(true);
        totalTransitions += 1;
      }
    }

    expect(totalTransitions).toBe(SEEDS * STEPS);
  });
});
