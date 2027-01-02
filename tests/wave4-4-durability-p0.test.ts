import { describe, expect, it } from "vitest";
import {
  canCommitConflictResolution,
  deriveSavePresentation,
  isDraftDirtyWithInFlight,
} from "@/lib/resume/draft-controller";
import {
  matchesLocalDraftSnapshot,
  readLocalResumeDraftBranchesDetailed,
  type LocalResumeDraftRecord,
} from "@/lib/resume/local-drafts";
import type { TailoredResume } from "@/types/resume";

function makeResume(id: string, title: string, revision: number): TailoredResume {
  const now = "2026-12-28T00:00:00.000Z";
  return {
    id,
    user_id: "uid-dr",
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
        full_name: "Test User",
        email: "test@example.test",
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

function makeRecord(overrides: Partial<LocalResumeDraftRecord> = {}): LocalResumeDraftRecord {
  return {
    key: "uid-dr:res-1:w1",
    uid: "uid-dr",
    resumeId: "res-1",
    writerId: "w1",
    baseRevision: 10,
    localRevision: 2,
    schemaVersion: 2,
    dirty: true,
    payloadHash: "100:samehash",
    updatedAtMs: Date.now(),
    draft: makeResume("res-1", "Draft Title", 10),
    ...overrides,
  };
}

describe("P0-B (PERSISTENCE-DURABILITY-P0) — Unit Invariants (DR-P0-02..24)", () => {
  it("DR-P0-05: readLocalResumeDraftBranchesDetailed reports unavailable distinctly from empty ok", async () => {
    const res = await readLocalResumeDraftBranchesDetailed("uid-dr", "res-1");
    expect(res.status).toBe("unavailable");
    expect(res.branches).toEqual([]);
  });

  it("DR-P0-08 & DR-P0-18: matchesLocalDraftSnapshot rejects modified writer, different user/resume, and identical content with higher localRevision", () => {
    const snap = {
      expectedWriterId: "w1",
      expectedBaseRevision: 10,
      expectedLocalRevision: 2,
      expectedHash: "100:samehash",
      maxBaseRevision: 11,
    };
    expect(matchesLocalDraftSnapshot(makeRecord(), "uid-dr", "res-1", snap)).toBe(true);
    // Identical content hash, higher localRevision -> MUST NOT match (survives obsolete cleanup!)
    expect(
      matchesLocalDraftSnapshot(makeRecord({ localRevision: 3 }), "uid-dr", "res-1", snap)
    ).toBe(false);
    // Different writer
    expect(
      matchesLocalDraftSnapshot(makeRecord({ writerId: "w2" }), "uid-dr", "res-1", snap)
    ).toBe(false);
    // Different user
    expect(matchesLocalDraftSnapshot(makeRecord(), "uid-other", "res-1", snap)).toBe(false);
    // Different resume
    expect(matchesLocalDraftSnapshot(makeRecord(), "uid-dr", "res-other", snap)).toBe(false);
    // Newer baseRevision
    expect(
      matchesLocalDraftSnapshot(makeRecord({ baseRevision: 12 }), "uid-dr", "res-1", snap)
    ).toBe(false);
  });

  it("DR-P0-19: legacy schema v0/v1 records remain matched safely without losing localRevision=0 semantics", () => {
    const legacy = makeRecord({ schemaVersion: undefined, writerId: undefined, localRevision: undefined });
    expect(
      matchesLocalDraftSnapshot(legacy, "uid-dr", "res-1", {
        expectedWriterId: undefined,
        expectedBaseRevision: 10,
        expectedLocalRevision: 0,
        expectedHash: "100:samehash",
      })
    ).toBe(true);
    expect(
      matchesLocalDraftSnapshot(
        makeRecord({ schemaVersion: 1, localRevision: 1 }),
        "uid-dr",
        "res-1",
        {
          expectedWriterId: "w1",
          expectedBaseRevision: 10,
          expectedLocalRevision: 0,
          expectedHash: "100:samehash",
        }
      )
    ).toBe(false);
  });

  it("DR-P0-20: undo A -> B -> A while PATCH B is in flight stays dirty", () => {
    expect(
      isDraftDirtyWithInFlight({
        nextHash: "hash-A",
        savedHash: "hash-A",
        inFlightHash: "hash-B",
      })
    ).toBe(true);
  });

  it("DR-P0-21, DR-P0-22 & DR-P0-04: deriveSavePresentation never lies about durability or cleanup success", () => {
    // Memory-only (no historical draft, storage failed)
    const memoryOnly = deriveSavePresentation({
      auth: "AUTHENTICATED",
      cloud: "DIRTY",
      local: "FAILED",
      hasHistoricalDraft: false,
    });
    expect(memoryOnly.text).toContain("only in this tab");
    expect(memoryOnly.text).toContain("not backed up");
    expect(memoryOnly.text).not.toContain("Saved on this device");
    expect(memoryOnly.showRetryButton).toBe(true);

    // Earlier durable draft exists, newer edits failed
    const earlierExists = deriveSavePresentation({
      auth: "AUTHENTICATED",
      cloud: "DIRTY",
      local: "FAILED",
      hasHistoricalDraft: true,
    });
    expect(earlierExists.text).toContain("A previous draft is available.");
    expect(earlierExists.text).toContain("not backed up");

    // Post-commit cleanup failed while cloud is CLEAN -> NEVER shows "All changes saved"
    const cleanupFailed = deriveSavePresentation({
      auth: "AUTHENTICATED",
      cloud: "CLEAN",
      local: "FAILED",
      hasHistoricalDraft: true,
    });
    expect(cleanupFailed.text).not.toBe("All changes saved");
    expect(cleanupFailed.tone).toBe("warn");
    expect(cleanupFailed.showRetryButton).toBe(true);

    // Auth expiry + storage failed preserves sign-in and retry actions
    const reauthFailed = deriveSavePresentation({
      auth: "REAUTH_REQUIRED",
      cloud: "CONFLICT",
      local: "UNAVAILABLE",
      hasHistoricalDraft: false,
    });
    expect(reauthFailed.showReauthLink).toBe(true);
    expect(reauthFailed.showRetryButton).toBe(true);
    expect(reauthFailed.text).toMatch(/not backed up/i);
  });

  it("DR-P0-12 & DR-P0-13: scope/account/resume changes supersede conflict commits", () => {
    const base = {
      mounted: true,
      resolveSeq: 1,
      currentResolveSeq: 1,
      capturedUid: "uid-dr",
      currentUid: "uid-dr",
      expectedResumeId: "res-1",
      currentResumeId: "res-1",
      capturedGeneration: 1,
      currentGeneration: 1,
      capturedConflictId: 1,
      currentConflictId: 1,
      seqBeforeFetch: 4,
      currentSeq: 4,
      currentMinRevision: 11,
      fetched: makeResume("res-1", "Server 11", 11),
    };
    expect(canCommitConflictResolution(base)).toEqual({ ok: true });
    expect(canCommitConflictResolution({ ...base, currentUid: "uid-2" })).toEqual({ ok: false, reason: "superseded" });
    expect(canCommitConflictResolution({ ...base, currentResumeId: "res-2" })).toEqual({ ok: false, reason: "superseded" });
  });
});
