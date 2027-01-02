import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { DownloadMenu } from "@/components/preview/DownloadMenu";
import { PreviewNavigation } from "@/components/preview/PreviewNavigation";
import {
  derivePreviewDocumentStatus,
  PreviewOverflowAlert,
  PreviewStatusFeedback,
} from "@/components/preview/PreviewStatusFeedback";
import { SampleResumePage } from "@/components/preview/SampleResumePage";
import { TemplateSelector } from "@/components/preview/TemplateSelector";
import { TemplateWorkspaceHeader } from "@/components/preview/TemplateWorkspaceHeader";
import { ZOOM_PRESET_PERCENTAGES } from "@/components/preview/ZoomControls";
import {
  checkTemplateCompatibility,
  findTemplateSpec,
  getAvailableTemplates,
} from "@/components/templates/registry";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { clampZoomPct, computeFitPageScale } from "@/hooks/usePreviewZoom";
import { buildSignInHref, resolveSignInReturn } from "@/lib/auth/return-path";
import { tokensForT, type FitMetricsReport } from "@/lib/resume/auto-fit";
import { DEFAULT_RESUME_LAYOUT } from "@/lib/resume/document";
import { buildCreateFromPreviewHref } from "@/lib/resume/preview-preset";

vi.mock("next/navigation", () => ({
  usePathname: () => "/preview",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
}));

function withAppProviders(node: ReactNode): string {
  return renderToStaticMarkup(
    createElement(
      ThemeProvider,
      null,
      createElement(ToastProvider, null, createElement(AuthProvider, null, node))
    )
  );
}

function makeMetrics(overrides: Partial<FitMetricsReport> = {}): FitMetricsReport {
  return {
    ...tokensForT(0),
    mode: "smart",
    paperSize: "a4",
    naturalHeightPx: 1065,
    innerContentPx: 1001,
    heightMm: 282,
    pageCount: 1,
    utilizationPct: 95,
    clipped: false,
    missingContent: false,
    isA4Width: true,
    overflows: false,
    statusKind: "optimized-single",
    statusLabel: "Optimized for one A4 page",
    ...overrides,
  };
}

describe("Preview Redesign — Registry & Preset Handoff", () => {
  it("exposes future-ready template metadata cleanly and filters strictly to available templates", () => {
    const available = getAvailableTemplates();
    expect(available.length).toBeGreaterThanOrEqual(1);
    expect(available.map((t) => t.id)).toEqual(["classic"]);
    expect(available[0]).toMatchObject({
      shortName: "Portfolio Classic",
      availability: "available",
      implemented: true,
      supportedPaperSizes: ["a4", "letter"],
    });

    expect(
      checkTemplateCompatibility("classic", {
        ...DEFAULT_RESUME_LAYOUT,
        paper_size: "a4",
      })
    ).toEqual({ compatible: true, incompatibleFields: [] });
  });

  it("builds concise /create URLs preserving compatible layout parameters", () => {
    expect(
      buildCreateFromPreviewHref({
        templateId: "classic",
        spacingMode: "auto",
        paperSize: "a4",
        font: "default",
      })
    ).toBe("/create?mode=blank&template=classic");

    expect(
      buildCreateFromPreviewHref({
        templateId: "classic",
        spacingMode: "compact",
        paperSize: "letter",
        font: "serif",
      })
    ).toBe("/create?mode=blank&template=classic&spacing=compact&paper=letter&font=serif");
  });

  it("validates expanded /create query params in resolveSignInReturn and blocks open redirects", () => {
    expect(
      resolveSignInReturn(
        "/create?mode=blank&template=classic&spacing=standard&paper=letter&font=mono"
      )
    ).toBe("/create?mode=blank&template=classic&spacing=standard&paper=letter&font=mono");

    expect(resolveSignInReturn("/create?mode=blank&template=technical")).toBe(
      "/create?mode=blank&template=technical"
    );

    expect(resolveSignInReturn("/create?spacing=evil")).toBe("/dashboard");
    expect(resolveSignInReturn("/create?paper=tabloid")).toBe("/dashboard");
    expect(resolveSignInReturn("//evil.com/create")).toBe("/dashboard");
    expect(
      buildSignInHref("/create?mode=blank&template=classic&spacing=compact")
    ).toBe(
      "/sign-in?next=%2Fcreate%3Fmode%3Dblank%26template%3Dclassic%26spacing%3Dcompact"
    );
  });
});

describe("Preview Redesign — Zoom Presets & Document Status Derivation", () => {
  it("clamps preview zoom to 50%–200%, exposes full presets, and computes fit-page scale independently of Auto Fit", () => {
    expect(ZOOM_PRESET_PERCENTAGES).toEqual([50, 75, 90, 100, 125, 150, 175, 200]);
    expect(clampZoomPct(10)).toBe(50);
    expect(clampZoomPct(125)).toBe(125);
    expect(clampZoomPct(320)).toBe(200);

    const desktopScale = computeFitPageScale({
      viewportWidth: 1440,
      viewportHeight: 900,
      paperSize: "a4",
    });
    expect(desktopScale).toBeGreaterThanOrEqual(0.5);
    expect(desktopScale).toBeLessThanOrEqual(1);

    const mobileScale = computeFitPageScale({
      viewportWidth: 390,
      viewportHeight: 844,
      paperSize: "a4",
    });
    expect(mobileScale).toBe(0.5);
  });

  it("derives all 7 required live measurement states accurately without false greens", () => {
    expect(
      derivePreviewDocumentStatus({
        spacingMode: "auto",
        metrics: null,
        measuring: true,
        measureFailed: false,
      })
    ).toEqual({ kind: "measuring", label: "Measuring…" });

    expect(
      derivePreviewDocumentStatus({
        spacingMode: "auto",
        metrics: makeMetrics({ utilizationPct: 95 }),
        measuring: false,
        measureFailed: false,
      })
    ).toEqual({ kind: "auto-fitted", label: "1 page · Fits" });

    expect(
      derivePreviewDocumentStatus({
        spacingMode: "compact",
        metrics: makeMetrics({ mode: "compact", utilizationPct: 88 }),
        measuring: false,
        measureFailed: false,
      })
    ).toEqual({ kind: "compact", label: "1 page · Fits" });

    expect(
      derivePreviewDocumentStatus({
        spacingMode: "standard",
        metrics: makeMetrics({ mode: "manual", utilizationPct: 91 }),
        measuring: false,
        measureFailed: false,
      })
    ).toEqual({ kind: "manual", label: "1 page · Fits" });

    expect(
      derivePreviewDocumentStatus({
        spacingMode: "standard",
        metrics: makeMetrics({
          mode: "manual",
          pageCount: 2,
          statusKind: "fits-two-pages",
          overflows: false,
        }),
        measuring: false,
        measureFailed: false,
      })
    ).toEqual({ kind: "multipage", label: "2 pages · A4" });

    expect(
      derivePreviewDocumentStatus({
        spacingMode: "standard",
        metrics: makeMetrics({ clipped: true, statusKind: "overflow" }),
        measuring: false,
        measureFailed: false,
      })
    ).toEqual({ kind: "overflow", label: "Content exceeds page boundaries" });

    expect(
      derivePreviewDocumentStatus({
        spacingMode: "auto",
        metrics: makeMetrics(),
        measuring: false,
        measureFailed: true,
      })
    ).toEqual({ kind: "failed", label: "Measurement unavailable" });
  });
});

describe("Preview Redesign — Single-Row Templates Workspace & Untouched Navbar", () => {
  it("preserves unified SharedHeader via PreviewNavigation cleanly", () => {
    const html = withAppProviders(
      createElement(PreviewNavigation, { authenticated: false })
    );
    expect(html).toContain("Resume Buddy");
    expect(html).toContain("by SkillBridge");
    expect(html).toContain("Templates");
    expect(html).toContain('aria-current="page"');
    expect(html).toContain("rounded-full");
    expect(html).toContain("backdrop-blur-md");
    expect(html).toContain("max-w-[1680px]");
    expect(html).toContain("Build my resume");
  });

  it("renders TemplateSelector as an interactive dropdown without info-icon clutter", () => {
    const selectorHtml = renderToStaticMarkup(
      createElement(TemplateSelector, {
        selectedId: "classic",
        onSelect: vi.fn(),
      })
    );
    expect(selectorHtml).toContain("Portfolio Classic");
    expect(selectorHtml).toContain('aria-haspopup="listbox"');

    const menuHtml = renderToStaticMarkup(
      createElement(DownloadMenu, {
        onDownloadPdf: vi.fn(),
        onDownloadDocx: vi.fn(),
        onPrint: vi.fn(),
      })
    );
    expect(menuHtml).toContain('aria-haspopup="menu"');
  });

  it("renders single-row TemplateWorkspaceHeader without bottom floating pills covering content", () => {
    const spec = findTemplateSpec("classic");
    const statusHtml = renderToStaticMarkup(
      createElement(PreviewStatusFeedback, {
        spacingMode: "auto",
        metrics: makeMetrics({ utilizationPct: 95 }),
        measuring: false,
        measureFailed: false,
        spec,
      })
    );
    expect(statusHtml).toContain("1 page · Fits");
    expect(statusHtml).toContain('aria-live="polite"');

    const overflowHtml = renderToStaticMarkup(
      createElement(PreviewOverflowAlert, {
        spacingMode: "standard",
        metrics: makeMetrics({ clipped: true, statusKind: "overflow" }),
        measureFailed: false,
        onSwitchCompact: vi.fn(),
        onResetLayout: vi.fn(),
      })
    );
    expect(overflowHtml).toContain('role="alert"');
    expect(overflowHtml).toContain("Content exceeds page boundaries");

    const workspaceHtml = renderToStaticMarkup(
      createElement(TemplateWorkspaceHeader, {
        selectedTemplateId: "classic",
        selectedSpec: spec,
        onSelectTemplate: vi.fn(),
        useTemplateHref: "/create?mode=blank&template=classic",
        onUseTemplateClick: vi.fn(),
        exportingDocx: false,
        onDownloadPdf: vi.fn(),
        onDownloadDocx: vi.fn(),
        onPrint: vi.fn(),
        spacingMode: "auto",
        paperSize: "a4",
        grayscale: false,
        layout: DEFAULT_RESUME_LAYOUT,
        manualPanelOpen: false,
        onManualPanelOpenChange: vi.fn(),
        onChangeSpacingMode: vi.fn(),
        onChangePaperSize: vi.fn(),
        onToggleGrayscale: vi.fn(),
        onUpdateManualLayout: vi.fn(),
        onResetLayout: vi.fn(),
        zoomMode: "fit-width",
        effectiveZoomPct: 100,
        canZoomIn: true,
        canZoomOut: true,
        onZoomOut: vi.fn(),
        onZoomIn: vi.fn(),
        onFitWidth: vi.fn(),
        onFitPage: vi.fn(),
        onSelectZoomPct: vi.fn(),
        isFullscreen: false,
        onToggleFullscreen: vi.fn(),
        isScrolled: false,
        onOpenMobileSettings: vi.fn(),
        mobileSettingsOpen: false,
        metrics: makeMetrics(),
        measuring: false,
        measureFailed: false,
      })
    );
    expect(workspaceHtml).toContain("Templates");
    expect(workspaceHtml).toContain("Portfolio Classic");
    expect(workspaceHtml).toContain('data-testid="preview-action-row"');
    expect(workspaceHtml).toMatch(/ring-brand\/60|bg-brand|#34D399/);
    expect(workspaceHtml).not.toContain("Template and ATS layout details");

    const pageHtml = withAppProviders(
      createElement(SampleResumePage, { initialTemplate: "classic" })
    );
    expect(pageHtml).toContain("Templates");
    expect(pageHtml).toContain("Portfolio Classic");
    expect(pageHtml).toContain("Use this template");
    expect(pageHtml).toContain("Alex Morgan");
    expect(pageHtml).not.toContain("sticky bottom-4");
    expect(pageHtml).not.toContain("Portfolio Resume Layout");
    expect(pageHtml).not.toContain("63/37");
  });
});
