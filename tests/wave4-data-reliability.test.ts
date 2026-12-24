import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClientError } from "@/lib/api/client";
import {
  buildConflictSummary,
  classifySaveError,
  computeRetryBackoffMs,
  MAX_AUTO_RETRIES,
} from "@/lib/resume/draft-controller";
import { emptyResume } from "@/lib/resume/document";
import {
  LOCAL_DRAFT_SCHEMA_VERSION,
  readLocalResumeDraft,
  saveLocalResumeDraft,
  type LocalResumeDraftRecord,
} from "@/lib/resume/local-drafts";
import {
  resolveDashboardCardScoreDisplay,
  computeResumeAnalysis,
} from "@/lib/resume/analysis-engine";
import type { ResumeListItem, TailoredResume } from "@/types/resume";

function makeResume(revision: number, title: string, summary: string): TailoredResume {
  return {
    id: "00000000-0000-4000-8000-000000000044",
    user_id: "w4-user-a",
    title,
    kind: "tailored",
    job_title: "Full Stack Engineer",
    job_description: "TypeScript React PostgreSQL",
    template_id: "classic",
    spacing_mode: "auto",
    tailored_content: {
      ...emptyResume("Alex Rivera"),
      summary,
    },
    analysis_source: null,
    diff_items: [],
    ats_score_before: null,
    ats_score_after: 82,
    missing_skills: [],
    published: false,
    revision,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: `2026-01-01T00:0${revision}:00.000Z`,
  };
}

function makeFakeIdb(initialMap: Map<string, unknown>, failReason?: "quota" | "unavailable") {
  if (failReason === "unavailable") return undefined;
  return {
    open: vi.fn(() => {
      const req: Record<string, unknown> = { result: null, onsuccess: null, onerror: null, onblocked: null };
      queueMicrotask(() => {
        req.result = {
          objectStoreNames: { contains: () => true },
          close: vi.fn(),
          onversionchange: null,
          transaction: () => {
            let pending = 0;
            let done = false;
            const tx: Record<string, unknown> = {
              oncomplete: null,
              onerror: null,
              onabort: null,
              error: failReason === "quota" ? new DOMException("Quota exceeded", "QuotaExceededError") : null,
              abort: () => {
                done = true;
                (tx.onabort as (() => void) | null)?.();
              },
              objectStore: () => ({
                get: (k: string) => {
                  pending += 1;
                  const r: Record<string, unknown> = { result: undefined, onsuccess: null, onerror: null };
                  queueMicrotask(() => {
                    r.result = initialMap.get(k);
                    (r.onsuccess as (() => void) | null)?.();
                    pending -= 1;
                    if (!done && pending === 0) { done = true; (tx.oncomplete as (() => void) | null)?.(); }
                  });
                  return r;
                },
                put: (v: LocalResumeDraftRecord) => {
                  if (failReason === "quota") {
                    throw new DOMException("Quota exceeded", "QuotaExceededError");
                  }
                  pending += 1;
                  const r: Record<string, unknown> = { onsuccess: null, onerror: null };
                  queueMicrotask(() => {
                    initialMap.set(v.key, v);
                    (r.onsuccess as (() => void) | null)?.();
                    pending -= 1;
                    if (!done && pending === 0) { done = true; (tx.oncomplete as (() => void) | null)?.(); }
                  });
                  return r;
                },
              }),
            };
            return tx;
          },
        };
        (req.onsuccess as (() => void) | null)?.();
      });
      return req;
    }),
  };
}

describe("Wave 4 — Autosave Error Classification, Retry Backoff, Conflict Diff & IDB Hardening", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("classifies 409 conflict, 401 reauth, retryable 408/429/5xx/network, and permanent 400/403/404/422 accurately", () => {
    expect(classifySaveError(new ApiClientError("Conflict", 409))).toEqual({ kind: "conflict" });
    expect(classifySaveError(new ApiClientError("Expired", 401))).toEqual({ kind: "reauth" });
    expect(classifySaveError(new ApiClientError("Timeout", 408))).toEqual({
      kind: "retryable",
      retryAfterMs: undefined,
    });
    expect(classifySaveError(new ApiClientError("Rate limited", 429, undefined, 4000))).toEqual({
      kind: "retryable",
      retryAfterMs: 4000,
    });
    expect(classifySaveError(new ApiClientError("Server error", 503))).toEqual({
      kind: "retryable",
      retryAfterMs: undefined,
    });
    expect(classifySaveError(new TypeError("Failed to fetch"))).toEqual({ kind: "retryable" });
    for (const status of [400, 403, 404, 422]) {
      expect(classifySaveError(new ApiClientError("Permanent", status))).toEqual({
        kind: "permanent",
      });
    }
  });

  it("computes bounded exponential backoff honoring Retry-After capped at 15s", () => {
    expect(MAX_AUTO_RETRIES).toBe(3);
    expect(computeRetryBackoffMs(1)).toBe(1500);
    expect(computeRetryBackoffMs(2)).toBe(3000);
    expect(computeRetryBackoffMs(3)).toBe(6000);
    expect(computeRetryBackoffMs(10)).toBe(15_000);
    expect(computeRetryBackoffMs(1, 4200)).toBe(4200);
    expect(computeRetryBackoffMs(1, 90_000)).toBe(15_000);
    expect(computeRetryBackoffMs(1, 100)).toBe(500);
  });

  it("builds accurate conflict summaries naming changed areas across title, summary, and sections", () => {
    const local = makeResume(2, "Local Draft Title", "Updated summary locally");
    const server = makeResume(3, "Server Title", "Original server summary");
    const info = buildConflictSummary({
      reason: "offline_stale_base",
      local,
      localRevisionBase: 2,
      localUpdatedAtMs: 1700000000000,
      server,
    });
    expect(info.reason).toBe("offline_stale_base");
    expect(info.localRevisionBase).toBe(2);
    expect(info.serverRevision).toBe(3);
    expect(info.changedAreas).toContain("Resume title");
    expect(info.changedAreas).toContain("Professional summary");
  });

  it("writes schemaVersion v1, rejects malformed/incompatible records, and accepts valid legacy v0 records (W4-T12/T13/T28)", async () => {
    const map = new Map<string, unknown>();
    const sample = makeResume(1, "Valid Title", "Valid summary");
    vi.stubGlobal("window", { indexedDB: makeFakeIdb(map) });

    // Write valid v1 record
    const saved = await saveLocalResumeDraft("w4-user-a", sample.id, {
      baseRevision: 1,
      lastConfirmedRevision: 1,
      localRevision: 4,
      dirty: true,
      payloadHash: "100:abc",
      draft: sample,
    });
    expect(saved).toEqual({ ok: true, reason: "saved" });
    const stored = map.get(`w4-user-a:${sample.id}`) as LocalResumeDraftRecord;
    expect(stored.schemaVersion).toBe(LOCAL_DRAFT_SCHEMA_VERSION);
    expect(stored.localRevision).toBe(4);
    expect(stored.lastConfirmedRevision).toBe(1);

    // Reject unknown future schema version (e.g., 99)
    map.set(`w4-user-a:${sample.id}`, { ...stored, schemaVersion: 99 });
    expect(await readLocalResumeDraft("w4-user-a", sample.id)).toBeNull();

    // Reject corrupt/malformed draft missing tailored_content
    map.set(`w4-user-a:${sample.id}`, { ...stored, schemaVersion: 1, draft: { id: sample.id, title: "bad" } });
    expect(await readLocalResumeDraft("w4-user-a", sample.id)).toBeNull();

    // Accept backward-compatible legacy record without schemaVersion field
    const { schemaVersion: _omit, ...legacy } = stored;
    void _omit;
    map.set(`w4-user-a:${sample.id}`, legacy);
    expect((await readLocalResumeDraft("w4-user-a", sample.id))?.draft.title).toBe("Valid Title");

    // Cross-account isolation: user-b cannot read user-a draft even if key collided
    expect(await readLocalResumeDraft("w4-user-b", sample.id)).toBeNull();

    // Quota exhaustion never resolves ok:true (W4-T13)
    vi.stubGlobal("window", { indexedDB: makeFakeIdb(map, "quota") });
    expect(
      await saveLocalResumeDraft("w4-user-a", sample.id, {
        baseRevision: 1,
        localRevision: 5,
        dirty: true,
        payloadHash: "100:q",
        draft: sample,
      })
    ).toEqual({ ok: false, reason: "quota" });

    // Unavailable IndexedDB never resolves ok:true (W4-T12)
    vi.stubGlobal("window", { indexedDB: makeFakeIdb(map, "unavailable") });
    expect(
      await saveLocalResumeDraft("w4-user-a", sample.id, {
        baseRevision: 1,
        dirty: true,
        payloadHash: "100:u",
        draft: sample,
      })
    ).toEqual({ ok: false, reason: "unavailable" });
  });

  it("distinguishes current vs outdated ATS snapshot cleanly after editing (W4-T29)", () => {
    const resume = makeResume(4, "TypeScript React engineer with 3 years experience.", "TypeScript React engineer with 3 years experience.");
    const snap = computeResumeAnalysis({
      resumeId: resume.id,
      resumeVersion: 4,
      content: resume.tailored_content,
      templateId: "classic",
      spacingMode: "auto",
      jobDescription: resume.job_description,
    });
    const summaryRow: ResumeListItem = {
      id: resume.id,
      user_id: resume.user_id,
      title: resume.title,
      kind: resume.kind,
      revision: 4,
      job_title: resume.job_title,
      template_id: resume.template_id,
      spacing_mode: resume.spacing_mode,
      ats_score_after: 99,
      analysis_snapshot: snap,
      created_at: resume.created_at,
      updated_at: resume.updated_at,
    };
    const current = resolveDashboardCardScoreDisplay(summaryRow);
    expect(current.statusTag).toBe("analyzed");
    expect(current.atsCompatibilityScore).toBe(snap.atsCompatibility.score);

    const outdated = resolveDashboardCardScoreDisplay({ ...summaryRow, revision: 5 });
    expect(outdated.statusTag).toBe("update_needed");
    expect(outdated.atsCompatibilityScore).toBeNull();
  });
});
