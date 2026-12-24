import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const {
  verifyIdTokenMock,
  getFirebaseAdminAuthMock,
  enforceQuotaMock,
  ensureUserProfileMock,
  getSupabaseMock,
} = vi.hoisted(() => {
  const verifyIdTokenMock = vi.fn();
  const getFirebaseAdminAuthMock = vi.fn(() => ({
    verifyIdToken: verifyIdTokenMock,
  }));
  const enforceQuotaMock = vi.fn();
  const ensureUserProfileMock = vi.fn();
  const getSupabaseMock = vi.fn();
  return {
    verifyIdTokenMock,
    getFirebaseAdminAuthMock,
    enforceQuotaMock,
    ensureUserProfileMock,
    getSupabaseMock,
  };
});

vi.mock("firebase-admin/app", () => ({
  cert: vi.fn((v) => v),
  getApps: vi.fn(() => [{}]),
  initializeApp: vi.fn(() => ({})),
}));

vi.mock("firebase-admin/auth", () => ({
  getAuth: getFirebaseAdminAuthMock,
}));

vi.mock("@/lib/security/quota", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/security/quota")>();
  return {
    ...actual,
    enforceQuota: enforceQuotaMock,
  };
});

vi.mock("@/lib/supabase/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/supabase/server")>();
  return {
    ...actual,
    ensureUserProfile: ensureUserProfileMock,
    getSupabaseServerClient: getSupabaseMock,
  };
});

function readSrc(relPath: string): string {
  return readFileSync(path.join(process.cwd(), relPath), "utf8");
}

describe("Performance Engineering V2 — Bundle, Auth, DB & Cache Guarantees", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("isolates @google/genai schemas out of src/lib/ai/schemas.ts into src/lib/ai/gemini-schemas.ts", async () => {
    const schemasSrc = readSrc("src/lib/ai/schemas.ts");
    expect(schemasSrc).not.toMatch(/@google\/genai/);

    const geminiSchemas = await import("@/lib/ai/gemini-schemas");
    expect(geminiSchemas.parsedResumeGeminiSchema).toBeDefined();
    expect(geminiSchemas.tailorResponseGeminiSchema).toBeDefined();
  });

  it("defaults verifyFirebaseIdToken checkRevoked=false for low-latency local verification and preserves explicit checkRevoked=true opt-in", async () => {
    vi.stubEnv("FIREBASE_PROJECT_ID", "demo-project");
    vi.stubEnv("FIREBASE_CLIENT_EMAIL", "demo@demo-project.iam.gserviceaccount.com");
    vi.stubEnv(
      "FIREBASE_PRIVATE_KEY",
      "-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----\\n"
    );

    verifyIdTokenMock.mockResolvedValue({
      uid: "user-1",
      email: "user@example.com",
      name: "User One",
    });

    const { verifyFirebaseIdToken } = await import("@/lib/firebase/admin");
    await verifyFirebaseIdToken("jwt-token-default");
    expect(verifyIdTokenMock).toHaveBeenNthCalledWith(1, "jwt-token-default", false);

    await verifyFirebaseIdToken("jwt-token-strict", { checkRevoked: true });
    expect(verifyIdTokenMock).toHaveBeenNthCalledWith(2, "jwt-token-strict", true);

    const accountSrc = readSrc("src/app/api/account/route.ts");
    expect(accountSrc).toMatch(/checkRevoked:\s*true/);
  });

  it("skips redundant pre-verify auth quota DB hit on valid JWT and runs api_quota + ensureUserProfile in parallel", async () => {
    vi.stubEnv("FIREBASE_PROJECT_ID", "demo-project");
    vi.stubEnv("FIREBASE_CLIENT_EMAIL", "demo@demo-project.iam.gserviceaccount.com");
    vi.stubEnv(
      "FIREBASE_PRIVATE_KEY",
      "-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----\\n"
    );

    verifyIdTokenMock.mockResolvedValue({
      uid: "uid-parallel",
      email: "parallel@example.com",
      name: "Parallel User",
    });

    let resolveQuota!: () => void;
    let profileStartedBeforeQuotaResolved = false;

    enforceQuotaMock.mockImplementation(() => {
      return new Promise<void>((resolve) => {
        resolveQuota = resolve;
      });
    });

    ensureUserProfileMock.mockImplementation(async () => {
      profileStartedBeforeQuotaResolved = true;
      resolveQuota();
      return {
        id: "uid-parallel",
        email: "parallel@example.com",
        full_name: "Parallel User",
        phone: null,
        location: null,
        linkedin_url: null,
        github_url: null,
        portfolio_url: null,
        summary: null,
        languages: [],
        is_guest: false,
        created_at: "2026-01-01T00:00:00.000Z",
        updated_at: "2026-01-01T00:00:00.000Z",
      };
    });

    const { verifyAuthenticatedRequest } = await import("@/lib/auth/verify");
    const req = new Request("http://localhost:3100/api/resumes?view=summary", {
      headers: { Authorization: "Bearer valid-jwt" },
    });

    const result = await verifyAuthenticatedRequest(req, { includeProfile: false });
    expect(result.uid).toBe("uid-parallel");
    expect(profileStartedBeforeQuotaResolved).toBe(true);
    expect(enforceQuotaMock).toHaveBeenCalledTimes(1);
    expect(enforceQuotaMock).toHaveBeenCalledWith(req, "api", { uid: "uid-parallel" });
  });

  it("enforces auth rate limit when bearer token is missing or verification fails", async () => {
    vi.stubEnv("FIREBASE_PROJECT_ID", "demo-project");
    vi.stubEnv("FIREBASE_CLIENT_EMAIL", "demo@demo-project.iam.gserviceaccount.com");
    vi.stubEnv(
      "FIREBASE_PRIVATE_KEY",
      "-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----\\n"
    );

    enforceQuotaMock.mockResolvedValue(undefined);
    verifyIdTokenMock.mockRejectedValue(new Error("Invalid signature"));

    const { verifyAuthenticatedRequest } = await import("@/lib/auth/verify");
    const missingReq = new Request("http://localhost:3100/api/resumes?view=summary");
    await expect(verifyAuthenticatedRequest(missingReq)).rejects.toThrow(/sign in/i);
    expect(enforceQuotaMock).toHaveBeenCalledWith(missingReq, "auth");

    enforceQuotaMock.mockClear();
    const badReq = new Request("http://localhost:3100/api/resumes?view=summary", {
      headers: { Authorization: "Bearer bad-jwt" },
    });
    await expect(verifyAuthenticatedRequest(badReq)).rejects.toThrow(/expired|sign in/i);
    expect(enforceQuotaMock).toHaveBeenCalledWith(badReq, "auth");
  });

  it("propagates ServerTimer through AsyncLocalStorage and omits Server-Timing on Vercel", async () => {
    const perfMod = await import("@/lib/perf/server-timing");
    expect(typeof (perfMod as Record<string, unknown>).runWithServerTimer).toBe("function");
    expect(typeof (perfMod as Record<string, unknown>).getActiveServerTimer).toBe("function");

    const runWithServerTimer = (
      perfMod as unknown as {
        runWithServerTimer: <T>(
          timer: InstanceType<typeof perfMod.ServerTimer>,
          fn: () => Promise<T>
        ) => Promise<T>;
        getActiveServerTimer: () => InstanceType<typeof perfMod.ServerTimer> | undefined;
      }
    ).runWithServerTimer;
    const getActiveServerTimer = (
      perfMod as unknown as {
        getActiveServerTimer: () => InstanceType<typeof perfMod.ServerTimer> | undefined;
      }
    ).getActiveServerTimer;

    const timer = new perfMod.ServerTimer();
    await runWithServerTimer(timer, async () => {
      expect(getActiveServerTimer()).toBe(timer);
      await timer.time("work", async () => "ok");
    });

    vi.stubEnv("ENABLE_SERVER_TIMING", "1");
    vi.stubEnv("VERCEL", "");
    const devHeaders = new Headers();
    timer.applyToHeaders(devHeaders);
    expect(devHeaders.get("Server-Timing")).toContain("work;dur=");

    vi.stubEnv("VERCEL", "1");
    const prodHeaders = new Headers();
    timer.applyToHeaders(prodHeaders);
    expect(prodHeaders.get("Server-Timing")).toBeNull();
  });

  it("loads ?view=summary and embedded resume_publications in a single DB query when PostgREST embeds relation", async () => {
    vi.stubEnv("FIREBASE_PROJECT_ID", "demo-project");
    vi.stubEnv("FIREBASE_CLIENT_EMAIL", "demo@demo-project.iam.gserviceaccount.com");
    vi.stubEnv(
      "FIREBASE_PRIVATE_KEY",
      "-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----\\n"
    );

    verifyIdTokenMock.mockResolvedValue({
      uid: "uid-single-query",
      email: "sq@example.com",
      name: "SQ User",
    });
    enforceQuotaMock.mockResolvedValue(undefined);
    ensureUserProfileMock.mockResolvedValue({
      id: "uid-single-query",
      email: "sq@example.com",
      full_name: "SQ User",
      phone: null,
      location: null,
      linkedin_url: null,
      github_url: null,
      portfolio_url: null,
      summary: null,
      languages: [],
      is_guest: false,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    });

    const returnsMock = vi.fn().mockResolvedValue({
      data: [
        {
          id: "11111111-1111-4111-8111-111111111111",
          user_id: "uid-single-query",
          title: "Single Query Resume",
          kind: "tailored",
          company_name: "SkillBridge",
          role_title: "Engineer",
          template_id: "classic",
          spacing_mode: "auto",
          ats_score_before: 72,
          ats_score_after: 91,
          matched_keywords: ["TypeScript"],
          missing_skills: [],
          revision: 1,
          created_at: "2026-01-01T00:00:00.000Z",
          updated_at: "2026-01-02T00:00:00.000Z",
          full_name: "SQ User",
          contact_email: "sq@example.com",
          contact_phone: null,
          contact_location: null,
          summary_text: "Experienced engineer.",
          first_role_title: "Software Engineer",
          first_role_company: "SkillBridge",
          first_role_bullet: "Cut DB queries in half.",
          skill_group_tags: ["TypeScript", "Postgres"],
          accent_color: "#34D399",
          resume_publications: [
            {
              published: true,
              settings: { mode: "live" },
              updated_at: "2026-01-03T00:00:00.000Z",
            },
          ],
        },
      ],
      error: null,
    });
    const orderMock = vi.fn(() => ({ returns: returnsMock }));
    const eqMock = vi.fn(() => ({ order: orderMock }));
    let selectArg = "";
    const selectResumesMock = vi.fn((cols: string) => {
      selectArg = cols;
      return { eq: eqMock };
    });
    const pubTableCalledMock = vi.fn();

    getSupabaseMock.mockReturnValue({
      from: (table: string) => {
        if (table === "tailored_resumes") return { select: selectResumesMock };
        if (table === "resume_publications") {
          pubTableCalledMock();
          throw new Error("Should not issue separate resume_publications query when embedded");
        }
        throw new Error(`Unexpected table ${table}`);
      },
    });

    const { GET } = await import("@/app/api/resumes/route");
    const response = await GET(
      new Request("http://localhost:3100/api/resumes?view=summary", {
        headers: { Authorization: "Bearer valid-jwt" },
      })
    );

    expect(response.status).toBe(200);
    expect(selectArg).toContain("resume_publications");
    expect(pubTableCalledMock).not.toHaveBeenCalled();

    const body = (await response.json()) as {
      resumes: Array<{ published: boolean; publication_mode: string | null }>;
    };
    expect(body.resumes[0]).toMatchObject({
      published: true,
      publication_mode: "live",
    });
  });

  it("uses initializeAuth + explicit popup resolver in firebase/client, defers Firebase on public routes without auth hint, and removes dashboard card stagger", () => {
    const firebaseClientSrc = readSrc("src/lib/firebase/client.ts");
    expect(firebaseClientSrc).toContain("initializeAuth");
    expect(firebaseClientSrc).toContain("indexedDBLocalPersistence");
    expect(firebaseClientSrc).toContain("browserPopupRedirectResolver");

    const authProviderSrc = readSrc("src/components/auth/AuthProvider.tsx");
    expect(authProviderSrc).not.toMatch(/from\s+["']@\/lib\/firebase\/client["']/);
    expect(authProviderSrc).toContain("readAuthHint");
    expect(authProviderSrc).toMatch(/import\(["']@\/lib\/firebase\/client["']\)/);

    const dashboardSrc = readSrc("src/components/resumes/ResumeDashboard.tsx");
    expect(dashboardSrc).not.toContain("staggerContainer");
    expect(dashboardSrc).not.toContain("cardHoverMotion");
    expect(dashboardSrc).toMatch(/staleTime:\s*2\s*\*\s*60_000/);

    const settingsSrc = readSrc("src/components/settings/AccountSettingsWorkspace.tsx");
    expect(settingsSrc).toMatch(/staleTime:\s*10\s*\*\s*60_000/);
  });
});
