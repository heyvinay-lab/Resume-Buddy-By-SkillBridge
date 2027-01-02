import { createElement, type ComponentType, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AIReviewDialog } from "@/components/onboarding/AIReviewDialog";
import { DraftRecoveryBanner } from "@/components/onboarding/DraftRecoveryBanner";
import { GuidedForm } from "@/components/onboarding/GuidedForm";
import { MethodSelection } from "@/components/onboarding/MethodSelection";
import { OnboardingFooter } from "@/components/onboarding/OnboardingFooter";
import { OnboardingPreviewBeat } from "@/components/onboarding/OnboardingPreviewBeat";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { MotionRoot } from "@/components/ui/MotionPrimitives";
import { getAdaptiveSectionOrder } from "@/features/onboarding/data/sectionRules";
import { createEmptyOnboardingDraft } from "@/features/onboarding/schemas/onboardingSchema";
import { draftToResumeContent } from "@/features/onboarding/services/onboardingMapper";
import { validateOnboardingReadiness } from "@/features/onboarding/services/onboardingValidation";

const mockAuthUser = {
  uid: "user-test-123",
  email: "vinay@example.com",
  profile: {
    id: "user-test-123",
    email: "vinay@example.com",
    full_name: "Vinay Kumar",
    phone: null,
    location: null,
    linkedin_url: null,
    github_url: null,
    portfolio_url: null,
    social_links: [],
    summary: null,
    languages: [],
    is_guest: false,
    onboarding_completed_at: null,
    onboarding_dismissed_at: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
};

const mockVerifyAuth = vi.fn(async (...args: unknown[]) => {
  void args;
  return mockAuthUser;
});
const mockPersistMasterBank = vi.fn(async (...args: unknown[]) => {
  void args;
  return {
    profile: mockAuthUser.profile,
    items: [],
  };
});
const mockGenerateJson = vi.fn();
const mockEnforceQuota = vi.fn(async (...args: unknown[]) => {
  void args;
});
const mockRpc = vi.fn();

// Mutable mock query builder state per table
let duplicateResumeRow: Record<string, unknown> | null = null;
let existingBaseRow: Record<string, unknown> | null = null;
const insertedResumes: Record<string, unknown>[] = [];
let itemHeadCount = 3;
let resumeHeadCount = 1;

function createQueryChain(table: string) {
  const filters: Record<string, unknown> = {};
  let isHead = false;

  const chain: Record<string, unknown> = {
    select: (_cols: string, opts?: { count?: string; head?: boolean }) => {
      if (opts?.head) isHead = true;
      return chain;
    },
    insert: (payload: Record<string, unknown>) => {
      const created = {
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        revision: 0,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
        ...payload,
      };
      insertedResumes.push(created);
      return {
        select: () => ({
          single: async () => ({ data: created, error: null }),
        }),
      };
    },
    update: () => ({
      eq: async () => ({ error: null }),
    }),
    eq: (col: string, val: unknown) => {
      filters[col] = val;
      return chain;
    },
    order: () => chain,
    limit: () => chain,
    maybeSingle: async () => {
      if (table === "tailored_resumes" && filters.client_request_id) {
        return { data: duplicateResumeRow, error: null };
      }
      if (table === "tailored_resumes" && filters.kind === "base") {
        return { data: existingBaseRow, error: null };
      }
      return { data: null, error: null };
    },
    returns: async () => ({ data: [], error: null }),
    then: (resolve: (val: unknown) => void) => {
      if (isHead && table === "master_bank_items") {
        resolve({ count: itemHeadCount, error: null });
        return;
      }
      if (isHead && table === "tailored_resumes") {
        resolve({ count: resumeHeadCount, error: null });
        return;
      }
      resolve({ data: [], error: null });
    },
  };
  return chain;
}

vi.mock("@/lib/auth/verify", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth/verify")>(
    "@/lib/auth/verify"
  );
  return {
    ...actual,
    verifyAuthenticatedRequest: (...args: Parameters<typeof actual.verifyAuthenticatedRequest>) =>
      mockVerifyAuth(...args),
  };
});

vi.mock("@/lib/supabase/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/supabase/server")>();
  return {
    ...actual,
    getSupabaseServerClient: () => ({
      from: (table: string) => createQueryChain(table),
      rpc: (...args: unknown[]) => mockRpc(...args),
    }),
  };
});

vi.mock("@/lib/master-bank/persist", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/master-bank/persist")>();
  return {
    ...actual,
    persistMasterBankEntries: (...args: unknown[]) => mockPersistMasterBank(...args),
  };
});

vi.mock("@/lib/ai/provider", async () => {
  const actual = await vi.importActual<typeof import("@/lib/ai/provider")>(
    "@/lib/ai/provider"
  );
  return {
    ...actual,
    generateStructuredJson: (arg: unknown) => mockGenerateJson(arg),
  };
});

vi.mock("@/lib/security/quota", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/security/quota")>();
  return {
    ...actual,
    enforceQuota: (...args: unknown[]) => mockEnforceQuota(...args),
  };
});

const Wrap = ({ children }: { children?: ReactNode }) =>
  createElement(ThemeProvider, null, createElement(MotionRoot, null, children));

describe("V1 Onboarding — UI Component Rendering & Accessibility", () => {
  it("renders MethodSelection conditionally with Career Profile option only when usable", () => {
    const withoutProfile = renderToStaticMarkup(
      createElement(
        Wrap as ComponentType<{ children?: ReactNode }>,
        null,
        createElement(MethodSelection, {
          hasUsableProfile: false,
          existingProfileCount: 0,
          selectedMethod: null,
          onChooseManual: () => {},
          onChooseUpload: () => {},
          onChoosePaste: () => {},
          onUseCareerProfile: () => {},
          loadingProfile: false,
          rawResumeText: "",
          onRawResumeTextChange: () => {},
          selectedFile: null,
          onSelectFile: () => {},
          extracting: false,
          extractStage: 0,
          error422: null,
          onClearError422: () => {},
        })
      )
    );
    expect(withoutProfile).toContain("Build from scratch");
    expect(withoutProfile).toContain("Upload a resume");
    expect(withoutProfile).toContain("Paste text");
    expect(withoutProfile).not.toContain("Use Career Profile");

    const withProfile = renderToStaticMarkup(
      createElement(
        Wrap as ComponentType<{ children?: ReactNode }>,
        null,
        createElement(MethodSelection, {
          hasUsableProfile: true,
          existingProfileCount: 4,
          selectedMethod: null,
          onChooseManual: () => {},
          onChooseUpload: () => {},
          onChoosePaste: () => {},
          onUseCareerProfile: () => {},
          loadingProfile: false,
          rawResumeText: "",
          onRawResumeTextChange: () => {},
          selectedFile: null,
          onSelectFile: () => {},
          extracting: false,
          extractStage: 0,
          error422: null,
          onClearError422: () => {},
        })
      )
    );
    expect(withProfile).toContain("Use Career Profile");
    expect(withProfile).toContain("4 items");
  });

  it("renders GuidedForm, Beginner Assistance, AIReviewDialog, OnboardingFooter, DraftRecoveryBanner, and Review cleanly", () => {
    const draft = createEmptyOnboardingDraft("user-1");
    draft.currentStage = "details";
    draft.currentSection = "projects-experience";
    draft.creationMethod = "manual";
    draft.careerStage = "college_student";
    draft.experienceSelections = ["projects", "no_experience"];
    draft.personalInformation.full_name = "Aarav Verma";
    draft.skills.push({
      id: "sk-1",
      name: "TypeScript",
      category: "programming_languages",
    });

    const sections = getAdaptiveSectionOrder(draft.careerStage);
    const preview = draftToResumeContent(draft);
    const readiness = validateOnboardingReadiness(draft);

    const guidedHtml = renderToStaticMarkup(
      createElement(
        Wrap as ComponentType<{ children?: ReactNode }>,
        null,
        createElement(GuidedForm, {
          draft,
          currentSectionMeta: sections[2],
          previewContent: preview,
          isPreviewPending: false,
          onRequestFullscreen: () => {},
          onPatchDraft: () => {},
          onPatchPersonal: () => {},
          onUpsertEducation: () => {},
          onRemoveEducation: () => {},
          onAddSkill: () => {},
          onUpdateSkillCategory: () => {},
          onRemoveSkill: () => {},
          onToggleTrack: () => {},
          onPatchBeginnerAssistance: () => {},
          onUpsertProject: () => {},
          onRemoveProject: () => {},
          onUpsertExperience: () => {},
          onRemoveExperience: () => {},
          onUpsertAdditional: () => {},
          onRemoveAdditional: () => {},
          onRequestAiProjectBullets: () => {},
          onRequestAiImproveText: () => {},
          onRequestAiSummary: () => {},
          aiLoadingTarget: null,
          undoSnapshot: null,
          onUndoLastAi: () => {},
        })
      )
    );
    expect(guidedHtml).toContain("Start from a class assignment or club activity");
    expect(guidedHtml).toContain("Live preview");
    expect(guidedHtml).not.toMatch(/guest/i);

    const aiDialogHtml = renderToStaticMarkup(
      createElement(AIReviewDialog, {
        open: true,
        targetLabel: "Professional Summary",
        suggestion: {
          requestId: "req-1",
          mode: "improve_writing",
          objective: "improve_clarity",
          targetKey: "summary",
          targetLabel: "Professional Summary",
          originalText: "Student learning coding.",
          suggestedText: "Computer science student building web tools.",
          rationale: "Clarifies background without adding fake credentials.",
          unchanged: false,
        },
        objective: "improve_clarity",
        onObjectiveChange: () => {},
        onAccept: () => {},
        onRegenerate: () => {},
        onCancelLoading: () => {},
        onClose: () => {},
      })
    );
    expect(aiDialogHtml).toContain("Compare changes");
    expect(aiDialogHtml).toContain("Accept changes");
    expect(aiDialogHtml).toContain("Keep original");

    const unchangedDialogHtml = renderToStaticMarkup(
      createElement(AIReviewDialog, {
        open: true,
        targetLabel: "Professional Summary",
        suggestion: {
          requestId: "req-2",
          mode: "improve_writing",
          objective: "improve_clarity",
          targetKey: "summary",
          targetLabel: "Professional Summary",
          originalText: "Computer science student building web tools.",
          suggestedText: "Computer science student building web tools.",
          rationale: "Text matches original phrasing.",
          unchanged: true,
        },
        objective: "improve_clarity",
        onObjectiveChange: () => {},
        onAccept: () => {},
        onRegenerate: () => {},
        onCancelLoading: () => {},
        onClose: () => {},
      })
    );
    expect(unchangedDialogHtml).toContain("Your wording is already clear. No changes suggested.");

    const footerHtml = renderToStaticMarkup(
      createElement(OnboardingFooter, {
        backLabel: "Back to details",
        onBack: () => {},
        mobileCenterAction: { label: "Preview", onClick: () => {} },
        primaryLabel: "Create my resume",
        primaryType: "button",
        onPrimaryClick: () => {},
      })
    );
    expect(footerHtml).toContain("Back to details");
    expect(footerHtml).toContain("Preview");
    expect(footerHtml).toContain("Create my resume");

    const bannerHtml = renderToStaticMarkup(
      createElement(DraftRecoveryBanner, {
        savedDraft: draft,
        onResume: () => {},
        onDiscard: () => {},
      })
    );
    expect(bannerHtml).toContain("Continue where you left off for Aarav Verma");
    expect(bannerHtml).toContain("Resume Draft");

    const reviewHtml = renderToStaticMarkup(
      createElement(
        Wrap as ComponentType<{ children?: ReactNode }>,
        null,
        createElement(OnboardingPreviewBeat, {
          draft,
          readiness,
          previewContent: preview,
          existingBankItems: [],
          onRequestFullscreen: () => {},
          onPatchDraft: () => {},
          onJumpToSection: () => {},
          onSubmit: () => {},
        })
      )
    );
    expect(reviewHtml).toContain("1 added");
    expect(reviewHtml).toContain("Optional");
    expect(reviewHtml).not.toContain("0 added");
    expect(reviewHtml).toContain("Save &amp; merge details into my reusable Career Profile");
  });
});

describe("V1 Onboarding — API Route Contracts, Idempotency & AI Grounding", () => {
  beforeEach(() => {
    duplicateResumeRow = null;
    existingBaseRow = null;
    insertedResumes.length = 0;
    itemHeadCount = 3;
    resumeHeadCount = 1;
    vi.clearAllMocks();
  });

  it("supports lightweight summary=1 metadata query cleanly", async () => {
    const { GET } = await import("@/app/api/onboarding/route");
    const response = await GET(new Request("http://localhost:3000/api/onboarding?summary=1"));
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.item_count).toBe(3);
    expect(json.has_usable_profile).toBe(true);
    expect(json.items).toEqual([]);
  });

  it("deduplicates double-submits by request_id and supports independent resume mode without overwriting Career Profile", async () => {
    const { POST } = await import("@/app/api/onboarding/route");

    const payload = {
      request_id: "22222222-2222-4222-8222-222222222222",
      save_to_profile: false,
      resume_title: "Campus Draft",
      profile: {
        full_name: "Aarav Verma",
        summary: "Second-year computer science student.",
      },
      items: [],
    };

    const first = await POST(
      new Request("http://localhost:3000/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
    );
    expect(first.status).toBe(201);
    expect(mockPersistMasterBank).not.toHaveBeenCalled();
    expect(insertedResumes).toHaveLength(1);
    expect(insertedResumes[0].kind).toBe("manual");
    expect(insertedResumes[0].client_request_id).toBe(payload.request_id);

    // Retry with same request_id returns cached record idempotently
    duplicateResumeRow = insertedResumes[0];
    const retry = await POST(
      new Request("http://localhost:3000/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
    );
    expect(retry.status).toBe(200);
    const retryJson = await retry.json();
    expect(retryJson.duplicate).toBe(true);
    expect(insertedResumes).toHaveLength(1);
  });

  it("strips PII before calling AI and rejects hallucinated numbers in /api/onboarding/assist", async () => {
    const { POST } = await import("@/app/api/onboarding/assist/route");

    mockGenerateJson.mockResolvedValueOnce({
      provider: "gemini",
      model: "gemini-2.5-flash",
      data: {
        original_text: "Built a React notes app.",
        suggested_text: "Built a web notes organizer used by 20,000+ monthly active users.",
        rationale: "Expanded impact.",
      },
    });

    const hallucinatedRes = await POST(
      new Request("http://localhost:3000/api/onboarding/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "improve_writing",
          text: "Email me at aarav@example.com or +91 9876543210. Built a React notes app.",
          target_role: "Frontend Intern",
          career_stage: "college_student",
          skills: ["React.js"],
        }),
      })
    );
    expect(mockEnforceQuota).toHaveBeenCalledTimes(1);
    expect(mockGenerateJson).toHaveBeenCalledTimes(1);
    const sentPrompt = String(mockGenerateJson.mock.calls[0][0].userPrompt);
    expect(sentPrompt).not.toContain("aarav@example.com");
    expect(sentPrompt).not.toContain("9876543210");
    expect(hallucinatedRes.status).toBe(422);

    mockGenerateJson.mockResolvedValueOnce({
      provider: "gemini",
      model: "gemini-2.5-flash",
      data: {
        original_text: "Built a React notes app.",
        suggested_text: "Built a responsive notes web app in React for organizing study schedules.",
        rationale: "Clarifies purpose using only stated facts.",
      },
    });

    const groundedRes = await POST(
      new Request("http://localhost:3000/api/onboarding/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "improve_writing",
          text: "Built a React notes app.",
          target_role: "Frontend Intern",
          career_stage: "college_student",
          skills: ["React.js"],
        }),
      })
    );
    expect(groundedRes.status).toBe(200);
    const groundedJson = await groundedRes.json();
    expect(groundedJson.suggested_text).toContain("React");
  });
});
