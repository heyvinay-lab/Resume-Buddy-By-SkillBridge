import { readFileSync } from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const getSupabaseOrNullMock = vi.hoisted(() => vi.fn());
const getSupabaseMock = vi.hoisted(() => vi.fn());
const verifyAuthMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/supabase/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/supabase/server")>();
  return {
    ...actual,
    getSupabaseServerClientOrNull: getSupabaseOrNullMock,
    getSupabaseServerClient: getSupabaseMock,
  };
});

vi.mock("@/lib/auth/verify", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/verify")>();
  return {
    ...actual,
    verifyAuthenticatedRequest: verifyAuthMock,
  };
});

import sitemap from "@/app/sitemap";
import nextConfig from "../next.config";
import { GET as getHealth } from "@/app/api/health/route";
import { DELETE as deleteMasterBank, GET as getMasterBank, PATCH as patchMasterBank } from "@/app/api/master-bank/route";
import { GET as getResumeById } from "@/app/api/resumes/[id]/route";
import { handleResumeIngestionRequest } from "@/lib/resume/ingest-handler";
import { proxy } from "@/proxy";
import { ProfileUpdateSchema } from "@/lib/ai/schemas";
import { apiErrorResponse } from "@/lib/auth/verify";
import { formatLinkLabel, safeResumeUrl } from "@/lib/resume/links";
import { enforceQuota, QuotaError } from "@/lib/security/quota";
import { withSpacingModeFallback } from "@/lib/supabase/spacing-fallback";

describe("/api/health Keep-Alive, Proxy Headers, URL Safety & Quotas", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    getSupabaseOrNullMock.mockReset();
    getSupabaseMock.mockReset();
    verifyAuthMock.mockReset();
  });

  it("allows public /api/health ping when HEALTH_CHECK_SECRET is unset and pings Supabase via RPC or upsert fallback", async () => {
    vi.stubEnv("HEALTH_CHECK_SECRET", "");

    const rpcMock = vi.fn().mockResolvedValueOnce({ error: null });
    getSupabaseOrNullMock.mockReturnValue({ rpc: rpcMock });

    const okRes = await getHealth(new Request("http://localhost/api/health"));
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("cache-control")).toContain("no-store");
    expect(await okRes.json()).toMatchObject({
      status: "ok",
      ok: true,
      supabase: "connected",
    });
    expect(rpcMock).toHaveBeenCalledWith("record_health_ping");

    // Fallback to health_checks upsert if record_health_ping RPC is missing
    const maybeSingleMock = vi.fn().mockResolvedValueOnce({ data: null, error: null });
    const eqMock = vi.fn(() => ({ maybeSingle: maybeSingleMock }));
    const selectMock = vi.fn(() => ({ eq: eqMock }));
    const upsertMock = vi.fn().mockResolvedValueOnce({ error: null });
    const fromMock = vi.fn(() => ({ select: selectMock, upsert: upsertMock }));
    const failingRpc = vi.fn().mockResolvedValueOnce({
      error: { message: "function public.record_health_ping() does not exist" },
    });

    getSupabaseOrNullMock.mockReturnValue({ rpc: failingRpc, from: fromMock });
    const fallbackRes = await getHealth(new Request("http://localhost/api/health"));
    expect(fallbackRes.status).toBe(200);
    expect(upsertMock).toHaveBeenCalledWith(
      expect.objectContaining({ id: "keepalive", ping_count: 1 }),
      { onConflict: "id" }
    );
  });

  it("enforces constant-time credential verification when HEALTH_CHECK_SECRET is set", async () => {
    vi.stubEnv("HEALTH_CHECK_SECRET", "super-secret-health-token");
    const rpcMock = vi.fn().mockResolvedValue({ error: null });
    getSupabaseOrNullMock.mockReturnValue({ rpc: rpcMock });

    const missingRes = await getHealth(new Request("http://localhost/api/health"));
    expect(missingRes.status).toBe(401);

    const wrongRes = await getHealth(
      new Request("http://localhost/api/health", {
        headers: { "x-health-secret": "wrong-token" },
      })
    );
    expect(wrongRes.status).toBe(401);

    const headerRes = await getHealth(
      new Request("http://localhost/api/health", {
        headers: { "x-health-secret": "super-secret-health-token" },
      })
    );
    expect(headerRes.status).toBe(200);

    const bearerRes = await getHealth(
      new Request("http://localhost/api/health", {
        headers: { authorization: "Bearer super-secret-health-token" },
      })
    );
    expect(bearerRes.status).toBe(200);
  });

  it("emits X-Robots-Tag: noindex, nofollow on private workspace routes and unindexed shared links", async () => {
    getSupabaseOrNullMock.mockReturnValue(null);
    const dashboardRes = await proxy(new NextRequest("http://localhost/dashboard"));
    expect(dashboardRes.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");

    const slug = "A".repeat(32);
    const noIndexDb = {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: { published: true, settings: { mode: "fixed", contacts: ["full_name"], pdf: false, index: false } },
              error: null,
            }),
          }),
        }),
      }),
    };
    getSupabaseOrNullMock.mockReturnValue(noIndexDb);
    const hiddenRes = await proxy(new NextRequest(`http://localhost/r/${slug}`));
    expect(hiddenRes.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");

    const indexedDb = {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: { published: true, settings: { mode: "fixed", contacts: ["full_name"], pdf: false, index: true } },
              error: null,
            }),
          }),
        }),
      }),
    };
    getSupabaseOrNullMock.mockReturnValue(indexedDb);
    const publicIndexedRes = await proxy(new NextRequest(`http://localhost/r/${slug}`));
    expect(publicIndexedRes.headers.get("X-Robots-Tag")).toBeNull();
  });

  it("sanitizes external and social links against XSS while permitting https, http, and clean mailto", () => {
    expect(safeResumeUrl("javascript:alert(1)")).toBeUndefined();
    expect(safeResumeUrl("data:text/html,<script>alert(1)</script>")).toBeUndefined();
    expect(safeResumeUrl("mailto:user@example.com?subject=hi")).toBeUndefined();
    expect(safeResumeUrl("mailto:alex@example.com")).toBe("mailto:alex@example.com");
    expect(safeResumeUrl("https://github.com/example")).toBe("https://github.com/example");
    expect(formatLinkLabel("mailto:alex@example.com")).toBe("alex@example.com");
    expect(formatLinkLabel("https://www.example.com/")).toBe("example.com");

    expect(() =>
      ProfileUpdateSchema.parse({
        social_links: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            label: "XSS",
            url: "javascript:alert(1)",
          },
        ],
      })
    ).toThrow();
  });

  it("enforces member AI quotas and emits 429 with Retry-After", async () => {
    vi.stubEnv("RATE_LIMIT_SECRET", "unit-test-hmac-secret");
    const rpcMock = vi
      .fn()
      .mockResolvedValueOnce({ data: 0, error: null })
      .mockResolvedValueOnce({ data: 120, error: null });
    getSupabaseMock.mockReturnValue({ rpc: rpcMock });

    await enforceQuota(new Request("http://localhost/api/tailor"), "ai", {
      uid: "member-1",
    });
    expect(rpcMock).toHaveBeenCalledWith("take_request_quota", {
      p_keys: [expect.any(String)],
      p_limits: [20],
      p_seconds: 86400,
    });

    await expect(
      enforceQuota(new Request("http://localhost/api/tailor"), "ai", {
        uid: "member-1",
      })
    ).rejects.toBeInstanceOf(QuotaError);

    const quotaRes = apiErrorResponse(new QuotaError(90));
    expect(quotaRes.status).toBe(429);
    expect(quotaRes.headers.get("Retry-After")).toBe("90");
  });

  it("configures Supabase keepalive workflow with minimal permissions, resilient curl retries, and optional secret", () => {
    const workflow = readFileSync(
      path.join(process.cwd(), ".github/workflows/supabase-keepalive.yml"),
      "utf8"
    );
    expect(workflow).toContain("permissions: {}");
    expect(workflow).toContain("--retry 3");
    expect(workflow).toContain("--retry-delay 5");
    expect(workflow).toContain("--max-time 25");
    expect(workflow).toContain("--location");
    expect(workflow).toContain('if [ -n "$HEALTH_CHECK_SECRET" ]');
  });

  it("falls back cleanly from auto to standard spacing_mode when migration 002 constraint rejects auto", async () => {
    const mutate = vi
      .fn()
      .mockResolvedValueOnce({
        data: null,
        error: {
          code: "23514",
          message: 'new row for relation "tailored_resumes" violates check constraint "tailored_resumes_spacing_mode_check"',
        },
      })
      .mockResolvedValueOnce({
        data: { id: "resume-1", spacing_mode: "standard" },
        error: null,
      });

    const result = await withSpacingModeFallback("auto", mutate);
    expect(result.fellBack).toBe(true);
    expect(result.error).toBeNull();
    expect(result.data).toMatchObject({ id: "resume-1", spacing_mode: "standard" });
    expect(mutate).toHaveBeenNthCalledWith(1, "auto");
    expect(mutate).toHaveBeenNthCalledWith(2, "standard");
  });

  it("emits Cache-Control: private, no-store on single-resume and career-profile PII endpoints and bounds DELETE body", async () => {
    const profile = {
      id: "uid-1",
      email: "user@example.test",
      full_name: "Alex",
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
    verifyAuthMock.mockResolvedValue({ uid: "uid-1", email: "user@example.test", profile });

    const resumeChain = {
      select: () => ({
        eq: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: { id: "11111111-1111-4111-8111-111111111111", user_id: "uid-1" },
              error: null,
            }),
          }),
        }),
      }),
    };
    const masterChain = {
      select: () => ({
        eq: () => ({
          order: () => ({
            order: () => ({
              order: () => ({
                returns: async () => ({ data: [], error: null }),
              }),
            }),
          }),
        }),
      }),
    };
    getSupabaseMock.mockImplementation(() => ({
      from: (table: string) => (table === "tailored_resumes" ? resumeChain : masterChain),
    }));

    const resumeRes = await getResumeById(new Request("http://localhost/api/resumes/11111111-1111-4111-8111-111111111111"), {
      params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }),
    });
    expect(resumeRes.status).toBe(200);
    expect(resumeRes.headers.get("Cache-Control")).toContain("no-store");
    expect(resumeRes.headers.get("Cache-Control")).toContain("private");

    const bankRes = await getMasterBank(new Request("http://localhost/api/master-bank"));
    expect(bankRes.status).toBe(200);
    expect(bankRes.headers.get("Cache-Control")).toContain("no-store");
    expect(bankRes.headers.get("Cache-Control")).toContain("private");

    const hugePayload = JSON.stringify({ id: "11111111-1111-4111-8111-111111111111", pad: "x".repeat(1_050_000) });
    const delRes = await deleteMasterBank(
      new Request("http://localhost/api/master-bank", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: hugePayload,
      })
    );
    expect(delRes.status).toBe(413);
  });

  it("hardens production CSP directives and excludes secret/artifact paths in .vercelignore", async () => {
    const vercelIgnore = readFileSync(path.join(process.cwd(), ".vercelignore"), "utf8");
    expect(vercelIgnore).toContain(".env.*");
    expect(vercelIgnore).toContain("skillbridge-*-firebase-adminsdk-*.json");
    expect(vercelIgnore).toContain("docs/audit/evidence");

    const rules = (await nextConfig.headers?.()) ?? [];
    const rootRule = rules.find((rule) => rule.source === "/:path*");
    const csp = rootRule?.headers.find((h) => h.key === "Content-Security-Policy")?.value ?? "";
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("script-src");

    const entries = await sitemap();
    expect(entries.some((e) => e.url.endsWith("/contact"))).toBe(true);
  });

  it("extracts leading IP from comma-separated x-vercel-forwarded-for and sets private no-store on PII mutations", async () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("RATE_LIMIT_SECRET", "unit-test-hmac-secret");
    const rpcMock = vi.fn().mockResolvedValueOnce({ data: 0, error: null });
    getSupabaseMock.mockReturnValue({ rpc: rpcMock });

    await enforceQuota(
      new Request("http://localhost/r/some-slug", {
        headers: { "x-vercel-forwarded-for": "203.0.113.42, 10.0.0.9" },
      }),
      "public"
    );
    expect(rpcMock).toHaveBeenCalledWith("take_request_quota", {
      p_keys: [expect.any(String)],
      p_limits: [120],
      p_seconds: 60,
    });

    const profile = {
      id: "uid-1",
      email: "user@example.test",
      full_name: "Alex",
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
    verifyAuthMock.mockResolvedValue({ uid: "uid-1", email: "user@example.test", profile });

    const patchRes = await patchMasterBank(
      new Request("http://localhost/api/master-bank", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "profile", profile: {} }),
      })
    );
    expect(patchRes.status).toBe(200);
    expect(patchRes.headers.get("Cache-Control")).toContain("no-store");
    expect(patchRes.headers.get("Cache-Control")).toContain("private");

    const ingestRes = await handleResumeIngestionRequest(
      new Request("http://localhost/api/ingest-resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          raw_text: "Alex Example — Built scalable Node.js and PostgreSQL services across microservices teams with TypeScript.",
          auto_save: false,
        }),
      }),
      {
        authenticate: async () => ({
          uid: "uid-1",
          email: "user@example.test",
          name: "Alex Example",
          profile,
        }),
        generateDraft: async () => ({
          provider: "gemini",
          model: "gemini-test",
          data: {
            profile: {
              full_name: "Alex Example",
              email: "user@example.test",
              phone: null,
              location: null,
              linkedin_url: null,
              github_url: null,
              portfolio_url: null,
              summary: "Built scalable Node.js services.",
              languages: [],
            },
            items: [],
          },
        }),
      }
    );
    expect(ingestRes.status).toBe(200);
    expect(ingestRes.headers.get("Cache-Control")).toContain("no-store");
    expect(ingestRes.headers.get("Cache-Control")).toContain("private");
  });
});
