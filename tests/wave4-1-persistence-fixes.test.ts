import { afterEach, describe, expect, it, vi } from "vitest";
import { ResumeCreateSchema } from "@/lib/ai/schemas";
import {
  buildConflictCopyPayload,
  canApplyFreshServerVersion,
  deriveSavePresentation,
  isDraftDirtyWithInFlight,
  resolveBroadcastFetchOutcome,
  shouldAutoApplyRecoveredDraft,
  type DraftSyncState,
} from "@/lib/resume/draft-controller";
import { emptyResume } from "@/lib/resume/document";
import {
  deleteLocalResumeDraft,
  deleteLocalResumeDraftBranch,
  LOCAL_DRAFT_SCHEMA_VERSION,
  readLocalResumeDraft,
  readLocalResumeDraftBranches,
  saveLocalResumeDraft,
  type LocalResumeDraftRecord,
} from "@/lib/resume/local-drafts";
import type { TailoredResume } from "@/types/resume";

const NOW = "2026-12-24T00:00:00.000Z";
const RESUME_ID = "11111111-1111-4111-8111-111111111111";
const REQUEST_ID = "33333333-3333-4333-8333-333333333333";

function makeResume(overrides: Partial<TailoredResume> = {}): TailoredResume {
  return {
    id: RESUME_ID,
    user_id: "uid-w41-a",
    title: "Staff Platform Engineer — Northwind",
    kind: "tailored",
    revision: 5,
    job_title: "Staff Platform Engineer",
    job_description: "TypeScript, Next.js, PostgreSQL, observability, distributed systems.",
    template_id: "classic",
    spacing_mode: "compact",
    ats_score_before: null,
    ats_score_after: 88,
    diff_items: [],
    missing_skills: [],
    published: true,
    publication_mode: "live",
    created_at: NOW,
    updated_at: NOW,
    tailored_content: {
      ...emptyResume("Casey Synthetic"),
      summary: "Synthetic summary for Wave 4.1 persistence verification.",
      layout: {
        section_order: ["summary", "experience", "skills", "education"],
        hidden_sections: ["volunteer"],
        font: "default",
        font_size: 9.5,
        accent_color: "#0F766E",
        margin_mm: 12,
        section_gap: 14,
        line_height: 1.25,
        fit_mode: "compact",
        paper_size: "a4",
      },
      analysis_snapshot: {
        version: 1,
        resume_id: RESUME_ID,
        resume_version: 5,
        computed_at: NOW,
      } as unknown as TailoredResume["tailored_content"]["analysis_snapshot"],
    },
    ...overrides,
  };
}

interface FakeIdbOptions {
  records?: LocalResumeDraftRecord[];
  initialVersion?: number;
  hasByUidResumeIndex?: boolean;
}

function makeBranchFakeIdb(options: FakeIdbOptions = {}) {
  const map = new Map<string, LocalResumeDraftRecord>();
  for (const r of options.records ?? []) {
    map.set(r.key, r);
  }
  const indexNames = new Set<string>(["by_uid"]);
  if (options.hasByUidResumeIndex) {
    indexNames.add("by_uid_resume");
  }
  let dbVersion = options.initialVersion ?? 1;
  const openCalls: number[] = [];

  const indexedDB = {
    open: vi.fn((_name: string, requestedVersion?: number) => {
      openCalls.push(requestedVersion ?? dbVersion);
      const req: Record<string, unknown> = {
        result: null,
        transaction: null,
        onsuccess: null,
        onerror: null,
        onblocked: null,
        onupgradeneeded: null,
      };
      queueMicrotask(() => {
        const makeStore = (tx: { _track: (fn: () => void) => void }) => ({
          indexNames: {
            contains: (idxName: string) => indexNames.has(idxName),
          },
          createIndex: (idxName: string) => {
            indexNames.add(idxName);
            return {};
          },
          get: (key: string) => {
            const r: Record<string, unknown> = { result: undefined, onsuccess: null, onerror: null };
            tx._track(() => {
              r.result = map.get(key);
              (r.onsuccess as (() => void) | null)?.();
            });
            return r;
          },
          put: (value: LocalResumeDraftRecord) => {
            const r: Record<string, unknown> = { onsuccess: null, onerror: null };
            tx._track(() => {
              map.set(value.key, value);
              (r.onsuccess as (() => void) | null)?.();
            });
            return r;
          },
          delete: (key: string) => {
            const r: Record<string, unknown> = { onsuccess: null, onerror: null };
            tx._track(() => {
              map.delete(key);
              (r.onsuccess as (() => void) | null)?.();
            });
            return r;
          },
          getAll: () => {
            const r: Record<string, unknown> = { result: [], onsuccess: null, onerror: null };
            tx._track(() => {
              r.result = Array.from(map.values());
              (r.onsuccess as (() => void) | null)?.();
            });
            return r;
          },
          index: (idxName: string) => ({
            getAll: (query: unknown) => {
              const r: Record<string, unknown> = { result: [], onsuccess: null, onerror: null };
              tx._track(() => {
                if (idxName === "by_uid") {
                  r.result = Array.from(map.values()).filter((rec) => rec.uid === query);
                } else if (idxName === "by_uid_resume" && Array.isArray(query)) {
                  const [u, id] = query;
                  r.result = Array.from(map.values()).filter(
                    (rec) => rec.uid === u && rec.resumeId === id
                  );
                }
                (r.onsuccess as (() => void) | null)?.();
              });
              return r;
            },
            getAllKeys: (query: unknown) => {
              const r: Record<string, unknown> = { result: [], onsuccess: null, onerror: null };
              tx._track(() => {
                if (idxName === "by_uid") {
                  r.result = Array.from(map.values())
                    .filter((rec) => rec.uid === query)
                    .map((rec) => rec.key);
                } else if (idxName === "by_uid_resume" && Array.isArray(query)) {
                  const [u, id] = query;
                  r.result = Array.from(map.values())
                    .filter((rec) => rec.uid === u && rec.resumeId === id)
                    .map((rec) => rec.key);
                }
                (r.onsuccess as (() => void) | null)?.();
              });
              return r;
            },
          }),
          openCursor: () => {
            const entries = Array.from(map.entries());
            let cursorIdx = 0;
            const r: Record<string, unknown> = { result: null, onsuccess: null, onerror: null };
            const step = () => {
              tx._track(() => {
                if (cursorIdx >= entries.length) {
                  r.result = null;
                  (r.onsuccess as (() => void) | null)?.();
                  return;
                }
                const [k, v] = entries[cursorIdx++];
                r.result = {
                  key: k,
                  value: v,
                  delete: () => {
                    map.delete(k);
                  },
                  continue: step,
                };
                (r.onsuccess as (() => void) | null)?.();
              });
            };
            step();
            return r;
          },
        });

        const makeTx = () => {
          let pending = 0;
          let completed = false;
          const tx: Record<string, unknown> = {
            oncomplete: null,
            onerror: null,
            onabort: null,
            error: null,
            abort: () => {
              completed = true;
              (tx.onabort as (() => void) | null)?.();
            },
            _track: (fn: () => void) => {
              pending += 1;
              queueMicrotask(() => {
                fn();
                pending -= 1;
                if (!completed && pending === 0) {
                  completed = true;
                  (tx.oncomplete as (() => void) | null)?.();
                }
              });
            },
          };
          tx.objectStore = () => makeStore(tx as { _track: (fn: () => void) => void });
          return tx;
        };

        const db = {
          objectStoreNames: { contains: (name: string) => name === "resume_drafts" },
          createObjectStore: () => makeStore({ _track: (fn) => fn() }),
          close: vi.fn(),
          onversionchange: null,
          transaction: () => makeTx(),
        };

        req.result = db;
        if (typeof requestedVersion === "number" && requestedVersion > dbVersion) {
          dbVersion = requestedVersion;
          const upgradeTx = makeTx();
          req.transaction = upgradeTx;
          (req.onupgradeneeded as (() => void) | null)?.();
        }
        (req.onsuccess as (() => void) | null)?.();
      });
      return req;
    }),
  };

  return { indexedDB, map, indexNames, getVersion: () => dbVersion, openCalls };
}

describe("Wave 4.1 — Persistence, Concurrency & Truthful Status Regression Suite", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("Fix 1: treats equality with old acknowledged hash as dirty while a different payload is in flight", () => {
    expect(
      isDraftDirtyWithInFlight({
        nextHash: "hash-A",
        savedHash: "hash-A",
        inFlightHash: "hash-B",
      })
    ).toBe(true);

    // Redo B while PATCH B is in flight -> still dirty against saved A
    expect(
      isDraftDirtyWithInFlight({
        nextHash: "hash-B",
        savedHash: "hash-A",
        inFlightHash: "hash-B",
      })
    ).toBe(true);

    // Back to A with nothing in flight -> clean
    expect(
      isDraftDirtyWithInFlight({
        nextHash: "hash-A",
        savedHash: "hash-A",
        inFlightHash: null,
      })
    ).toBe(false);
  });

  it("Fix 2: upgrades IDB v1->v2 preserving legacy records, keeps per-writer branches, enforces localRevision order, and guards cleanup ownership", async () => {
    const legacyResume = makeResume({ title: "Legacy v1 Draft", revision: 3 });
    const legacyRecord: LocalResumeDraftRecord = {
      key: `uid-w41-a:${RESUME_ID}`,
      uid: "uid-w41-a",
      resumeId: RESUME_ID,
      baseRevision: 3,
      localRevision: 1,
      schemaVersion: 1,
      dirty: true,
      payloadHash: "legacy-hash",
      updatedAtMs: 1_000,
      draft: legacyResume,
    };

    const fake = makeBranchFakeIdb({
      records: [legacyRecord],
      initialVersion: 1,
      hasByUidResumeIndex: false,
    });
    vi.stubGlobal("window", { indexedDB: fake.indexedDB });

    expect(LOCAL_DRAFT_SCHEMA_VERSION).toBe(2);

    // Writer 1 and Writer 2 write offline from the exact same baseRevision (3)
    const tab1Save = await saveLocalResumeDraft("uid-w41-a", RESUME_ID, {
      writerId: "writer-tab-1",
      baseRevision: 3,
      localRevision: 2,
      dirty: true,
      payloadHash: "tab1-hash",
      draft: makeResume({ title: "Offline Tab 1 Edit", revision: 3 }),
    });
    const tab2Save = await saveLocalResumeDraft("uid-w41-a", RESUME_ID, {
      writerId: "writer-tab-2",
      baseRevision: 3,
      localRevision: 2,
      dirty: true,
      payloadHash: "tab2-hash",
      draft: makeResume({ title: "Offline Tab 2 Edit", revision: 3 }),
    });

    expect(tab1Save).toEqual({ ok: true, reason: "saved" });
    expect(tab2Save).toEqual({ ok: true, reason: "saved" });
    expect(fake.getVersion()).toBe(2);
    expect(fake.indexNames.has("by_uid_resume")).toBe(true);

    // All three records (legacy v1 + writer-tab-1 + writer-tab-2) must survive!
    const branches = await readLocalResumeDraftBranches("uid-w41-a", RESUME_ID);
    expect(branches.map((b) => b.draft.title).sort()).toEqual([
      "Legacy v1 Draft",
      "Offline Tab 1 Edit",
      "Offline Tab 2 Edit",
    ]);

    // Same-base lower localRevision must be rejected as skipped_stale
    const staleLocalRev = await saveLocalResumeDraft("uid-w41-a", RESUME_ID, {
      writerId: "writer-tab-1",
      baseRevision: 3,
      localRevision: 1,
      dirty: true,
      payloadHash: "older-seq-hash",
      draft: makeResume({ title: "Should Not Overwrite", revision: 3 }),
    });
    expect(staleLocalRev).toEqual({ ok: false, reason: "skipped_stale" });
    expect(fake.map.get(`uid-w41-a:${RESUME_ID}:writer-tab-1`)?.draft.title).toBe(
      "Offline Tab 1 Edit"
    );

    // Writer 2 deleting its own branch must NOT delete Writer 1 or legacy v1
    const deletedW2 = await deleteLocalResumeDraft("uid-w41-a", RESUME_ID, {
      writerId: "writer-tab-2",
    });
    expect(deletedW2).toBe(true);
    const afterW2Delete = await readLocalResumeDraftBranches("uid-w41-a", RESUME_ID);
    expect(afterW2Delete.map((b) => b.draft.title).sort()).toEqual([
      "Legacy v1 Draft",
      "Offline Tab 1 Edit",
    ]);

    // Cross-user branch delete must be blocked
    const crossUserDel = await deleteLocalResumeDraftBranch(
      "uid-other-user",
      RESUME_ID,
      `uid-w41-a:${RESUME_ID}:writer-tab-1`
    );
    expect(crossUserDel).toBe(false);
    expect(fake.map.has(`uid-w41-a:${RESUME_ID}:writer-tab-1`)).toBe(true);

    // Backward-compatible readLocalResumeDraft still returns a valid record
    const single = await readLocalResumeDraft("uid-w41-a", RESUME_ID);
    expect(single).not.toBeNull();
  });

  it("Fix 3: accepts fresh server version only when id matches, revision did not regress, and no edits happened during fetch", () => {
    expect(
      canApplyFreshServerVersion({
        expectedResumeId: RESUME_ID,
        currentMinRevision: 5,
        seqBeforeFetch: 4,
        currentSeq: 4,
        fetched: makeResume({ revision: 6 }),
      })
    ).toEqual({ ok: true });

    expect(
      canApplyFreshServerVersion({
        expectedResumeId: RESUME_ID,
        currentMinRevision: 5,
        seqBeforeFetch: 4,
        currentSeq: 4,
        fetched: makeResume({ id: "99999999-9999-4999-8999-999999999999", revision: 6 }),
      })
    ).toEqual({ ok: false, reason: "id_mismatch" });

    expect(
      canApplyFreshServerVersion({
        expectedResumeId: RESUME_ID,
        currentMinRevision: 5,
        seqBeforeFetch: 4,
        currentSeq: 4,
        fetched: makeResume({ revision: 4 }),
      })
    ).toEqual({ ok: false, reason: "stale_revision" });

    expect(
      canApplyFreshServerVersion({
        expectedResumeId: RESUME_ID,
        currentMinRevision: 5,
        seqBeforeFetch: 4,
        currentSeq: 5,
        fetched: makeResume({ revision: 6 }),
      })
    ).toEqual({ ok: false, reason: "edited_during_fetch" });
  });

  it("Fix 4: delayed hydration guards against stale generation, typing during read, server rev change, multi-branch, and stale base", () => {
    expect(
      shouldAutoApplyRecoveredDraft({
        dirtyBranchCount: 1,
        branchBaseRevision: 5,
        currentServerRevision: 5,
        seqBeforeRead: 0,
        currentSeq: 0,
        generationBeforeRead: 1,
        currentGeneration: 1,
        serverRevAtRead: 5,
      })
    ).toBe("auto_apply");

    expect(
      shouldAutoApplyRecoveredDraft({
        dirtyBranchCount: 1,
        branchBaseRevision: 5,
        currentServerRevision: 5,
        seqBeforeRead: 0,
        currentSeq: 0,
        generationBeforeRead: 1,
        currentGeneration: 2,
        serverRevAtRead: 5,
      })
    ).toBe("ignore_stale_generation");

    expect(
      shouldAutoApplyRecoveredDraft({
        dirtyBranchCount: 1,
        branchBaseRevision: 5,
        currentServerRevision: 5,
        seqBeforeRead: 0,
        currentSeq: 2,
        generationBeforeRead: 1,
        currentGeneration: 1,
        serverRevAtRead: 5,
      })
    ).toBe("conflict_edited_during_read");

    expect(
      shouldAutoApplyRecoveredDraft({
        dirtyBranchCount: 1,
        branchBaseRevision: 5,
        currentServerRevision: 6,
        seqBeforeRead: 0,
        currentSeq: 0,
        generationBeforeRead: 1,
        currentGeneration: 1,
        serverRevAtRead: 5,
      })
    ).toBe("conflict_server_changed");

    expect(
      shouldAutoApplyRecoveredDraft({
        dirtyBranchCount: 2,
        branchBaseRevision: 5,
        currentServerRevision: 5,
        seqBeforeRead: 0,
        currentSeq: 0,
        generationBeforeRead: 1,
        currentGeneration: 1,
        serverRevAtRead: 5,
      })
    ).toBe("conflict_multiple_branches");

    expect(
      shouldAutoApplyRecoveredDraft({
        dirtyBranchCount: 1,
        branchBaseRevision: 4,
        currentServerRevision: 5,
        seqBeforeRead: 0,
        currentSeq: 0,
        generationBeforeRead: 1,
        currentGeneration: 1,
        serverRevAtRead: 5,
      })
    ).toBe("conflict_stale_base");
  });

  it("Fix 5: derives truthful combined status for every auth/cloud/local combination and never hides reauth or conflict actions", () => {
    const cases: Array<{
      state: DraftSyncState;
      expectedText: string;
      reauth: boolean;
      retry: boolean;
      conflict: boolean;
    }> = [
      {
        state: { auth: "REAUTH_REQUIRED", cloud: "FAILED", local: "DURABLE" },
        expectedText: "Sign in again to sync. Changes are saved on this device.",
        reauth: true,
        retry: true,
        conflict: false,
      },
      {
        state: { auth: "REAUTH_REQUIRED", cloud: "FAILED", local: "PENDING" },
        expectedText: "Sign in again to sync. Local backup is in progress.",
        reauth: true,
        retry: true,
        conflict: false,
      },
      {
        state: { auth: "REAUTH_REQUIRED", cloud: "FAILED", local: "FAILED" },
        expectedText: "Sign in again to sync. Changes are not backed up. Keep this page open.",
        reauth: true,
        retry: true,
        conflict: false,
      },
      {
        state: { auth: "REAUTH_REQUIRED", cloud: "FAILED", local: "UNAVAILABLE" },
        expectedText: "Sign in again to sync. Changes are not backed up. Keep this page open.",
        reauth: true,
        retry: true,
        conflict: false,
      },
      {
        state: { auth: "AUTHENTICATED", cloud: "OFFLINE", local: "DURABLE" },
        expectedText: "Offline — changes saved on this device.",
        reauth: false,
        retry: false,
        conflict: false,
      },
      {
        state: { auth: "AUTHENTICATED", cloud: "OFFLINE", local: "FAILED" },
        expectedText: "Offline — changes are not backed up. Keep this page open.",
        reauth: false,
        retry: false,
        conflict: false,
      },
      {
        state: { auth: "AUTHENTICATED", cloud: "OFFLINE", local: "UNAVAILABLE" },
        expectedText: "Offline — changes are not backed up. Keep this page open.",
        reauth: false,
        retry: false,
        conflict: false,
      },
      {
        state: { auth: "REAUTH_REQUIRED", cloud: "CONFLICT", local: "FAILED" },
        expectedText: "Newer version available — sign in again to sync (not backed up).",
        reauth: true,
        retry: true,
        conflict: true,
      },
    ];

    for (const c of cases) {
      const pres = deriveSavePresentation(c.state);
      expect(pres.text).toBe(c.expectedText);
      expect(pres.showReauthLink).toBe(c.reauth);
      expect(pres.showRetryButton).toBe(c.retry);
      expect(pres.showConflictActions).toBe(c.conflict);
    }
  });

  it("Fix 6: broadcast fetch ignores stale sequences and always returns populated conflict details when user edited during fetch", () => {
    const local = makeResume({ title: "Local Edit During Broadcast", revision: 5 });
    const server = makeResume({ title: "Remote Tab Rev 6", revision: 6 });

    expect(
      resolveBroadcastFetchOutcome({
        fetchSeq: 1,
        latestFetchSeq: 2,
        generation: 1,
        currentGeneration: 1,
        isDirtyNow: true,
        fetched: server,
        fallbackRevision: 6,
        local,
        localRevisionBase: 5,
      })
    ).toEqual({ action: "ignore" });

    const conflictWithServer = resolveBroadcastFetchOutcome({
      fetchSeq: 2,
      latestFetchSeq: 2,
      generation: 1,
      currentGeneration: 1,
      isDirtyNow: true,
      fetched: server,
      fallbackRevision: 6,
      local,
      localRevisionBase: 5,
    });
    expect(conflictWithServer.action).toBe("conflict");
    if (conflictWithServer.action === "conflict") {
      expect(conflictWithServer.serverResume?.title).toBe("Remote Tab Rev 6");
      expect(conflictWithServer.conflictInfo.serverRevision).toBe(6);
      expect(conflictWithServer.conflictInfo.changedAreas).toContain("Resume title");
    }

    const conflictFetchFailed = resolveBroadcastFetchOutcome({
      fetchSeq: 2,
      latestFetchSeq: 2,
      generation: 1,
      currentGeneration: 1,
      isDirtyNow: true,
      fetched: null,
      fallbackRevision: 7,
      local,
      localRevisionBase: 5,
    });
    expect(conflictFetchFailed.action).toBe("conflict");
    if (conflictFetchFailed.action === "conflict") {
      expect(conflictFetchFailed.serverResume).toBeNull();
      expect(conflictFetchFailed.conflictInfo.serverRevision).toBe(7);
      expect(conflictFetchFailed.conflictInfo.reason).toBe("other_tab");
    }
  });

  it("Fix 7: preserves tailored metadata in buildConflictCopyPayload and validates both legacy and tailored manual ResumeCreateSchema payloads", () => {
    // Backward compatibility: legacy minimal manual payload still parses
    const legacyParsed = ResumeCreateSchema.safeParse({
      kind: "manual",
      request_id: REQUEST_ID,
      title: "Simple Manual Resume",
    });
    expect(legacyParsed.success).toBe(true);

    const longJd = `Lead platform architect. ${"TypeScript PostgreSQL ".repeat(650)}`.slice(0, 15_000);
    const tailored = makeResume({ job_description: longJd });
    const payload = buildConflictCopyPayload(tailored, REQUEST_ID, "classic");

    const parsed = ResumeCreateSchema.safeParse(payload);
    expect(parsed.success).toBe(true);
    expect(payload.resume_kind).toBe("tailored");
    expect(payload.job_title).toBe("Staff Platform Engineer");
    expect(payload.job_description).toBe(longJd);
    expect(payload.source_resume_id).toBe(RESUME_ID);
    expect(payload.spacing_mode).toBe("compact");
    expect(payload.layout?.paper_size).toBe("a4");

    // Still strips private identity, publication state, and stale analysis_snapshot
    expect("id" in payload).toBe(false);
    expect("user_id" in payload).toBe(false);
    expect("published" in payload).toBe(false);
    expect("publication_mode" in payload).toBe(false);
    expect("analysis_snapshot" in payload.document).toBe(false);

    // Base/manual resume copy stays manual with no stray job fields
    const base = makeResume({ kind: "base", job_title: null, job_description: null });
    const basePayload = buildConflictCopyPayload(base, REQUEST_ID, "classic");
    expect(ResumeCreateSchema.safeParse(basePayload).success).toBe(true);
    expect(basePayload.resume_kind).toBe("manual");
  });
});
