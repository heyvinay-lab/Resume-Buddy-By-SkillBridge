import { createElement, type ComponentType, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { WorkspaceHeader } from "@/components/navigation/WorkspaceHeader";
import {
  DashboardHeader,
  formatDashboardGreeting,
  parseDashboardFilter,
} from "@/components/resumes/DashboardHeader";
import { UnpublishConfirmDialog } from "@/components/resumes/UnpublishConfirmDialog";
import {
  ResumeCardSkeleton,
  formatRelativeEditedTime,
  resolveResumeAtsScore,
  sortDashboardResumes,
} from "@/components/resumes/ResumeDashboard";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { emptyResume } from "@/lib/resume/document";
import type { TailoredResume } from "@/types/resume";

function makeResume(overrides: Partial<TailoredResume>): TailoredResume {
  const base = emptyResume("Alex Rivera");
  return {
    id: "00000000-0000-4000-8000-000000000001",
    user_id: "user-1",
    title: "Software Engineer Resume",
    kind: "tailored",
    job_title: "Product Engineer · Acme",
    job_description: "",
    template_id: "classic",
    spacing_mode: "auto",
    tailored_content: {
      ...base,
      summary: "Built scalable web applications.",
      contact: { ...base.contact, email: "alex@example.test" },
    },
    analysis_source: null,
    diff_items: [],
    ats_score_before: null,
    ats_score_after: null,
    missing_skills: [],
    published: false,
    revision: 1,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-02T00:00:00.000Z",
    ...overrides,
  };
}

describe("My Resumes Dashboard & Navbar Polish", () => {
  it("renders WorkspaceHeader with shared full-length pill navigation bar", () => {
    const ThemeWrap = ThemeProvider as ComponentType<{ children?: ReactNode }>;
    const ToastWrap = ToastProvider as ComponentType<{ children?: ReactNode }>;
    const AuthWrap = AuthProvider as ComponentType<{ children?: ReactNode }>;

    const html = renderToStaticMarkup(
      createElement(
        ThemeWrap,
        null,
        createElement(
          ToastWrap,
          null,
          createElement(AuthWrap, null, createElement(WorkspaceHeader))
        )
      )
    );

    expect(html).toContain("Resume Buddy");
    expect(html).toContain("by SkillBridge");
    expect(html).toContain("max-w-[1680px]");
    expect(html).toContain("rounded-full");
  });

  it("renders structured preview + footer card skeletons without Loading text banner", () => {
    const html = renderToStaticMarkup(createElement(ResumeCardSkeleton));
    expect(html).toContain("h-[250px]");
    expect(html).toContain("animate-pulse");
    expect(html).toContain("bg-gradient-to-t");
    expect(html).not.toContain("Loading your resumes");
  });

  it("formats relative edited timestamps accurately", () => {
    const now = Date.parse("2026-02-01T12:00:00.000Z");
    expect(formatRelativeEditedTime("2026-02-01T11:59:30.000Z", now)).toBe("Edited just now");
    expect(formatRelativeEditedTime("2026-02-01T11:45:00.000Z", now)).toBe("Edited 15m ago");
    expect(formatRelativeEditedTime("2026-02-01T10:00:00.000Z", now)).toBe("Edited 2h ago");
    expect(formatRelativeEditedTime("2026-01-29T12:00:00.000Z", now)).toBe("Edited 3d ago");
  });

  it("resolves ATS scores from current snapshots and sorts resumes by Last edited, Highest ATS, and A-Z", () => {
    const rLow = makeResume({
      id: "r1",
      title: "Zeta Engineer",
      ats_score_after: 78, // Legacy column value ignored in favor of real analysis/snapshot
      updated_at: "2026-01-10T10:00:00.000Z",
    });
    const rHigh = makeResume({
      id: "r2",
      title: "Alpha Product",
      ats_score_after: 94,
      updated_at: "2026-01-05T10:00:00.000Z",
      tailored_content: {
        ...emptyResume("Alex Rivera"),
        contact: {
          full_name: "Alex Rivera",
          email: "alex@example.test",
          phone: "+1-555-0100",
          location: "Austin, TX",
          linkedin_url: "https://linkedin.com/in/alex-rivera",
          github_url: null,
          portfolio_url: null,
        },
        summary: "Product engineer building accessible, high-reliability web apps with measurable outcomes.",
        experience: [
          {
            id: "00000000-0000-4000-8000-000000000010",
            user_id: "user-1",
            item_type: "experience",
            title: "Software Engineer",
            subtitle: "Acme Corp",
            location: "Remote",
            start_date: "Jan 2023",
            end_date: "Dec 2024",
            is_current: false,
            bullets: ["Shipped TypeScript APIs serving 50,000 daily users and cut p95 latency by 35%."],
            tags: ["TypeScript", "Next.js"],
            metadata: {},
            sort_order: 0,
            created_at: "2026-01-01T00:00:00.000Z",
            updated_at: "2026-01-01T00:00:00.000Z",
          },
        ],
        education: [
          {
            id: "00000000-0000-4000-8000-000000000011",
            user_id: "user-1",
            item_type: "education",
            title: "B.S. Computer Science",
            subtitle: "State University",
            location: null,
            start_date: "2019",
            end_date: "2023",
            is_current: false,
            bullets: [],
            tags: [],
            metadata: {},
            sort_order: 0,
            created_at: "2026-01-01T00:00:00.000Z",
            updated_at: "2026-01-01T00:00:00.000Z",
          },
        ],
        skills: [
          {
            id: "00000000-0000-4000-8000-000000000012",
            user_id: "user-1",
            item_type: "skill",
            title: "Engineering",
            subtitle: null,
            location: null,
            start_date: null,
            end_date: null,
            is_current: false,
            bullets: [],
            tags: ["TypeScript", "React", "PostgreSQL"],
            metadata: {},
            sort_order: 0,
            created_at: "2026-01-01T00:00:00.000Z",
            updated_at: "2026-01-01T00:00:00.000Z",
          },
        ],
      },
    });
    const rEmpty = makeResume({
      id: "r3",
      title: "Beta Empty",
      ats_score_after: 88, // Legacy column value MUST NOT mask empty resume as analyzed
      tailored_content: emptyResume("Alex"),
      updated_at: "2026-01-12T10:00:00.000Z",
    });

    const scores = new Map<string, number | null>([
      [rLow.id, resolveResumeAtsScore(rLow)],
      [rHigh.id, resolveResumeAtsScore(rHigh)],
      [rEmpty.id, resolveResumeAtsScore(rEmpty)],
    ]);

    expect(scores.get(rLow.id)).not.toBe(78);
    expect(scores.get(rHigh.id)!).toBeGreaterThan(scores.get(rLow.id)!);
    expect(scores.get(rEmpty.id)).toBeNull();

    expect(sortDashboardResumes([rLow, rHigh, rEmpty], "updated", scores).map((r) => r.id)).toEqual([
      "r3",
      "r1",
      "r2",
    ]);
    expect(sortDashboardResumes([rLow, rHigh, rEmpty], "ats", scores).map((r) => r.id)).toEqual([
      "r2",
      "r1",
      "r3",
    ]);
    expect(sortDashboardResumes([rLow, rHigh, rEmpty], "title", scores).map((r) => r.id)).toEqual([
      "r2",
      "r3",
      "r1",
    ]);
  });

  it("formats purposeful dashboard header subtitle without generic filler or email leakage", () => {
    expect(formatDashboardGreeting("Vinay Kumar")).toEqual({
      text: "Your base drafts, tailored versions, and shared links.",
      title: "Vinay Kumar — Your base drafts, tailored versions, and shared links.",
    });
    expect(formatDashboardGreeting("  Aarav   Sharma  ")).toEqual({
      text: "Your base drafts, tailored versions, and shared links.",
      title: "Aarav   Sharma — Your base drafts, tailored versions, and shared links.",
    });
    expect(formatDashboardGreeting("")).toEqual({
      text: "Your base drafts, tailored versions, and shared links.",
      title: "Your base drafts, tailored versions, and shared links.",
    });
    expect(formatDashboardGreeting(null)).toEqual({
      text: "Your base drafts, tailored versions, and shared links.",
      title: "Your base drafts, tailored versions, and shared links.",
    });
  });

  it("parses dashboard filter query values safely and falls back to all", () => {
    expect(parseDashboardFilter("all")).toBe("all");
    expect(parseDashboardFilter("base")).toBe("base");
    expect(parseDashboardFilter("tailored")).toBe("tailored");
    expect(parseDashboardFilter("published")).toBe("published");
    expect(parseDashboardFilter("PUBLISHED")).toBe("published");
    expect(parseDashboardFilter("unknown")).toBe("all");
    expect(parseDashboardFilter(undefined)).toBe("all");
    expect(parseDashboardFilter(null)).toBe("all");
  });

  it("renders single-row unified dashboard header with interactive in-page filter buttons", () => {
    const baseTabs = [
      { key: "all" as const, label: "All", count: 12 },
      { key: "base" as const, label: "Base", count: 1 },
      { key: "tailored" as const, label: "Tailored", count: 11 },
      { key: "published" as const, label: "Published", count: 3 },
    ];

    const dashboardHtml = renderToStaticMarkup(
      createElement(DashboardHeader, {
        displayName: "Vinay Kumar",
        filter: "all",
        filterTabs: baseTabs,
        onSelectFilter: () => {},
        query: "Recruit",
        onQueryChange: () => {},
        sortBy: "updated",
        onSortChange: () => {},
        isLoading: false,
      })
    );

    expect(dashboardHtml).toContain("My Resumes");
    expect(dashboardHtml).toContain("Your base drafts, tailored versions, and shared links.");
    expect(dashboardHtml).toContain("xl:grid-cols-[minmax(220px,1fr)_auto_auto]");
    expect(dashboardHtml).toContain('aria-label="Filter resumes"');
    expect(dashboardHtml).not.toContain('href="/published"');
    expect(dashboardHtml).toContain('placeholder="Find a resume"');
    expect(dashboardHtml).toContain('aria-label="Clear search"');
    expect(dashboardHtml).toContain('aria-label="Sort resumes"');

    // Reading order matches Heading -> Greeting -> Filters -> Search -> Sort
    expect(dashboardHtml.indexOf("My Resumes")).toBeLessThan(dashboardHtml.indexOf("Filter resumes"));
    expect(dashboardHtml.indexOf("Filter resumes")).toBeLessThan(dashboardHtml.indexOf("Find a resume"));
    expect(dashboardHtml.indexOf("Find a resume")).toBeLessThan(dashboardHtml.indexOf("Sort resumes"));

    const publishedFilterHtml = renderToStaticMarkup(
      createElement(DashboardHeader, {
        displayName: "Vinay Kumar",
        filter: "published",
        filterTabs: baseTabs,
        onSelectFilter: () => {},
        query: "",
        onQueryChange: () => {},
        sortBy: "ats",
        onSortChange: () => {},
        isLoading: false,
      })
    );

    expect(publishedFilterHtml).toContain("My Resumes");
    expect(publishedFilterHtml).toContain('aria-label="Filter resumes"');
    expect(publishedFilterHtml).not.toContain('href="/published"');
    expect(publishedFilterHtml).not.toContain('aria-label="Clear search"');
    expect(publishedFilterHtml).toContain('aria-pressed="true"');

    const unpublishHtml = renderToStaticMarkup(
      createElement(UnpublishConfirmDialog, {
        open: true,
        resumeTitle: "Backend Engineer — Acme",
        busy: false,
        error: null,
        onCancel: () => {},
        onConfirm: () => {},
      })
    );

    expect(unpublishHtml).toContain("Unpublish this resume?");
    expect(unpublishHtml).toContain("Backend Engineer — Acme");
    expect(unpublishHtml).toContain("My Resumes");
  });
});
