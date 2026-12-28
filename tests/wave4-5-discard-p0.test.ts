import { describe, expect, it } from "vitest";
import {
  canCommitConflictResolution,
  isDraftDirtyWithInFlight,
  shouldAutoApplyRecoveredDraft,
} from "@/lib/resume/draft-controller";
import {
  markLocalDraftSnapshotsDiscarded,
  matchesLocalDraftSnapshot,
  type LocalResumeDraftRecord,
} from "@/lib/resume/local-drafts";
import type { TailoredResume } from "@/types/resume";

function makeResume(id: string, title: string, revision: number): TailoredResume {
  const now = "2026-12-28T00:00:00.000Z";
  return {
    id,
    user_id: "uid-a",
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
        full_name: "Alice",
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

function makeRecord(overrides: Partial<LocalResumeDraftRecord> = {}): LocalResumeDraftRecord {
  return {
    key: "uid-a:synthetic-resume-01:writer-A",
    uid: "uid-a",
    resumeId: "synthetic-resume-01",
    writerId: "writer-A",
    baseRevision: 11,
    localRevision: 1,
    schemaVersion: 2,
    dirty: true,
    payloadHash: "100:firsthash",
    updatedAtMs: 1_700_000_000_000,
    draft: makeResume("synthetic-resume-01", "FirstDraft", 11),
    ...overrides,
  };
}

describe("PERSISTENCE-DISCARD-P0 — Deterministic Discard State & Invariant Matrix", () => {
  it("DS-01/DS-06/DS-12: blocks auto-apply when a discarded sibling exists even at matching server revision", () => {
    const decision = shouldAutoApplyRecoveredDraft({
      dirtyBranchCount: 1,
      hasDiscardedSibling: true,
      branchBaseRevision: 11,
      currentServerRevision: 11,
      seqBeforeRead: 0,
      currentSeq: 0,
      generationBeforeRead: 1,
      currentGeneration: 1,
      serverRevAtRead: 11,
    });
    expect(decision).toBe("conflict_ambiguous_discard_history");
  });

  it("DS-22: legitimate single dirty draft with no discarded sibling still auto-applies", () => {
    const decision = shouldAutoApplyRecoveredDraft({
      dirtyBranchCount: 1,
      hasDiscardedSibling: false,
      branchBaseRevision: 11,
      currentServerRevision: 11,
      seqBeforeRead: 0,
      currentSeq: 0,
      generationBeforeRead: 1,
      currentGeneration: 1,
      serverRevAtRead: 11,
    });
    expect(decision).toBe("auto_apply");
  });

  it("DS-09, DS-10, DS-11, DS-13, DS-14 & DS-27: exact snapshot matching protects newer localRevision (even identical text), unrelated writers, other resumes, and other accounts", () => {
    const discardedSnap = {
      expectedWriterId: "writer-A",
      expectedBaseRevision: 11,
      expectedLocalRevision: 1,
      expectedHash: "100:firsthash",
      expectedDiscarded: true,
      maxBaseRevision: 11,
    };

    expect(matchesLocalDraftSnapshot(makeRecord({ dirty: false, discarded: true }), "uid-a", "synthetic-resume-01", discardedSnap)).toBe(true);
    // Same writer, newer localRevision, identical content hash -> NEVER matched!
    expect(matchesLocalDraftSnapshot(makeRecord({ localRevision: 2, dirty: true, discarded: false }), "uid-a", "synthetic-resume-01", discardedSnap)).toBe(false);
    // Same writer, same localRevision, NOT marked discarded -> NEVER matched!
    expect(matchesLocalDraftSnapshot(makeRecord({ localRevision: 1, dirty: true, discarded: false }), "uid-a", "synthetic-resume-01", discardedSnap)).toBe(false);
    // Unrelated writer -> NEVER matched!
    expect(matchesLocalDraftSnapshot(makeRecord({ writerId: "writer-B", dirty: false, discarded: true }), "uid-a", "synthetic-resume-01", discardedSnap)).toBe(false);
    // Different resume -> NEVER matched!
    expect(matchesLocalDraftSnapshot(makeRecord({ resumeId: "synthetic-resume-02", dirty: false, discarded: true }), "uid-a", "synthetic-resume-01", discardedSnap)).toBe(false);
    // Different account -> NEVER matched!
    expect(matchesLocalDraftSnapshot(makeRecord({ uid: "uid-b", dirty: false, discarded: true }), "uid-a", "synthetic-resume-01", discardedSnap)).toBe(false);
  });

  it("DS-05/DS-07/DS-21: markLocalDraftSnapshotsDiscarded fails closed when IndexedDB is unavailable", async () => {
    const res = await markLocalDraftSnapshotsDiscarded(
      "uid-a",
      "synthetic-resume-01",
      [
        {
          key: "uid-a:synthetic-resume-01:writer-A",
          options: {
            expectedWriterId: "writer-A",
            expectedBaseRevision: 11,
            expectedLocalRevision: 1,
            expectedHash: "100:firsthash",
          },
        },
      ],
      11
    );
    expect(res).toEqual({ status: "unavailable", markedKeys: [] });
  });

  it("DS-15, DS-16 & DS-29: rev 11->14, mid-edit, and undo during in-flight PATCH remain protected", () => {
    const base = {
      mounted: true,
      resolveSeq: 1,
      currentResolveSeq: 1,
      capturedUid: "uid-a",
      currentUid: "uid-a",
      expectedResumeId: "synthetic-resume-01",
      currentResumeId: "synthetic-resume-01",
      capturedGeneration: 1,
      currentGeneration: 1,
      capturedConflictId: 1,
      currentConflictId: 1,
      seqBeforeFetch: 2,
      currentSeq: 2,
      currentMinRevision: 14,
      fetched: makeResume("synthetic-resume-01", "Server 11", 11),
    };
    expect(canCommitConflictResolution(base)).toEqual({ ok: false, reason: "stale_revision" });
    expect(canCommitConflictResolution({ ...base, currentMinRevision: 11, currentSeq: 3 })).toEqual({ ok: false, reason: "edited_during_fetch" });
    expect(isDraftDirtyWithInFlight({ nextHash: "A", savedHash: "A", inFlightHash: "B" })).toBe(true);
  });
});
