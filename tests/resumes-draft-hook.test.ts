import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createEmptyOnboardingDraft } from "@/features/onboarding/schemas/onboardingSchema";
import { clearUserOnboardingDraft, writeOnboardingDraft } from "@/features/onboarding/services/onboardingPersistence";
import { ApiClientError } from "@/lib/api/client";
import {
  shouldAcceptResumeRevision,
  syncCreatedResumeCache,
  syncResumeRevisionCache,
} from "@/lib/query/cache-sync";
import { queryKeys } from "@/lib/query/query-keys";
import { emptyResume } from "@/lib/resume/document";
import {
  applyDraftReload,
  canFlushDraft,
  type DraftSyncRefs,
} from "@/lib/resume/draft-controller";
import {
  clearUserLocalDrafts,
  deleteLocalResumeDraft,
  saveLocalResumeDraft,
  type LocalResumeDraftRecord,
} from "@/lib/resume/local-drafts";
import type { TailoredResume } from "@/types/resume";

function makeResume(revision: number, summary: string, updatedAt = "2026-01-01T00:00:00.000Z"): TailoredResume {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    user_id: "user-1",
    title: `Resume v${revision}`,
    kind: "tailored",
    job_description: "",
    template_id: "classic",
    spacing_mode: "auto",
    tailored_content: {
      ...emptyResume("Alex Rivera"),
      summary,
    },
    analysis_source: null,
    diff_items: [],
    ats_score_before: null,
    ats_score_after: null,
    missing_skills: [],
    published: false,
    revision,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: updatedAt,
  };
}

function createFakeIndexedDb(options?: {
  initialRecord?: LocalResumeDraftRecord;
  failOpen?: "error" | "blocked" | "throw";
  failTx?: "error" | "abort" | "throw_put";
}) {
  const storeMap = new Map<string, LocalResumeDraftRecord>();
  if (options?.initialRecord) {
    storeMap.set(options.initialRecord.key, options.initialRecord);
  }
  const closeSpy = vi.fn();

  const indexedDB = {
    open: vi.fn(() => {
      if (options?.failOpen === "throw") {
        throw new Error("IndexedDB open denied");
      }
      const req: Record<string, unknown> = {
        result: null,
        onsuccess: null,
        onerror: null,
        onblocked: null,
        onupgradeneeded: null,
      };
      queueMicrotask(() => {
        if (options?.failOpen === "error") {
          (req.onerror as (() => void) | null)?.();
          return;
        }
        if (options?.failOpen === "blocked") {
          (req.onblocked as (() => void) | null)?.();
          return;
        }
        const db = {
          objectStoreNames: { contains: () => true },
          close: closeSpy,
          onversionchange: null,
          transaction: () => {
            let pending = 0;
            let txDone = false;
            const tx: Record<string, unknown> = {
              oncomplete: null,
              onerror: null,
              onabort: null,
              abort: () => {
                txDone = true;
                (tx.onabort as (() => void) | null)?.();
              },
              objectStore: () => {
                const scheduleComplete = () => {
                  queueMicrotask(() => {
                    if (txDone || pending > 0) return;
                    txDone = true;
                    if (options?.failTx === "error") {
                      (tx.onerror as (() => void) | null)?.();
                    } else if (options?.failTx === "abort") {
                      (tx.onabort as (() => void) | null)?.();
                    } else {
                      (tx.oncomplete as (() => void) | null)?.();
                    }
                  });
                };
                return {
                  get: (key: string) => {
                    pending += 1;
                    const r: Record<string, unknown> = { result: undefined, onsuccess: null, onerror: null };
                    queueMicrotask(() => {
                      r.result = storeMap.get(key);
                      (r.onsuccess as (() => void) | null)?.();
                      pending -= 1;
                      scheduleComplete();
                    });
                    return r;
                  },
                  put: (value: LocalResumeDraftRecord) => {
                    if (options?.failTx === "throw_put") {
                      throw new DOMException("Quota exceeded", "QuotaExceededError");
                    }
                    pending += 1;
                    const r: Record<string, unknown> = { onsuccess: null, onerror: null };
                    queueMicrotask(() => {
                      if (options?.failTx === "error" || options?.failTx === "abort") {
                        pending -= 1;
                        if (options?.failTx === "error") {
                          (r.onerror as (() => void) | null)?.();
                        }
                        scheduleComplete();
                      } else {
                        storeMap.set(value.key, value);
                        (r.onsuccess as (() => void) | null)?.();
                        pending -= 1;
                        scheduleComplete();
                      }
                    });
                    return r;
                  },
                  delete: (key: string) => {
                    pending += 1;
                    const r: Record<string, unknown> = { onsuccess: null, onerror: null };
                    queueMicrotask(() => {
                      if (options?.failTx === "error" || options?.failTx === "abort") {
                        pending -= 1;
                        if (options?.failTx === "error") {
                          (r.onerror as (() => void) | null)?.();
                        }
                        scheduleComplete();
                      } else {
                        storeMap.delete(key);
                        (r.onsuccess as (() => void) | null)?.();
                        pending -= 1;
                        scheduleComplete();
                      }
                    });
                    return r;
                  },
                  index: () => ({
                    getAllKeys: (uid: string) => {
                      pending += 1;
                      const r: Record<string, unknown> = { result: [], onsuccess: null, onerror: null };
                      queueMicrotask(() => {
                        r.result = [...storeMap.values()].filter((v) => v.uid === uid).map((v) => v.key);
                        (r.onsuccess as (() => void) | null)?.();
                        pending -= 1;
                        scheduleComplete();
                      });
                      return r;
                    },
                  }),
                };
              },
            };
            return tx;
          },
        };
        req.result = db;
        (req.onsuccess as (() => void) | null)?.();
      });
      return req;
    }),
  };

  return { indexedDB, storeMap, closeSpy };
}

describe("Draft Sync & 409 Conflict Recovery", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("clears conflict block, pending timer, error, and history on reload() so subsequent edits autosave", () => {
    const serverV1 = makeResume(1, "Original");
    const serverV2 = makeResume(2, "Server latest");
    const cancelTimer = vi.fn();

    const state: DraftSyncRefs = {
      latest: makeResume(1, "Edited locally before conflict"),
      saved: serverV1,
      undoStack: [serverV1],
      redoStack: [makeResume(1, "Redo snapshot")],
      blocked: true,
      error: "Edited elsewhere. Reload latest before saving.",
      status: "conflict",
    };

    expect(canFlushDraft(state)).toBe(false);
    expect(new ApiClientError("Conflict", 409).status).toBe(409);

    const next = applyDraftReload(state, serverV2, cancelTimer);
    expect(cancelTimer).toHaveBeenCalledTimes(1);
    expect(next.blocked).toBe(false);
    expect(next.status).toBe("saved");
    expect(next.error).toBe("");
    expect(next.undoStack).toEqual([]);
    expect(next.redoStack).toEqual([]);
    expect(next.saved.revision).toBe(2);
    expect(next.latest.revision).toBe(2);

    const afterNextEdit: DraftSyncRefs = {
      ...next,
      latest: makeResume(2, "Edited after reload"),
      undoStack: [next.latest],
      status: "pending",
    };
    expect(canFlushDraft(afterNextEdit)).toBe(true);
  });

  it("never resolves failed/aborted/blocked IndexedDB writes as saved and rejects stale baseRevision overwrites", async () => {
    const resumeV1 = makeResume(1, "Draft v1");
    const resumeV2 = makeResume(2, "Draft v2");

    // 1. Open error / blocked / thrown errors report { ok: false, reason: "error" }
    for (const failOpen of ["error", "blocked", "throw"] as const) {
      const fake = createFakeIndexedDb({ failOpen });
      vi.stubGlobal("window", { indexedDB: fake.indexedDB });
      const res = await saveLocalResumeDraft("user-1", resumeV1.id, {
        baseRevision: 1,
        dirty: true,
        payloadHash: "h1",
        draft: resumeV1,
      });
      expect(res).toEqual({ ok: false, reason: "error" });
      expect(await clearUserLocalDrafts("user-1")).toBe(false);
      expect(await clearUserOnboardingDraft("user-1")).toBe(false);
    }

    // 2. Transaction abort / quota throw reports failure rather than resolving success
    for (const failTx of ["abort", "error", "throw_put"] as const) {
      const fake = createFakeIndexedDb({ failTx });
      vi.stubGlobal("window", { indexedDB: fake.indexedDB });
      const res = await saveLocalResumeDraft("user-1", resumeV1.id, {
        baseRevision: 1,
        dirty: true,
        payloadHash: "h1",
        draft: resumeV1,
      });
      expect(res).toEqual({
        ok: false,
        reason: failTx === "throw_put" ? "quota" : "error",
      });
      expect(await writeOnboardingDraft(createEmptyOnboardingDraft("user-1"))).toBe(false);
    }

    // 3. Revision guard prevents lower baseRevision from overwriting newer local record,
    // and deleteLocalResumeDraft preserves newer dirty payloadHash / higher baseRevision.
    const existingNewer: LocalResumeDraftRecord = {
      key: `user-1:${resumeV2.id}`,
      uid: "user-1",
      resumeId: resumeV2.id,
      baseRevision: 2,
      dirty: true,
      payloadHash: "hash-rev2-new",
      updatedAtMs: 1000,
      draft: resumeV2,
    };
    const fakeWithNewer = createFakeIndexedDb({ initialRecord: existingNewer });
    vi.stubGlobal("window", { indexedDB: fakeWithNewer.indexedDB });

    const staleWrite = await saveLocalResumeDraft("user-1", resumeV1.id, {
      baseRevision: 1,
      dirty: true,
      payloadHash: "hash-rev1-old",
      draft: resumeV1,
    });
    expect(staleWrite).toEqual({ ok: false, reason: "skipped_stale" });
    expect(fakeWithNewer.storeMap.get(existingNewer.key)?.draft.title).toBe("Resume v2");

    expect(
      await deleteLocalResumeDraft("user-1", resumeV2.id, {
        expectedHash: "hash-rev2-old",
        maxBaseRevision: 2,
      })
    ).toBe(false);
    expect(fakeWithNewer.storeMap.has(existingNewer.key)).toBe(true);

    expect(
      await deleteLocalResumeDraft("user-1", resumeV2.id, {
        expectedHash: "hash-rev2-new",
        maxBaseRevision: 2,
      })
    ).toBe(true);
    expect(fakeWithNewer.storeMap.has(existingNewer.key)).toBe(false);
  });

  it("guards React Query detail and summary caches against late lower-revision and older-timestamp overwrites", () => {
    const client = new QueryClient();
    const uid = "user-1";
    const rev3 = makeResume(3, "Newest server save", "2026-01-01T00:03:00.000Z");
    const staleRev2 = makeResume(2, "Late stale response", "2026-01-01T00:04:00.000Z");
    const olderSameRev3 = makeResume(3, "Older timestamp at rev 3", "2026-01-01T00:02:00.000Z");
    const rev4 = makeResume(4, "Fresh rev 4", "2026-01-01T00:05:00.000Z");

    client.setQueryData(queryKeys.resumes(uid), { status: "ok", resumes: [] });
    syncCreatedResumeCache(client, uid, rev3);

    expect(shouldAcceptResumeRevision(rev3, staleRev2)).toBe(false);
    expect(shouldAcceptResumeRevision(rev3, olderSameRev3)).toBe(false);
    expect(shouldAcceptResumeRevision(rev3, rev4)).toBe(true);

    // Attempt stale overwrites — cache must keep rev 3 untouched
    syncResumeRevisionCache(client, uid, staleRev2, { insertIfMissing: true });
    syncResumeRevisionCache(client, uid, olderSameRev3, { insertIfMissing: true });
    const detail = client.getQueryData<{ resume: TailoredResume }>(queryKeys.resume(uid, rev3.id));
    const list = client.getQueryData<{ resumes: Array<{ revision?: number; title: string }> }>(queryKeys.resumes(uid));
    expect(detail?.resume.revision).toBe(3);
    expect(detail?.resume.title).toBe("Resume v3");
    expect(list?.resumes[0]?.revision).toBe(3);

    // Newer revision updates cleanly
    syncResumeRevisionCache(client, uid, rev4);
    expect(client.getQueryData<{ resume: TailoredResume }>(queryKeys.resume(uid, rev3.id))?.resume.revision).toBe(4);
    expect(client.getQueryData<{ resumes: Array<{ revision?: number }> }>(queryKeys.resumes(uid))?.resumes[0]?.revision).toBe(4);
  });
});
