import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyResume } from "@/lib/resume/document";
import { buildConflictCopyPayload } from "@/lib/resume/draft-controller";
import type { TailoredResume } from "@/types/resume";

const verifyMock = vi.hoisted(() => vi.fn());
const fromMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/verify", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/verify")>();
  return {
    ...actual,
    verifyAuthenticatedRequest: verifyMock,
  };
});

vi.mock("@/lib/supabase/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/supabase/server")>();
  return {
    ...actual,
    getSupabaseServerClient: () => ({
      from: fromMock,
    }),
  };
});

import { POST as postResumes } from "@/app/api/resumes/route";

const NOW = "2026-12-24T00:00:00.000Z";
const OWNER_UID = "uid-owner-a";
const FOREIGN_ID = "99999999-9999-4999-8999-999999999999";
const SOURCE_ID = "11111111-1111-4111-8111-111111111111";
const REQ_ID = "33333333-3333-4333-8333-333333333333";

describe("Wave 4.1 Fix 7 — POST /api/resumes backward-compatible tailored copy contract", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  function setupMockDb(sourceRow: { id: string; user_id: string; analysis_source: TailoredResume["analysis_source"] } | null) {
    let insertedRow: Record<string, unknown> | null = null;
    fromMock.mockImplementation((table: string) => {
      if (table !== "tailored_resumes") throw new Error(`Unexpected table ${table}`);
      return {
        select: (cols: string) => {
          const filters: Record<string, unknown> = {};
          const builder = {
            eq: (col: string, val: unknown) => {
              filters[col] = val;
              return builder;
            },
            maybeSingle: async () => {
              if (cols === "*" && filters.client_request_id) {
                return { data: null, error: null };
              }
              if (
                sourceRow &&
                filters.id === sourceRow.id &&
                filters.user_id === sourceRow.user_id
              ) {
                return {
                  data: { id: sourceRow.id, analysis_source: sourceRow.analysis_source },
                  error: null,
                };
              }
              return { data: null, error: null };
            },
          };
          return builder;
        },
        insert: (payload: Record<string, unknown>) => {
          insertedRow = payload;
          return {
            select: () => ({
              single: async () => ({
                data: {
                  ...payload,
                  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
                  revision: 1,
                  published: false,
                  created_at: NOW,
                  updated_at: NOW,
                },
                error: null,
              }),
            }),
          };
        },
      };
    });
    return { getInserted: () => insertedRow };
  }

  it("preserves tailored metadata, loads server-owned analysis_source, strips stale analysis_snapshot, and keeps copy private", async () => {
    verifyMock.mockResolvedValue({
      uid: OWNER_UID,
      profile: { id: OWNER_UID, full_name: "Casey Synthetic" },
    });
    const baseline = {
      ...emptyResume("Casey Synthetic"),
      summary: "Original baseline summary before tailoring.",
    };
    const db = setupMockDb({
      id: SOURCE_ID,
      user_id: OWNER_UID,
      analysis_source: baseline,
    });

    const sourceDraft: TailoredResume = {
      id: SOURCE_ID,
      user_id: "spoofed-client-uid",
      title: "Senior API Engineer — Contoso",
      kind: "tailored",
      revision: 9,
      job_title: "Senior API Engineer",
      job_description: "TypeScript, PostgreSQL, reliability, API design.",
      template_id: "classic",
      spacing_mode: "compact",
      diff_items: [],
      missing_skills: [],
      ats_score_before: 70,
      ats_score_after: 93,
      published: true,
      publication_mode: "live",
      created_at: NOW,
      updated_at: NOW,
      tailored_content: {
        ...emptyResume("Casey Synthetic"),
        summary: "Tailored summary with conflict edits.",
        analysis_snapshot: {
          overall_ats_score: 99,
        } as unknown as TailoredResume["tailored_content"]["analysis_snapshot"],
      },
    };

    const payload = buildConflictCopyPayload(sourceDraft, REQ_ID, "classic");
    const req = new Request("http://localhost/api/resumes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...payload,
        // Spoofed fields must be ignored by the server!
        id: FOREIGN_ID,
        user_id: "attacker-uid",
        published: true,
      }),
    });

    const res = await postResumes(req);
    expect(res.status).toBe(201);
    const json = (await res.json()) as { resume: TailoredResume };
    expect(json.resume.id).not.toBe(SOURCE_ID);
    expect(json.resume.id).not.toBe(FOREIGN_ID);
    expect(json.resume.user_id).toBe(OWNER_UID);
    expect(json.resume.published).toBe(false);
    expect(json.resume.revision).toBe(1);

    const inserted = db.getInserted();
    expect(inserted?.kind).toBe("tailored");
    expect(inserted?.job_title).toBe("Senior API Engineer");
    expect(inserted?.job_description).toBe("TypeScript, PostgreSQL, reliability, API design.");
    expect(inserted?.spacing_mode).toBe("compact");
    expect(inserted?.analysis_source).toEqual(baseline);
    expect(inserted?.user_id).toBe(OWNER_UID);
    // Server recomputes fresh analysis_snapshot instead of accepting stale client snapshot (99)
    const content = inserted?.tailored_content as TailoredResume["tailored_content"];
    expect(content.analysis_snapshot?.resumeVersion).not.toBe(9);
    expect(content.analysis_snapshot?.atsCompatibility?.score).not.toBe(99);
  });

  it("rejects foreign/missing source_resume_id with 404 without inserting a copy", async () => {
    verifyMock.mockResolvedValue({
      uid: OWNER_UID,
      profile: { id: OWNER_UID, full_name: "Casey Synthetic" },
    });
    const db = setupMockDb({
      id: FOREIGN_ID,
      user_id: "uid-someone-else",
      analysis_source: null,
    });

    const req = new Request("http://localhost/api/resumes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "manual",
        request_id: REQ_ID,
        title: "Attempted cross-tenant copy",
        resume_kind: "tailored",
        source_resume_id: FOREIGN_ID,
      }),
    });

    const res = await postResumes(req);
    expect(res.status).toBe(404);
    expect(db.getInserted()).toBeNull();
  });

  it("remains backward-compatible with legacy minimal manual creation payloads", async () => {
    verifyMock.mockResolvedValue({
      uid: OWNER_UID,
      profile: { id: OWNER_UID, full_name: "Casey Synthetic" },
    });
    const db = setupMockDb(null);

    const req = new Request("http://localhost/api/resumes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "manual",
        request_id: REQ_ID,
        title: "Legacy Manual Resume",
      }),
    });

    const res = await postResumes(req);
    expect(res.status).toBe(201);
    const inserted = db.getInserted();
    expect(inserted?.kind).toBe("manual");
    expect(inserted?.job_title).toBeUndefined();
    expect(inserted?.job_description).toBeUndefined();
    expect(inserted?.analysis_source).toBeUndefined();
  });
});
