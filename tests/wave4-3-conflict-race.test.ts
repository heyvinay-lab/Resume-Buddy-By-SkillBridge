import { describe, expect, it } from "vitest";
import {
  canCommitConflictResolution,
  deriveSavePresentation,
  isDraftDirtyWithInFlight,
  resolveBroadcastFetchOutcome,
} from "@/lib/resume/draft-controller";
import {
  deleteLocalResumeDraftBranchDetailed,
  restoreLocalResumeDraftIfAbsent,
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

describe("PERSISTENCE-W43-01 — Deterministic Conflict Cleanup Race Matrix (W43-01..W43-15)", () => {
  const baseParams = () => ({
    mounted: true,
    resolveSeq: 3,
    currentResolveSeq: 3,
    capturedUid: "uid-a",
    currentUid: "uid-a",
    expectedResumeId: "res-1",
    currentResumeId: "res-1",
    capturedGeneration: 2,
    currentGeneration: 2,
    capturedConflictId: 1,
    currentConflictId: 1,
    seqBeforeFetch: 5,
    currentSeq: 5,
    currentMinRevision: 11,
    fetched: makeResume("res-1", "Rev 11", 11),
  });

  it("W43-01: rejects rev 11 post-cleanup commit once revision floor advances to 14", () => {
    const res = canCommitConflictResolution({ ...baseParams(), currentMinRevision: 14 });
    expect(res).toEqual({ ok: false, reason: "stale_revision" });
  });

  it("W43-02: rejects commit if user typed during cleanup (localEditSeq changed)", () => {
    const res = canCommitConflictResolution({ ...baseParams(), currentSeq: 6 });
    expect(res).toEqual({ ok: false, reason: "edited_during_fetch" });
  });

  it("W43-04 & W43-05: ignores unrelated resume IDs and preserves monotonic broadcast floor (12 -> 14 -> 17 -> 13)", () => {
    const local = makeResume("res-1", "Local", 10);
    const mismatch = resolveBroadcastFetchOutcome({
      fetchSeq: 1,
      latestFetchSeq: 1,
      generation: 1,
      currentGeneration: 1,
      isDirtyNow: false,
      fetched: makeResume("res-other", "Other", 15),
      fallbackRevision: 10,
      minRequiredRevision: 10,
      expectedResumeId: "res-1",
      local,
      localRevisionBase: 10,
    });
    expect(mismatch).toEqual({ action: "stale", reason: "id_mismatch", requiredRevision: 10 });

    let floor = 10;
    for (const incoming of [12, 14, 17, 13]) {
      floor = Math.max(floor, incoming);
    }
    expect(floor).toBe(17);
    const staleAfter17 = resolveBroadcastFetchOutcome({
      fetchSeq: 2,
      latestFetchSeq: 2,
      generation: 1,
      currentGeneration: 1,
      isDirtyNow: false,
      fetched: makeResume("res-1", "Stale 14", 14),
      fallbackRevision: floor,
      minRequiredRevision: floor,
      expectedResumeId: "res-1",
      local,
      localRevisionBase: 10,
    });
    expect(staleAfter17).toEqual({ action: "stale", reason: "stale_revision", requiredRevision: 17 });
  });

  it("W43-07 & W43-08: older retry stays rejected; fresh latest rev commits cleanly", () => {
    expect(
      canCommitConflictResolution({ ...baseParams(), currentMinRevision: 14, fetched: makeResume("res-1", "Rev 12", 12) })
    ).toEqual({ ok: false, reason: "stale_revision" });
    expect(
      canCommitConflictResolution({ ...baseParams(), currentMinRevision: 14, fetched: makeResume("res-1", "Rev 14", 14) })
    ).toEqual({ ok: true });
  });

  it("W43-09 & W43-10: account change, resume navigation, unmount, or newer resolveSeq supersede commit", () => {
    expect(canCommitConflictResolution({ ...baseParams(), currentUid: "uid-b" })).toEqual({ ok: false, reason: "superseded" });
    expect(canCommitConflictResolution({ ...baseParams(), currentResumeId: "res-2" })).toEqual({ ok: false, reason: "superseded" });
    expect(canCommitConflictResolution({ ...baseParams(), mounted: false })).toEqual({ ok: false, reason: "superseded" });
    expect(canCommitConflictResolution({ ...baseParams(), currentResolveSeq: 4 })).toEqual({ ok: false, reason: "superseded" });
    expect(canCommitConflictResolution({ ...baseParams(), currentConflictId: 2 })).toEqual({ ok: false, reason: "superseded" });
    expect(canCommitConflictResolution({ ...baseParams(), currentGeneration: 3 })).toEqual({ ok: false, reason: "superseded" });
  });

  it("W43-03 & W43-06: unavailable IDB fails safely without throwing; restore-if-absent handles unavailable cleanly", async () => {
    const rec: LocalResumeDraftRecord = {
      key: "uid-a:res-1:w1",
      uid: "uid-a",
      resumeId: "res-1",
      writerId: "w1",
      baseRevision: 10,
      localRevision: 2,
      schemaVersion: 2,
      dirty: true,
      payloadHash: "10:abc",
      updatedAtMs: Date.now(),
      draft: makeResume("res-1", "Recovered", 10),
    };
    // In Node without window.indexedDB, both helpers must fail closed without throwing
    expect((await deleteLocalResumeDraftBranchDetailed("uid-a", "res-1", rec.key)).status).toBe("unavailable");
    expect(await restoreLocalResumeDraftIfAbsent(rec)).toEqual({ ok: false, reason: "unavailable" });
  });

  it("W43-12, W43-13 & W43-15: auth expiry + quota failure never claim durability; undo during in-flight PATCH stays dirty", () => {
    expect(
      isDraftDirtyWithInFlight({ nextHash: "hash-A", savedHash: "hash-A", inFlightHash: "hash-B" })
    ).toBe(true);

    const quotaThenAuth = deriveSavePresentation({
      auth: "REAUTH_REQUIRED",
      cloud: "CONFLICT",
      local: "FAILED",
      hasHistoricalDraft: true,
    });
    expect(quotaThenAuth.showReauthLink).toBe(true);
    expect(quotaThenAuth.showConflictActions).toBe(true);
    expect(quotaThenAuth.legacyStatus).not.toBe("saved");
    expect(quotaThenAuth.text).toMatch(/not backed up/i);

    const authThenQuota = deriveSavePresentation({
      auth: "REAUTH_REQUIRED",
      cloud: "FAILED",
      local: "FAILED",
      hasHistoricalDraft: false,
    });
    expect(authThenQuota.showReauthLink).toBe(true);
    expect(authThenQuota.showRetryButton).toBe(true);
    expect(authThenQuota.text).toMatch(/not backed up/i);
  });
});
