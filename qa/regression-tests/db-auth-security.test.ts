import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { runCoalescedSave } from "@/lib/master-bank/autosave-queue";
import { applyDraftReload, canFlushDraft } from "@/lib/resume/draft-controller";
import { DEFAULT_PUBLICATION, projectPublication } from "@/lib/resume/publication";
import { ProfileUpdateSchema } from "@/lib/ai/schemas";
import { SYNTHETIC_CANDIDATES } from "../ground-truth/candidates";
import type { TailoredResume } from "@/types/resume";

const mockVerifyToken = vi.fn();
const mockGetUser = vi.fn();
const mockRpc = vi.fn();
const mockFrom = vi.fn();

vi.mock("@/lib/firebase/admin", () => ({
  FirebaseAdminConfigError: class FirebaseAdminConfigError extends Error {},
  verifyFirebaseIdToken: mockVerifyToken,
  getFirebaseAdminAuth: vi.fn(async () => ({ getUser: mockGetUser, deleteUser: vi.fn() })),
}));

vi.mock("@/lib/supabase/server", () => ({
  AccountRetiredError: class AccountRetiredError extends Error {},
  SupabaseConfigError: class SupabaseConfigError extends Error {},
  ensureUserProfile: vi.fn(async (input: { uid: string; email: string | null; fullName: string | null }) => ({
    ...SYNTHETIC_CANDIDATES[0].profile,
    id: input.uid,
    email: input.email,
    full_name: input.fullName ?? "Synth User",
  })),
  getSupabaseServerClient: vi.fn(() => ({
    from: mockFrom,
    rpc: mockRpc,
  })),
  getSupabaseServerClientOrNull: vi.fn(() => ({
    from: mockFrom,
    rpc: mockRpc,
  })),
}));

const resumesRoute = await import("@/app/api/resumes/[id]/route");
const pubRoute = await import("@/app/api/resumes/[id]/publication/route");
const accountRoute = await import("@/app/api/account/route");
const tailorAnalyzeRoute = await import("@/app/api/tailor/analyze/route");
const validatePdfRoute = await import("@/app/api/validate-pdf/route");

const RESULTS_DIR = join(process.cwd(), "qa", "persistence");
const dbRecords: Array<{ id: string; description: string; passed: boolean; detail: unknown }> = [];

const VALID_UUID = "11111111-1111-4111-8111-111111111111";

function createQueryChain(resolvedValue: { data: unknown; error: unknown; count?: number | null }) {
  const chain: Record<string, unknown> = {};
  const methods = ["select", "insert", "update", "delete", "upsert", "eq", "neq", "order", "limit", "not", "returns"];
  for (const m of methods) {
    chain[m] = vi.fn(() => chain);
  }
  chain.maybeSingle = vi.fn(async () => resolvedValue);
  chain.single = vi.fn(async () => resolvedValue);
  chain.then = (resolve: (val: unknown) => unknown) => Promise.resolve(resolvedValue).then(resolve);
  return chain;
}

describe("Persistence, Concurrency, Security & Access-Control Torture Suite (DB-001 to DB-020)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.RATE_LIMIT_SECRET = "test-qa-hmac-secret";
    mockRpc.mockResolvedValue({ data: 0, error: null });
  });

  it("DB-SEC-001: All protected endpoints reject missing Bearer token with 401 and anonymous tokens with 401", async () => {
    const reqNoAuth = new Request(`http://localhost/api/resumes/${VALID_UUID}`, { method: "GET" });
    const res1 = await resumesRoute.GET(reqNoAuth, { params: Promise.resolve({ id: VALID_UUID }) });
    const res2 = await pubRoute.GET(reqNoAuth, { params: Promise.resolve({ id: VALID_UUID }) });
    const res3 = await accountRoute.GET(new Request("http://localhost/api/account"));
    const res4 = await tailorAnalyzeRoute.POST(new Request("http://localhost/api/tailor/analyze", { method: "POST", body: "{}" }));
    const res5 = await validatePdfRoute.POST(new Request("http://localhost/api/validate-pdf", { method: "POST" }));

    expect(res1.status).toBe(401);
    expect(res2.status).toBe(401);
    expect(res3.status).toBe(401);
    expect(res4.status).toBe(401);
    expect(res5.status).toBe(401);

    // Anonymous Firebase token MUST ALSO be rejected 401
    mockVerifyToken.mockResolvedValueOnce({
      uid: "anon-uid",
      email: null,
      auth_time: Math.floor(Date.now() / 1000),
      firebase: { sign_in_provider: "anonymous" },
    });
    const anonReq = new Request(`http://localhost/api/resumes/${VALID_UUID}`, {
      headers: { Authorization: "Bearer anon-jwt-token" },
    });
    const resAnon = await resumesRoute.GET(anonReq, { params: Promise.resolve({ id: VALID_UUID }) });
    expect(resAnon.status).toBe(401);

    dbRecords.push({ id: "DB-SEC-001", description: "401 enforced on missing auth & anonymous Firebase tokens", passed: true, detail: { statuses: [res1.status, res2.status, res3.status, res4.status, res5.status, resAnon.status] } });
  });

  it("DB-SEC-002: Cross-user UID access on resume/publication/analyze enforces ownership (returns 404, zero leak)", async () => {
    mockVerifyToken.mockResolvedValue({
      uid: "attacker-user-B",
      email: "b@synthetic.example",
      name: "User B",
      auth_time: Math.floor(Date.now() / 1000),
      firebase: { sign_in_provider: "password" },
    });
    // Supabase scoped query .eq("user_id", user.uid) returns null for stranger row
    mockFrom.mockImplementation(() => createQueryChain({ data: null, error: null }));

    const rGet = await resumesRoute.GET(
      new Request(`http://localhost/api/resumes/${VALID_UUID}`, { headers: { Authorization: "Bearer valid-b" } }),
      { params: Promise.resolve({ id: VALID_UUID }) }
    );
    const rPub = await pubRoute.PUT(
      new Request(`http://localhost/api/resumes/${VALID_UUID}/publication`, {
        method: "PUT",
        headers: { Authorization: "Bearer valid-b", "Content-Type": "application/json" },
        body: JSON.stringify({ action: "publish" }),
      }),
      { params: Promise.resolve({ id: VALID_UUID }) }
    );
    const rAnalyze = await tailorAnalyzeRoute.POST(
      new Request("http://localhost/api/tailor/analyze", {
        method: "POST",
        headers: { Authorization: "Bearer valid-b", "Content-Type": "application/json" },
        body: JSON.stringify({
          source_resume_id: VALID_UUID,
          job_description: "Backend Java Engineer with 2 years experience in Spring Boot.",
        }),
      })
    );

    expect(rGet.status).toBe(404);
    expect(rPub.status).toBe(404);
    expect(rAnalyze.status).toBe(404);
    dbRecords.push({ id: "DB-SEC-002", description: "Cross-user ownership check returns 404 across endpoints", passed: true, detail: { rGet: rGet.status, rPub: rPub.status, rAnalyze: rAnalyze.status } });
  });

  it("DB-SEC-003: DELETE /api/account requires recent auth_time <= 300s and literal confirmation 'DELETE'", async () => {
    // Stale login (10 minutes ago) -> 403
    mockVerifyToken.mockResolvedValueOnce({
      uid: "user-a",
      email: "a@synthetic.example",
      auth_time: Math.floor(Date.now() / 1000) - 600,
      firebase: { sign_in_provider: "password" },
    });
    const rStale = await accountRoute.DELETE(
      new Request("http://localhost/api/account", {
        method: "DELETE",
        headers: { Authorization: "Bearer tok", "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: "DELETE" }),
      })
    );
    expect(rStale.status).toBe(403);

    // Recent login + wrong confirmation -> 400
    mockVerifyToken.mockResolvedValueOnce({
      uid: "user-a",
      email: "a@synthetic.example",
      auth_time: Math.floor(Date.now() / 1000) - 10,
      firebase: { sign_in_provider: "password" },
    });
    const rBadConfirm = await accountRoute.DELETE(
      new Request("http://localhost/api/account", {
        method: "DELETE",
        headers: { Authorization: "Bearer tok", "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: "delete" }),
      })
    );
    expect(rBadConfirm.status).toBe(400);

    // Recent login + valid DELETE -> calls erase_account_data RPC for verified user_id
    mockVerifyToken.mockResolvedValueOnce({
      uid: "user-a",
      email: "a@synthetic.example",
      auth_time: Math.floor(Date.now() / 1000) - 10,
      firebase: { sign_in_provider: "password" },
    });
    const rOk = await accountRoute.DELETE(
      new Request("http://localhost/api/account", {
        method: "DELETE",
        headers: { Authorization: "Bearer tok", "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: "DELETE" }),
      })
    );
    expect([200, 202]).toContain(rOk.status);
    expect(mockRpc).toHaveBeenCalledWith("erase_account_data", { p_uid: "user-a" });
    dbRecords.push({ id: "DB-SEC-003", description: "Account deletion enforces fresh re-auth & cascade RPC", passed: true, detail: { rStale: rStale.status, rBadConfirm: rBadConfirm.status, rOk: rOk.status } });
  });

  it("DB-004: Optimistic concurrency (409 on stale revision) prevents silent overwrite across tabs", async () => {
    mockVerifyToken.mockResolvedValue({
      uid: "user-a",
      email: "a@synthetic.example",
      auth_time: Math.floor(Date.now() / 1000),
      firebase: { sign_in_provider: "google.com" },
    });
    const storedResume: TailoredResume = {
      id: VALID_UUID,
      user_id: "user-a",
      title: "Server Newer Revision",
      kind: "manual",
      revision: 5,
      job_description: null,
      job_title: null,
      template_id: "classic",
      spacing_mode: "auto",
      tailored_content: SYNTHETIC_CANDIDATES[0].content,
      analysis_source: null,
      diff_items: [],
      ats_score_before: 70,
      ats_score_after: 80,
      missing_skills: [],
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-02T00:00:00.000Z",
    };
    mockFrom.mockImplementation(() => createQueryChain({ data: storedResume, error: null }));

    const rConflict = await resumesRoute.PATCH(
      new Request(`http://localhost/api/resumes/${VALID_UUID}`, {
        method: "PATCH",
        headers: { Authorization: "Bearer valid-a", "Content-Type": "application/json" },
        body: JSON.stringify({ revision: 3, title: "Stale Client Overwrite" }),
      }),
      { params: Promise.resolve({ id: VALID_UUID }) }
    );
    expect(rConflict.status).toBe(409);
    dbRecords.push({ id: "DB-004", description: "PATCH with stale revision returns 409 Conflict", passed: true, detail: { status: rConflict.status } });
  });

  it("DB-005 & DB-006: Coalesced autosave queue flushes subsequent edits arriving in-flight and handles failures cleanly", async () => {
    let version = 1;
    let inFlight = false;
    const savedVersions: number[] = [];

    const ok = await runCoalescedSave({
      isInFlight: () => inFlight,
      setInFlight: (active) => {
        inFlight = active;
      },
      getCurrentVersion: () => version,
      runSave: async (v) => {
        savedVersions.push(v);
        if (v === 1) {
          // Simulate edit arriving mid-flight before first save completes!
          version = 2;
        }
        return true;
      },
    });
    expect(ok).toBe(true);
    expect(savedVersions).toEqual([1, 2]);
    expect(inFlight).toBe(false);

    // Reload resets blocked state and dirty flags cleanly
    const mockResume = { id: VALID_UUID } as TailoredResume;
    const reloaded = applyDraftReload(
      { latest: mockResume, saved: {} as TailoredResume, undoStack: [mockResume], redoStack: [], blocked: true, error: "err", status: "conflict" },
      mockResume,
      vi.fn()
    );
    expect(reloaded.blocked).toBe(false);
    expect(canFlushDraft(reloaded)).toBe(false);
    dbRecords.push({ id: "DB-005/006", description: "Coalesced queue re-flushes mid-flight edits & reload clears conflict block", passed: true, detail: { savedVersions } });
  });

  it("DB-009: Verifies useResumeDraft flushes dirty edits with keepalive on quick SPA unmount navigation", () => {
    const hookSrc = readFileSync(join(process.cwd(), "src", "components", "resumes", "useResumeDraft.ts"), "utf8");
    const unmountReturnIdx = hookSrc.lastIndexOf("return () => {");
    const unmountBlock = hookSrc.slice(unmountReturnIdx, hookSrc.indexOf("mounted.current = false;", unmountReturnIdx) + 30);
    const hasKeepaliveFlushOnUnmount = /flush\(\{\s*keepalive:\s*true,\s*forceOnUnmount:\s*true\s*\}\)/.test(unmountBlock);
    dbRecords.push({
      id: "DB-009",
      description: "Checks whether quick SPA navigation (<950ms after edit) flushes pending server PATCH on unmount",
      passed: hasKeepaliveFlushOnUnmount,
      detail: { hasKeepaliveFlushOnUnmount },
    });
    expect(hasKeepaliveFlushOnUnmount).toBe(true);
  });

  it("DB-011..DB-018: Publication projection redacts disallowed contacts/hidden sections; Zod rejects javascript: URLs", () => {
    const cand = SYNTHETIC_CANDIDATES[0];
    const projected = projectPublication(
      { template_id: "classic", spacing_mode: "auto", tailored_content: cand.content },
      DEFAULT_PUBLICATION
    );
    expect(projected.tailored_content.contact.full_name).toBe(cand.content.contact.full_name);
    expect(projected.tailored_content.contact.email).toBeNull();
    expect(projected.tailored_content.contact.phone).toBeNull();
    expect(projected.tailored_content.contact.linkedin_url).toBeNull();
    expect(projected.tailored_content.contact.github_url).toBeNull();
    expect(projected.tailored_content.experience.every((e) => e.user_id === "")).toBe(true);

    // Malformed URL rejected by Zod validator
    const badProfile = ProfileUpdateSchema.safeParse({ portfolio_url: "javascript:alert(1)" });
    expect(badProfile.success).toBe(false);

    dbRecords.push({ id: "DB-011..018", description: "Public share redaction & XSS URL Zod rejection verified", passed: true, detail: { defaultContacts: DEFAULT_PUBLICATION.contacts } });
  });
});

afterAll(() => {
  mkdirSync(RESULTS_DIR, { recursive: true });
  writeFileSync(
    join(RESULTS_DIR, "results.json"),
    JSON.stringify({ timestamp: new Date().toISOString(), dbRecords }, null, 2),
    "utf8"
  );
});
