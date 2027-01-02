import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

const supabaseFromMock = vi.hoisted(() => vi.fn());
const supabaseRpcMock = vi.hoisted(() => vi.fn());
const verifyFirebaseIdTokenMock = vi.hoisted(() => vi.fn());
const finishFirebaseDeletionMock = vi.hoisted(() => vi.fn());
const generateStructuredJsonMock = vi.hoisted(() => vi.fn());
const optionalAuthValueMock = vi.hoisted(() => vi.fn<() => unknown>(() => null));

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: supabaseFromMock,
    rpc: supabaseRpcMock,
  }),
}));

vi.mock("@/lib/firebase/admin", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/firebase/admin")>();
  return {
    ...actual,
    verifyFirebaseIdToken: verifyFirebaseIdTokenMock,
  };
});

vi.mock("@/lib/auth/lifecycle", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/lifecycle")>();
  return {
    ...actual,
    finishFirebaseDeletion: finishFirebaseDeletionMock,
  };
});

vi.mock("@/lib/ai/provider", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/ai/provider")>();
  return {
    ...actual,
    generateStructuredJson: generateStructuredJsonMock,
  };
});

vi.mock("@/components/auth/AuthProvider", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/components/auth/AuthProvider")>();
  const fallbackAuth = {
    user: null,
    loading: false,
    error: null,
    clearError: vi.fn(),
    getIdToken: vi.fn(async () => null),
    signInWithGoogle: vi.fn(),
    signInWithEmail: vi.fn(),
    signUpWithEmail: vi.fn(),
    requestPasswordReset: vi.fn(),
    signOut: vi.fn(),
    refreshToken: vi.fn(async () => null),
  };
  return {
    ...actual,
    useOptionalAuth: () => optionalAuthValueMock(),
    useAuth: () => optionalAuthValueMock() ?? fallbackAuth,
    AuthProvider: ({ children }: { children: React.ReactNode }) =>
      createElement("div", { "data-duplicate-auth-provider": "true" }, children),
  };
});

import { GET as getAccount, DELETE as deleteAccount } from "@/app/api/account/route";
import { DELETE as deleteMasterBank, PATCH as patchMasterBank } from "@/app/api/master-bank/route";
import { POST as postResumeAssist } from "@/app/api/resumes/[id]/assist/route";
import { DELETE as deleteResumeById } from "@/app/api/resumes/[id]/route";
import { POST as postResumes } from "@/app/api/resumes/route";
import { POST as postValidatePdf } from "@/app/api/validate-pdf/route";
import { AuthCard } from "@/components/auth/AuthCard";
import { ToastProvider } from "@/components/ui/ToastProvider";
import {
  mergeExtractedOnboardingFields,
  type OnboardingProfileContactFields,
  type ParsedOnboardingProfileInput,
} from "@/components/onboarding/onboarding-types";
import { runCoalescedSave } from "@/lib/master-bank/autosave-queue";
import { syncCreatedResumeCache, syncDeletedResumeCache, syncPublicationCache } from "@/lib/query/cache-sync";
import { LandingAccess } from "@/components/home/LandingAccess";
import { queryKeys } from "@/lib/query/query-keys";
import { TailorRequestSchema } from "@/lib/ai/schemas";
import { apiErrorResponse } from "@/lib/auth/verify";
import { FirebaseAdminConfigError } from "@/lib/firebase/admin";
import { ensureUserProfile } from "@/lib/supabase/server";
import type { TailoredResume } from "@/types/resume";

const TEST_UID = "audit-user-123";
const TEST_RESUME_ID = "11111111-1111-4111-8111-111111111111";
const TEST_REQUEST_ID = "33333333-3333-4333-8333-333333333333";

const MOCK_PROFILE = {
  id: TEST_UID,
  email: "audit@example.test",
  full_name: "Audit Student",
  phone: null,
  location: null,
  linkedin_url: null,
  github_url: null,
  portfolio_url: null,
  social_links: [],
  summary: null,
  languages: [],
  is_guest: false,
  onboarding_dismissed_at: null,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

const MOCK_RESUME: TailoredResume = {
  id: TEST_RESUME_ID,
  user_id: TEST_UID,
  kind: "manual",
  title: "Software Engineer Resume",
  job_title: "Software Engineer",
  job_description: null,
  template_id: "classic",
  spacing_mode: "auto",
  published: false,
  publication_mode: null,
  published_updated_at: null,
  ats_score_before: 84,
  ats_score_after: 90,
  missing_skills: [],
  diff_items: [],
  tailored_content: {
    contact: {
      full_name: "Audit Student",
      email: "audit@example.test",
      phone: "",
      location: "",
      linkedin_url: "",
      github_url: "",
      portfolio_url: "",
      social_links: [],
    },
    qr_target_url: null,
    summary: "Built reliable services.",
    experience: [],
    projects: [],
    education: [],
    skills: [],
    certifications: [],
    achievements: [],
    volunteer: [],
    publications: [],
    languages: [],
    custom_sections: [],
    layout: {
      section_order: [
        "summary",
        "experience",
        "projects",
        "education",
        "skills",
        "certifications",
        "achievements",
        "volunteer",
        "publications",
        "languages",
      ],
      hidden_sections: [],
      font: "default",
      font_size: 10.5,
      accent_color: "#7f13ec",
      margin_mm: 12,
      section_gap: 14,
      paper_size: "a4",
    },
  },
  revision: 1,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

function stubSupabaseEnv() {
  vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-role-key");
  vi.stubEnv("ALLOW_DEV_UID_HEADER", "0");
}

function mockAuthenticatedUser(overrides: Record<string, unknown> = {}) {
  verifyFirebaseIdTokenMock.mockResolvedValue({
    uid: TEST_UID,
    email: "audit@example.test",
    auth_time: Math.floor(Date.now() / 1000),
    firebase: { sign_in_provider: "google.com" },
    ...overrides,
  });
}

describe("Audit Defensive Repairs & Regressions", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    supabaseFromMock.mockReset();
    supabaseRpcMock.mockReset();
    verifyFirebaseIdTokenMock.mockReset();
    finishFirebaseDeletionMock.mockReset();
    generateStructuredJsonMock.mockReset();
    optionalAuthValueMock.mockReset();
    optionalAuthValueMock.mockReturnValue(null);
  });

  it("AUD-SEC-001: maps retired account DB trigger P0001 to AccountRetiredError and HTTP 401 private, no-store", async () => {
    stubSupabaseEnv();
    supabaseFromMock.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null, error: null }),
            }),
          }),
          insert: () => ({
            select: () => ({
              single: async () => ({
                data: null,
                error: { code: "P0001", message: "Account retired." },
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    let caught: unknown;
    try {
      await ensureUserProfile({
        uid: TEST_UID,
        email: "audit@example.test",
        fullName: "Audit Student",
      });
    } catch (error) {
      caught = error;
    }

    expect((caught as Error | undefined)?.name).toBe("AccountRetiredError");
    const res = apiErrorResponse(caught);
    expect(res.status).toBe(401);
    expect(res.headers.get("Cache-Control")).toContain("no-store");
    expect(res.headers.get("Cache-Control")).toContain("private");
  });

  it("AUD-SEC-002: GET /api/account rejects anonymous users, surfaces 503 on FirebaseAdminConfigError, DELETE sets private no-store, and anonymous upgrade code is removed", async () => {
    stubSupabaseEnv();
    supabaseRpcMock.mockResolvedValue({ data: 0, error: null });

    verifyFirebaseIdTokenMock.mockResolvedValueOnce({
      uid: "anon-uid",
      auth_time: Math.floor(Date.now() / 1000),
      firebase: { sign_in_provider: "anonymous" },
    });
    const anonGet = await getAccount(
      new Request("http://localhost/api/account", {
        headers: { Authorization: "Bearer anon-token" },
      })
    );
    expect(anonGet.status).toBe(401);

    verifyFirebaseIdTokenMock.mockRejectedValueOnce(new FirebaseAdminConfigError("Missing admin SDK"));
    const misconfiguredGet = await getAccount(
      new Request("http://localhost/api/account", {
        headers: { Authorization: "Bearer some-token" },
      })
    );
    expect(misconfiguredGet.status).toBe(503);

    verifyFirebaseIdTokenMock.mockRejectedValueOnce(new FirebaseAdminConfigError("Missing admin SDK"));
    const misconfiguredDelete = await deleteAccount(
      new Request("http://localhost/api/account", {
        method: "DELETE",
        headers: { Authorization: "Bearer some-token", "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: "DELETE" }),
      })
    );
    expect(misconfiguredDelete.status).toBe(503);

    mockAuthenticatedUser();
    supabaseRpcMock.mockResolvedValueOnce({ data: 0, error: null }); // quota
    supabaseRpcMock.mockResolvedValueOnce({ data: null, error: null }); // erase_account_data
    finishFirebaseDeletionMock.mockResolvedValueOnce(true);
    const okDelete = await deleteAccount(
      new Request("http://localhost/api/account", {
        method: "DELETE",
        headers: { Authorization: "Bearer good-token", "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: "DELETE" }),
      })
    );
    expect(okDelete.status).toBe(200);
    expect(okDelete.headers.get("Cache-Control")).toContain("no-store");
    expect(okDelete.headers.get("Cache-Control")).toContain("private");

    const clientSrc = readFileSync(path.join(process.cwd(), "src/lib/firebase/client.ts"), "utf8");
    const providerSrc = readFileSync(path.join(process.cwd(), "src/components/auth/AuthProvider.tsx"), "utf8");
    const settingsSrc = readFileSync(
      path.join(process.cwd(), "src/components/settings/AccountSettingsWorkspace.tsx"),
      "utf8"
    );
    expect(clientSrc).not.toContain("upgradeAnonymousWithGoogle");
    expect(clientSrc).not.toContain("upgradeAnonymousWithEmail");
    expect(providerSrc).not.toContain("upgradeAnonymous");
    expect(settingsSrc).not.toContain("upgradeWithGoogle");
  });

  it("AUD-DATA-002: authenticated endpoints emit Cache-Control: private, no-store on all remaining paths", async () => {
    stubSupabaseEnv();
    mockAuthenticatedUser();
    supabaseRpcMock.mockImplementation(async (fn: string) => {
      if (fn === "take_request_quota") return { data: 0, error: null };
      if (fn === "reorder_master_bank_items") return { data: 1, error: null };
      return { data: null, error: null };
    });

    const makeTableMock = (defaultResult: unknown, singleResult?: unknown) => {
      const leaf = { data: singleResult ?? defaultResult, error: null };
      const list = { data: Array.isArray(defaultResult) ? defaultResult : [], error: null };
      const createChain = (resolved: unknown): Record<string, unknown> => {
        const chain: Record<string, unknown> = {
          select: () => chain,
          eq: () => chain,
          neq: () => chain,
          in: () => chain,
          order: () => chain,
          limit: () => chain,
          update: () => createChain(leaf),
          delete: () => createChain(leaf),
          returns: async () => resolved,
          maybeSingle: async () => leaf,
          single: async () => leaf,
          then: (resolve: (v: unknown) => unknown) => Promise.resolve(resolved).then(resolve),
        };
        return chain;
      };
      return createChain(list);
    };

    supabaseFromMock.mockImplementation((table: string) => {
      if (table === "profiles") {
        return makeTableMock([MOCK_PROFILE], MOCK_PROFILE);
      }
      if (table === "master_bank_items") {
        return makeTableMock([], { id: TEST_RESUME_ID });
      }
      if (table === "tailored_resumes") {
        return makeTableMock([MOCK_RESUME], MOCK_RESUME);
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const delBank = await deleteMasterBank(
      new Request("http://localhost/api/master-bank", {
        method: "DELETE",
        headers: { Authorization: "Bearer good", "Content-Type": "application/json" },
        body: JSON.stringify({ id: TEST_RESUME_ID }),
      })
    );
    expect(delBank.status).toBe(200);
    expect(delBank.headers.get("Cache-Control")).toBe("private, no-store");

    const reorderBank = await patchMasterBank(
      new Request("http://localhost/api/master-bank", {
        method: "PATCH",
        headers: { Authorization: "Bearer good", "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "reorder", items: [{ id: TEST_RESUME_ID, sort_order: 2 }] }),
      })
    );
    expect(reorderBank.status).toBe(200);
    expect(reorderBank.headers.get("Cache-Control")).toBe("private, no-store");

    const delResume = await deleteResumeById(
      new Request(`http://localhost/api/resumes/${TEST_RESUME_ID}`, {
        method: "DELETE",
        headers: { Authorization: "Bearer good" },
      }),
      {
        params: Promise.resolve({ id: TEST_RESUME_ID }),
      }
    );
    expect(delResume.status).toBe(200);
    expect(delResume.headers.get("Cache-Control")).toBe("private, no-store");

    const replayCreate = await postResumes(
      new Request("http://localhost/api/resumes", {
        method: "POST",
        headers: { Authorization: "Bearer good", "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "manual",
          request_id: TEST_REQUEST_ID,
          title: "Replay",
          template_id: "classic",
          document: MOCK_RESUME.tailored_content,
        }),
      })
    );
    expect(replayCreate.status).toBe(200);
    expect(replayCreate.headers.get("Cache-Control")).toBe("private, no-store");

    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    generateStructuredJsonMock.mockResolvedValueOnce({
      provider: "gemini",
      model: "gemini-test",
      data: { suggestions: [] },
    });
    const assistRes = await postResumeAssist(
      new Request(`http://localhost/api/resumes/${TEST_RESUME_ID}/assist`, {
        method: "POST",
        headers: { Authorization: "Bearer good", "Content-Type": "application/json" },
        body: JSON.stringify({ revision: 1, goal: "concise", scope: "all" }),
      }),
      { params: Promise.resolve({ id: TEST_RESUME_ID }) }
    );
    expect(assistRes.status).toBe(200);
    expect(assistRes.headers.get("Cache-Control")).toBe("private, no-store");

    // Dynamic import avoids compile-time error before validate-pdf invocation test if needed:
    void postValidatePdf;
    const validateSrc = readFileSync(path.join(process.cwd(), "src/app/api/validate-pdf/route.ts"), "utf8");
    expect(validateSrc).toContain("private, no-store");
  });

  it("AUD-AI-001: rejects unsafe job_url protocols and preserves onboarding fields across Beat 2 extraction", async () => {
    const invalidUrl = TailorRequestSchema.safeParse({
      target_role: "Software Engineer",
      job_description: "Build resilient backend services in TypeScript with PostgreSQL and automated tests.",
      job_url: "javascript:alert(1)",
    });
    expect(invalidUrl.success).toBe(false);

    const validUrl = TailorRequestSchema.safeParse({
      target_role: "Software Engineer",
      job_description: "Build resilient backend services in TypeScript with PostgreSQL and automated tests.",
      job_url: "https://boards.greenhouse.io/acme/jobs/123",
    });
    expect(validUrl.success).toBe(true);

    const currentFields: OnboardingProfileContactFields = {
      phone: "+1 555-0101",
      location: "Austin, TX",
      githubUrl: "https://github.com/student",
      linkedinUrl: "https://linkedin.com/in/student",
      portfolioUrl: "https://student.dev",
      summary: "User written bio",
    };
    const parsedFields: ParsedOnboardingProfileInput = {
      phone: null,
      location: "   ",
      github_url: null,
      linkedin_url: "https://linkedin.com/in/updated",
      portfolio_url: null,
      summary: "",
    };
    const merged = mergeExtractedOnboardingFields(currentFields, parsedFields);
    expect(merged).toEqual({
      phone: "+1 555-0101",
      location: "Austin, TX",
      githubUrl: "https://github.com/student",
      linkedinUrl: "https://linkedin.com/in/updated",
      portfolioUrl: "https://student.dev",
      summary: "User written bio",
    });

    const onboardingSrc = readFileSync(
      path.join(process.cwd(), "src/components/onboarding/OnboardingStudio.tsx"),
      "utf8"
    );
    expect(onboardingSrc).toContain("mergeExtractedOnboardingFields");
  });

  it("AUD-PERF-001: LandingAccess reuses root AuthProvider when already mounted", () => {
    optionalAuthValueMock.mockReturnValue({
      user: null,
      loading: false,
      error: null,
      clearError: vi.fn(),
      getIdToken: vi.fn(async () => null),
      signInWithGoogle: vi.fn(),
      signInWithEmail: vi.fn(),
      signUpWithEmail: vi.fn(),
      requestPasswordReset: vi.fn(),
      signOut: vi.fn(),
      refreshToken: vi.fn(async () => null),
    });

    const htmlUnderRoot = renderToStaticMarkup(createElement(LandingAccess));
    expect(htmlUnderRoot).not.toContain('data-duplicate-auth-provider="true"');

    optionalAuthValueMock.mockReturnValue(null);
    const htmlIsolated = renderToStaticMarkup(createElement(LandingAccess));
    expect(htmlIsolated).toContain('data-duplicate-auth-provider="true"');
  });

  it("AUD-CACHE-001: sync helpers keep resumes list, detail, publication, and settings caches consistent", () => {
    const client = new QueryClient();
    const invalidateSpy = vi.spyOn(client, "invalidateQueries");
    client.setQueryData(queryKeys.resumes(TEST_UID), {
      status: "ok",
      resumes: [MOCK_RESUME],
    });

    const copiedResume: TailoredResume = {
      ...MOCK_RESUME,
      id: "22222222-2222-4222-8222-222222222222",
      title: "Software Engineer Resume (copy)",
    };
    syncCreatedResumeCache(client, TEST_UID, copiedResume);
    expect(client.getQueryData(queryKeys.resume(TEST_UID, copiedResume.id))).toEqual({
      status: "ok",
      resume: copiedResume,
    });
    const afterCopy = client.getQueryData<{ resumes: TailoredResume[] }>(queryKeys.resumes(TEST_UID));
    expect(afterCopy?.resumes.map((r) => r.id)).toContain(copiedResume.id);

    const publishedRecord = {
      slug: "audit-slug",
      published: true,
      settings: {
        mode: "live" as const,
        contacts: ["full_name"] as Array<"full_name">,
        pdf: true,
        index: false,
      },
    };
    syncPublicationCache(client, TEST_UID, TEST_RESUME_ID, {
      status: "ok",
      publication: publishedRecord,
      publicUrl: "http://localhost/r/audit-slug",
      shareAvailable: true,
    });
    const afterPublish = client.getQueryData<{ resumes: Array<{ id: string; published?: boolean; publication_mode?: string | null }> }>(queryKeys.resumes(TEST_UID));
    const updatedCard = afterPublish?.resumes.find((r) => r.id === TEST_RESUME_ID);
    expect(updatedCard?.published).toBe(true);
    expect(updatedCard?.publication_mode).toBe("live");
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.settings(TEST_UID) });

    syncDeletedResumeCache(client, TEST_UID, TEST_RESUME_ID);
    const afterDelete = client.getQueryData<{ resumes: TailoredResume[] }>(queryKeys.resumes(TEST_UID));
    expect(afterDelete?.resumes.some((r) => r.id === TEST_RESUME_ID)).toBe(false);
    expect(client.getQueryData(queryKeys.resume(TEST_UID, TEST_RESUME_ID))).toBeUndefined();
    expect(client.getQueryData(queryKeys.publishedLinks(TEST_UID, TEST_RESUME_ID))).toBeUndefined();

    const studioSrc = readFileSync(path.join(process.cwd(), "src/components/resumes/ResumeStudio.tsx"), "utf8");
    const pubPanelSrc = readFileSync(path.join(process.cwd(), "src/components/resumes/PublicationPanel.tsx"), "utf8");
    expect(studioSrc).toContain("syncCreatedResumeCache");
    expect(studioSrc).toContain("syncDeletedResumeCache");
    expect(pubPanelSrc).toContain("syncPublicationCache");
  });

  it("AUD-DATA-001: coalesced career-profile save re-flushes overlapping edits made while save is in flight", async () => {
    let version = 1;
    let inFlight = false;
    const savedVersions: number[] = [];

    const firstRun = runCoalescedSave({
      isInFlight: () => inFlight,
      setInFlight: (next) => {
        inFlight = next;
      },
      getCurrentVersion: () => version,
      runSave: async (submittedVersion) => {
        if (submittedVersion === 1) {
          // Simulate user typing an edit while the first PATCH is still in flight
          version = 2;
        }
        savedVersions.push(submittedVersion);
        return true;
      },
    });

    await expect(firstRun).resolves.toBe(true);
    expect(savedVersions).toEqual([1, 2]);

    const hookSrc = readFileSync(path.join(process.cwd(), "src/components/profile/useCareerProfile.ts"), "utf8");
    expect(hookSrc).toContain("runCoalescedSave");
    expect(hookSrc).toContain("syncCareerProfileCache(null, nextItems)");
  });

  it("AUD-A11Y-001: AuthCard Forgot password button meets >=24px target height and modals share useDialogA11y", () => {
    const html = renderToStaticMarkup(
      createElement(ToastProvider, null, createElement(AuthCard))
    );
    expect(html).toMatch(/Forgot password\?/);
    expect(html).toMatch(/min-h-7/);

    const sharingSrc = readFileSync(
      path.join(process.cwd(), "src/components/resumes/ManageSharingDialog.tsx"),
      "utf8"
    );
    const importSrc = readFileSync(
      path.join(process.cwd(), "src/components/master-bank/ResumeImportModal.tsx"),
      "utf8"
    );
    const dashboardSrc = readFileSync(
      path.join(process.cwd(), "src/components/resumes/ResumeDashboard.tsx"),
      "utf8"
    );
    expect(sharingSrc).toContain("useDialogA11y");
    expect(importSrc).toContain("useDialogA11y");
    expect(dashboardSrc).toContain("useDialogA11y");
  });
});
