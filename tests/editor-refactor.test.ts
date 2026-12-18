import { createElement, type ComponentType, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { EditorHeader } from "@/components/navigation/EditorHeader";
import { AiEditsPanel } from "@/components/resumes/AiEditsPanel";
import { AtsScorePanel } from "@/components/resumes/AtsScorePanel";
import { LayoutControlsPanel } from "@/components/resumes/LayoutControlsPanel";
import { FitStatusBadge } from "@/components/templates/FitStatusBadge";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { tokensForT, type FitMetricsReport } from "@/lib/resume/auto-fit";
import { DEFAULT_RESUME_LAYOUT, emptyResume } from "@/lib/resume/document";
import type { TailoredResume } from "@/types/resume";

function sampleTailoredResume(): TailoredResume {
  const base = emptyResume("Vinay Kumar");
  return {
    id: "00000000-0000-4000-8000-000000000123",
    user_id: "user-123",
    title: "VINAY KUMAR — Resume",
    kind: "tailored",
    job_description: "",
    template_id: "portfolio-v1",
    spacing_mode: "auto",
    tailored_content: {
      ...base,
      contact: {
        ...base.contact,
        email: "vinay@example.test",
      },
      summary: "Building accessible full-stack web apps.",
      layout: {
        ...DEFAULT_RESUME_LAYOUT,
        accent_color: "#4c237a",
      },
    },
    analysis_source: null,
    diff_items: [],
    ats_score_before: null,
    ats_score_after: null,
    missing_skills: [],
    published: false,
    revision: 1,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };
}

function overflowMetrics(): FitMetricsReport {
  const base = tokensForT(0);
  return {
    ...base,
    mode: "manual",
    paperSize: "a4",
    naturalHeightPx: 1160,
    innerContentPx: 1096,
    heightMm: 307,
    pageCount: 2,
    utilizationPct: 4,
    clipped: false,
    missingContent: false,
    isA4Width: true,
    overflows: true,
    statusKind: "overflow",
    statusLabel: "Content overflow",
  };
}

describe("Editor Workspace Refactor", () => {
  it("keeps EditorHeader single-source without Design or ATS gauge toolbar triggers", () => {
    const resume = sampleTailoredResume();
    const ThemeWrap = ThemeProvider as ComponentType<{ children?: ReactNode }>;
    const AuthWrap = AuthProvider as ComponentType<{ children?: ReactNode }>;
    const ToastWrap = ToastProvider as ComponentType<{ children?: ReactNode }>;

    const html = renderToStaticMarkup(
      createElement(
        ThemeWrap,
        null,
        createElement(
          ToastWrap,
          null,
          createElement(
            AuthWrap,
            null,
            createElement(EditorHeader, {
              draft: resume,
              status: "saved",
              view: "content",
              canUndo: false,
              canRedo: false,
              copying: false,
              onChange: vi.fn(),
              onFlush: vi.fn(),
              onUndo: vi.fn(),
              onRedo: vi.fn(),
              onViewChange: vi.fn(),
              onOpenShare: vi.fn(),
              onExportPdf: vi.fn(),
              onExportDocx: vi.fn(),
              onDuplicate: vi.fn(),
              onDelete: vi.fn(),
            })
          )
        )
      )
    );

    expect(html).toContain('href="/dashboard"');
    expect(html).toContain("Save as PDF");
    expect(html).not.toContain('title="Template and design controls"');
    expect(html).not.toContain('aria-label="ATS &amp; Gaps"');
  });

  it("renders visual template picker, accurate overflow metric, untruncated Paper Size, and accent presets", () => {
    const resume = sampleTailoredResume();
    const html = renderToStaticMarkup(
      createElement(LayoutControlsPanel, {
        templateId: "portfolio-v1",
        spacingMode: "standard",
        layout: resume.tailored_content.layout!,
        fitMetrics: overflowMetrics(),
        onTemplateChange: vi.fn(),
        onSpacingModeChange: vi.fn(),
        onLayoutPatch: vi.fn(),
        onResetDefaults: vi.fn(),
        onFitToOnePage: vi.fn(),
      })
    );

    expect(html).toContain('role="radiogroup" aria-label="Template"');
    expect(html).toContain("ATS-friendly");
    expect(html).toContain("103% of Page 1 (+10mm overflow)");
    expect(html).not.toContain("Fill: 4%");
    expect(html).toContain("Fit to 1 Page");
    expect(html).toContain("210 × 297 mm");
    expect(html).toContain("8.5 × 11 in");
    expect(html).toContain('aria-label="Accent SkillBridge Emerald"');
    expect(html).toContain('aria-label="Accent hex code"');
  });

  it("simplifies FitStatusBadge without raw pt/px telemetry and renders inline Auto-fit button", () => {
    const html = renderToStaticMarkup(
      createElement(FitStatusBadge, {
        metrics: overflowMetrics(),
        onAutoFit: vi.fn(),
      })
    );

    expect(html).toContain("2 Pages · 10mm overflow");
    expect(html).toContain("Auto-fit");
    expect(html).not.toContain("10.5pt");
    expect(html).not.toContain("32px pad");
  });

  it("renders guided AI Edits intent/scope chips, filled CTA, and pre-run checklist", () => {
    const html = renderToStaticMarkup(
      createElement(AiEditsPanel, {
        diffItems: [],
        saved: true,
        saving: false,
        reviewing: false,
        onRunReview: vi.fn(),
        onUpdateDiffs: vi.fn(),
      })
    );

    expect(html).toContain("Stronger impact");
    expect(html).toContain("Cut to 1 page");
    expect(html).toContain("Tailor to JD");
    expect(html).toContain("All bullets");
    expect(html).toContain("Summary");
    expect(html).toContain("Projects");
    expect(html).toContain("Review &amp; suggest edits");
    expect(html).toContain("Previewed side-by-side—nothing changes until you accept.");
    expect(html).toContain("Action verbs");
    expect(html).toContain("Quantified impact");
    expect(html).toContain("Conciseness");
  });

  it("renders scannable ATS progress bars, Design tab shortcut, and JD Paste/Analyze controls", () => {
    const html = renderToStaticMarkup(
      createElement(AtsScorePanel, {
        resume: sampleTailoredResume(),
        onSwitchToDesign: vi.fn(),
      })
    );

    expect(html).toContain("Section completeness");
    expect(html).toContain("Formatting &amp; typography");
    expect(html).toContain("Concise bullet quality");
    expect(html).toContain("Paste");
    expect(html).toContain("Analyze match");
  });
});
