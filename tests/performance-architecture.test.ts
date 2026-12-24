import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const getSupabaseMock = vi.hoisted(() => vi.fn());
const verifyAuthMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/supabase/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/supabase/server")>();
  return {
    ...actual,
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

import { GET as getResumes } from "@/app/api/resumes/route";
import { ResumeThumbnail } from "@/components/resume/ResumeThumbnail";
import { ApiClientError } from "@/lib/api/client";
import {
  createAppQueryClient,
  queryRetryDelay,
  shouldRetryQuery,
} from "@/lib/query/query-client";
import { queryKeys } from "@/lib/query/query-keys";
import { hashDraftPayload } from "@/lib/resume/local-drafts";

describe("Performance, Caching, Slim Payloads & Thumbnail Architecture", () => {
  afterEach(() => {
    getSupabaseMock.mockReset();
    verifyAuthMock.mockReset();
  });

  it("scopes TanStack Query keys by Firebase UID and defines template keys cleanly", () => {
    expect(queryKeys.profile("u1")).toEqual(["user", "u1", "profile"]);
    expect(queryKeys.careerProfile("u1")).toEqual(["user", "u1", "career-profile"]);
    expect(queryKeys.resumes("u1")).toEqual(["user", "u1", "resumes"]);
    expect(queryKeys.resume("u1", "r1")).toEqual(["user", "u1", "resume", "r1"]);
    expect(queryKeys.publishedLinks("u1", "r1")).toEqual(["user", "u1", "published-links", "r1"]);
    expect(queryKeys.publishedLinks("u1")).toEqual(["user", "u1", "published-links"]);
    expect(queryKeys.settings("u1")).toEqual(["user", "u1", "settings"]);
    expect(queryKeys.onboarding("u1")).toEqual(["user", "u1", "onboarding"]);
    expect(queryKeys.templates("v2")).toEqual(["templates", "v2"]);
    expect(queryKeys.resumes("u1")).not.toEqual(queryKeys.resumes("u2"));
  });

  it("prevents retry storms on 4xx/429 and AbortError, applying bounded backoff on transient 5xx", () => {
    for (const status of [400, 401, 403, 404, 409, 413, 415, 422, 429]) {
      expect(shouldRetryQuery(0, new ApiClientError(`HTTP ${status}`, status))).toBe(false);
    }
    expect(shouldRetryQuery(0, new DOMException("Aborted", "AbortError"))).toBe(false);
    expect(shouldRetryQuery(0, new ApiClientError("Server error", 503))).toBe(true);
    expect(shouldRetryQuery(1, new ApiClientError("Server error", 500))).toBe(true);
    expect(shouldRetryQuery(2, new ApiClientError("Server error", 500))).toBe(false);

    expect(queryRetryDelay(0)).toBe(1000);
    expect(queryRetryDelay(1)).toBe(2000);
    expect(queryRetryDelay(2)).toBe(4000);
    expect(queryRetryDelay(4)).toBe(8000);

    const client = createAppQueryClient();
    const defaults = client.getDefaultOptions();
    expect(defaults.queries?.staleTime).toBe(60_000);
    expect(defaults.queries?.gcTime).toBe(15 * 60_000);
    expect(defaults.queries?.refetchOnWindowFocus).toBe(false);
    expect(defaults.queries?.refetchOnReconnect).toBe(true);
    expect(defaults.mutations?.retry).toBe(false);
  });

  it("hashes resume drafts deterministically for dirty comparison and no-op deduplication", () => {
    const base = {
      title: "Product Manager — Recruit CRM",
      template_id: "classic",
      spacing_mode: "auto",
      tailored_content: { summary: "Built full-stack tools", experience: [] },
      diff_items: [],
    };
    const identicalClone = structuredClone(base);
    expect(hashDraftPayload(base)).toBe(hashDraftPayload(identicalClone));

    const modifiedTitle = { ...base, title: "Senior Product Manager" };
    expect(hashDraftPayload(modifiedTitle)).not.toBe(hashDraftPayload(base));

    const modifiedContent = {
      ...base,
      tailored_content: { summary: "Built AI resume builder", experience: [] },
    };
    expect(hashDraftPayload(modifiedContent)).not.toBe(hashDraftPayload(base));
  });

  it("serves slim ?view=summary payloads without full tailored_content, job_description, or diff_items", async () => {
    verifyAuthMock.mockResolvedValue({
      uid: "user-1",
      email: "user1@example.test",
      profile: { id: "user-1", is_guest: false },
    });

    let selectedResumesColumns = "";
    const returnsMock = vi.fn().mockResolvedValue({
      data: [
        {
          id: "00000000-0000-4000-8000-000000000001",
          user_id: "user-1",
          title: "Backend Engineer — Acme",
          kind: "tailored",
          revision: 3,
          job_title: "Backend Engineer",
          template_id: "classic",
          spacing_mode: "auto",
          ats_score_after: 91,
          created_at: "2026-01-01T00:00:00.000Z",
          updated_at: "2026-01-02T00:00:00.000Z",
          contact_name: "Vinay Kumar",
          contact_location: "Kolkata, India",
          contact_email: "vinay@example.test",
          summary_snippet: "Full-stack engineer shipping production web applications.",
          first_exp_title: "Software Engineer",
          first_exp_company: "SkillBridge",
          first_exp_bullet: "Reduced API response bytes by 91%.",
          first_proj_title: null,
          skill_group_tags: ["TypeScript", "Next.js", "PostgreSQL"],
          accent_color: "#34D399",
        },
      ],
      error: null,
    });
    const orderMock = vi.fn(() => ({ returns: returnsMock }));
    const eqUserMock = vi.fn(() => ({ order: orderMock }));
    const selectResumesMock = vi.fn((cols: string) => {
      selectedResumesColumns = cols;
      return { eq: eqUserMock };
    });

    const pubEqMock = vi.fn().mockResolvedValue({
      data: [
        {
          resume_id: "00000000-0000-4000-8000-000000000001",
          settings: { mode: "live" },
          updated_at: "2026-01-03T00:00:00.000Z",
        },
      ],
      error: null,
    });
    const pubInMock = vi.fn(() => ({ eq: pubEqMock }));
    const selectPubMock = vi.fn(() => ({ in: pubInMock }));

    getSupabaseMock.mockReturnValue({
      from: (table: string) => {
        if (table === "tailored_resumes") return { select: selectResumesMock };
        if (table === "resume_publications") return { select: selectPubMock };
        throw new Error(`Unexpected table: ${table}`);
      },
    });

    const response = await getResumes(
      new Request("http://localhost:3100/api/resumes?view=summary", {
        headers: { Authorization: "Bearer test-token" },
      })
    );

    expect(response.status).toBe(200);
    expect(verifyAuthMock).toHaveBeenCalledWith(expect.any(Request), {
      includeProfile: false,
    });
    expect(selectedResumesColumns).not.toContain("*");
    expect(selectedResumesColumns).not.toContain("job_description");
    expect(selectedResumesColumns).not.toContain("diff_items");

    const body = (await response.json()) as {
      status: string;
      resumes: Array<Record<string, unknown>>;
    };
    expect(body.status).toBe("ok");
    expect(body.resumes).toHaveLength(1);
    const item = body.resumes[0];
    expect(item).not.toHaveProperty("tailored_content");
    expect(item).not.toHaveProperty("job_description");
    expect(item).not.toHaveProperty("diff_items");
    expect(item).not.toHaveProperty("analysis_source");
    expect(item.published).toBe(true);
    expect(item.publication_mode).toBe("live");
    expect(item.preview_snippet).toMatchObject({
      full_name: "Vinay Kumar",
      primary_role: "Software Engineer — SkillBridge",
      primary_bullet: "Reduced API response bytes by 91%.",
      skill_tags: ["TypeScript", "Next.js", "PostgreSQL"],
      accent_color: "#34D399",
    });
  });

  it("renders lightweight CSS thumbnails on dashboard without mounting heavyweight ResumeRenderer A4 DOM", () => {
    const html = renderToStaticMarkup(
      createElement(ResumeThumbnail, {
        templateId: "classic",
        spacingMode: "auto",
        preview: {
          full_name: "Vinay Kumar",
          contact_line: "Kolkata, India · vinay@example.test",
          summary: "Building resilient Next.js software.",
          primary_role: "Software Engineer — SkillBridge",
          primary_bullet: "Eliminated duplicate dashboard refetches.",
          skill_tags: ["TypeScript", "React"],
          accent_color: "#34D399",
        },
      })
    );

    expect(html).toContain("Vinay Kumar");
    expect(html).toContain("Software Engineer — SkillBridge");
    expect(html).toContain("TypeScript");
    expect(html).not.toContain("resume-page-sheet");
    expect(html).not.toContain("resume-content-measure");
  });
});
