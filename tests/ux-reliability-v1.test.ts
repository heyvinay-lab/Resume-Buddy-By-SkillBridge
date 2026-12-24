import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/resumes/resume-1",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
  }),
}));

vi.mock("@/lib/firebase/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/firebase/client")>();
  return {
    ...actual,
    getIdToken: vi.fn().mockResolvedValue("mock-token"),
  };
});

import { AuthProvider } from "@/components/auth/AuthProvider";
import { CommandPaletteDialog } from "@/components/navigation/CommandPaletteDialog";
import {
  profileToDraft,
  validatePhoneField,
  validateProfileDraft,
  validateResumeTitle,
} from "@/components/profile/profile-sections";
import { PublishedLinksSettings } from "@/components/settings/PublishedLinksSettings";
import {
  ResumeCardSkeleton,
  sortDashboardResumes,
} from "@/components/resumes/ResumeDashboard";
import { PreviewOverflowAlert } from "@/components/preview/PreviewStatusFeedback";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { CAREER_STAGES } from "@/features/onboarding/data/careerStages";
import { getAdaptiveSectionOrder } from "@/features/onboarding/data/sectionRules";
import { getSuggestedSkills } from "@/features/onboarding/data/skills";
import { createEmptyOnboardingDraft } from "@/features/onboarding/schemas/onboardingSchema";
import { validateContactFields } from "@/features/onboarding/services/onboardingValidation";
import { ApiClientError, apiFetch } from "@/lib/api/client";
import {
  MasterBankItemInputSchema,
  OnboardingAssistRequestSchema,
} from "@/lib/ai/schemas";
import {
  hashProfileDraftPayload,
  isQuotaExceededError,
} from "@/lib/master-bank/local-profile-drafts";
import { shouldAcceptResumeRevision } from "@/lib/query/cache-sync";
import { emptyResume } from "@/lib/resume/document";
import type { Profile, TailoredResume } from "@/types/resume";

function WithProviders({ children }: { children: ReactNode }) {
  return createElement(
    ThemeProvider,
    null,
    createElement(ToastProvider, null, createElement(AuthProvider, null, children))
  );
}

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: "user-ux-1",
    email: "alex@example.test",
    full_name: "Alex Morgan",
    phone: "+1 555-234-5678",
    location: "Austin, TX",
    linkedin_url: null,
    github_url: null,
    portfolio_url: null,
    social_links: [],
    summary: "Product engineer focused on reliability.",
    languages: [],
    is_guest: false,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function makeResume(overrides: Partial<TailoredResume> = {}): TailoredResume {
  return {
    id: "00000000-0000-4000-8000-000000000010",
    user_id: "user-ux-1",
    title: "Sample Resume",
    kind: "tailored",
    job_title: "Product Engineer",
    job_description: "",
    template_id: "classic",
    spacing_mode: "auto",
    tailored_content: emptyResume("Alex Morgan"),
    analysis_source: null,
    diff_items: [],
    ats_score_before: null,
    ats_score_after: 85,
    missing_skills: [],
    published: false,
    revision: 2,
    created_at: "2026-01-05T00:00:00.000Z",
    updated_at: "2026-01-10T00:00:00.000Z",
    ...overrides,
  };
}

describe("UX Reliability V1 — Validation, Recovery, Adaptive Onboarding & SaaS Controls", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("validates phone numbers and resume titles accurately without rejecting valid international formats", () => {
    expect(validatePhoneField("")).toBeNull();
    expect(validatePhoneField("+1 202-555-0142")).toBeNull();
    expect(validatePhoneField("+91 62040 78366")).toBeNull();
    expect(validatePhoneField("(555) 234-5678")).toBeNull();
    expect(validatePhoneField("12")).toMatch(/7–15 digits/);
    expect(validatePhoneField("not-a-phone")).toMatch(/valid phone/);

    expect(validateResumeTitle("Frontend Engineer")).toBeNull();
    expect(validateResumeTitle("   ")).toMatch(/cannot be blank/);
    expect(validateResumeTitle("A".repeat(121))).toMatch(/120 characters/);

    const badDraft = profileToDraft(makeProfile({ phone: "abc" }));
    const res = validateProfileDraft(badDraft);
    expect(res.phoneError).toMatch(/valid phone/);
    expect(res.hasErrors).toBe(true);

    const onboardingDraft = createEmptyOnboardingDraft("user-ux-1");
    onboardingDraft.personalInformation.full_name = "Alex Morgan";
    onboardingDraft.personalInformation.phone = "123";
    expect(validateContactFields(onboardingDraft.personalInformation).phone).toMatch(/7–15 digits/);
  });

  it("supports freelancer adaptive onboarding stage across rules, skills, and AI schema", () => {
    expect(CAREER_STAGES.some((s) => s.id === "freelancer")).toBe(true);

    const order = getAdaptiveSectionOrder("freelancer").map((s) => s.id);
    expect(order[0]).toBe("about");
    expect(order[1]).toBe("projects-experience");
    expect(order[order.length - 1]).toBe("education");

    const suggested = getSuggestedSkills({ stage: "freelancer", limit: 6 });
    expect(suggested.length).toBeGreaterThan(0);

    const parsed = OnboardingAssistRequestSchema.safeParse({
      mode: "suggest_summary",
      text: "Built web apps for three SaaS clients.",
      career_stage: "freelancer",
    });
    expect(parsed.success).toBe(true);
  });

  it("raises MasterBank tags cap to 60 for high-density skill groups", () => {
    const fiftyTags = Array.from({ length: 50 }, (_, i) => `Skill-${i + 1}`);
    const parsed = MasterBankItemInputSchema.safeParse({
      item_type: "skill",
      title: "Dense Skills",
      tags: fiftyTags,
    });
    expect(parsed.success).toBe(true);
  });

  it("sorts dashboard resumes by creation date alongside updated, ATS, and title", () => {
    const olderCreatedNewerEdit = makeResume({
      id: "a",
      title: "Beta",
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-02-01T00:00:00.000Z",
      ats_score_after: 70,
    });
    const newerCreatedOlderEdit = makeResume({
      id: "b",
      title: "Alpha",
      created_at: "2026-01-25T00:00:00.000Z",
      updated_at: "2026-01-26T00:00:00.000Z",
      ats_score_after: 95,
    });
    const scores = new Map<string, number | null>([
      ["a", 70],
      ["b", 95],
    ]);

    expect(
      sortDashboardResumes([olderCreatedNewerEdit, newerCreatedOlderEdit], "created", scores).map(
        (r) => r.id
      )
    ).toEqual(["b", "a"]);
    expect(
      sortDashboardResumes([olderCreatedNewerEdit, newerCreatedOlderEdit], "updated", scores).map(
        (r) => r.id
      )
    ).toEqual(["a", "b"]);
  });

  it("detects QuotaExceededError variants and produces deterministic profile payload hashes", () => {
    expect(isQuotaExceededError({ name: "QuotaExceededError" })).toBe(true);
    expect(isQuotaExceededError({ name: "NS_ERROR_DOM_QUOTA_REACHED" })).toBe(true);
    expect(isQuotaExceededError(new Error("Database quota exceeded"))).toBe(true);
    expect(isQuotaExceededError(new Error("Network offline"))).toBe(false);

    const h1 = hashProfileDraftPayload({ full_name: "Alex", summary: "Hello" });
    const h2 = hashProfileDraftPayload({ full_name: "Alex", summary: "Hello" });
    const h3 = hashProfileDraftPayload({ full_name: "Alex", summary: "Changed" });
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });

  it("suppresses stale out-of-order resume revisions in cache sync", () => {
    const rev5 = { id: "r1", revision: 5, updated_at: "2026-01-10T10:05:00.000Z" };
    const staleRev4 = { id: "r1", revision: 4, updated_at: "2026-01-10T10:06:00.000Z" };
    const newerRev6 = { id: "r1", revision: 6, updated_at: "2026-01-10T10:06:00.000Z" };

    expect(shouldAcceptResumeRevision(rev5, staleRev4)).toBe(false);
    expect(shouldAcceptResumeRevision(rev5, newerRev6)).toBe(true);
  });

  it("returns HTTP 408 ApiClientError when a request exceeds timeoutMs", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const abortErr = new Error("Aborted");
          abortErr.name = "AbortError";
          reject(abortErr);
        });
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const req = apiFetch("/api/health", { timeoutMs: 250 });
    const assertion = expect(req).rejects.toMatchObject({
      name: "ApiClientError",
      status: 408,
    } satisfies Partial<ApiClientError>);

    await vi.advanceTimersByTimeAsync(300);
    await assertion;
  });

  it("renders reduced-motion skeletons, measurement retry alert, and accessible CommandPalette dialog", () => {
    const skeletonHtml = renderToStaticMarkup(createElement(ResumeCardSkeleton));
    expect(skeletonHtml).toContain("motion-safe:animate-pulse");

    const linksLoadingHtml = renderToStaticMarkup(
      createElement(PublishedLinksSettings, {
        publishedLinksCount: undefined,
        loading: true,
      })
    );
    expect(linksLoadingHtml).toContain("motion-safe:animate-pulse");
    expect(linksLoadingHtml).not.toContain("Checking active public links");

    const failedMeasureHtml = renderToStaticMarkup(
      createElement(PreviewOverflowAlert, {
        spacingMode: "auto",
        metrics: null,
        measureFailed: true,
        exportError: null,
        onSwitchCompact: () => {},
        onResetLayout: () => {},
      })
    );
    expect(failedMeasureHtml).toContain("Measurement unavailable");
    expect(failedMeasureHtml).toContain("Retry measurement");

    const closedHtml = renderToStaticMarkup(
      createElement(WithProviders, null, createElement(CommandPaletteDialog, { open: false, onClose: () => {} }))
    );
    expect(closedHtml).not.toContain('role="dialog"');

    const openHtml = renderToStaticMarkup(
      createElement(WithProviders, null, createElement(CommandPaletteDialog, { open: true, onClose: () => {} }))
    );
    expect(openHtml).toContain('role="dialog"');
    expect(openHtml).toContain('role="combobox"');
    expect(openHtml).toContain('role="listbox"');
    expect(openHtml).toContain("Switch to Edit panel");
    expect(openHtml).toContain("Switch theme to Dark");
  });
});
