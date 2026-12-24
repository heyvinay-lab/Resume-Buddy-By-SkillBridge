import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const usePathnameMock = vi.hoisted(() => vi.fn(() => "/help"));

vi.mock("next/navigation", () => ({
  usePathname: () => usePathnameMock(),
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
  }),
}));

import { AuthProvider } from "@/components/auth/AuthProvider";
import {
  collectHighlightTerms,
  countHelpMatches,
  filterHelpCategories,
  HELP_CATEGORIES,
  resolveHelpDeepLinkId,
  splitHighlightSegments,
} from "@/components/help/help-data";
import { HelpCenterWorkspace } from "@/components/help/HelpCenterWorkspace";
import { HomeThemeSwitcher } from "@/components/home/HomeThemeSwitcher";
import { SecondaryPageHeader } from "@/components/layout/SecondaryPageLayout";
import { SettingsHeader } from "@/components/settings/SettingsHeader";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { resolveSettingsBackHref } from "@/lib/auth/return-path";
import { getSupportEmail } from "@/lib/config/site";

function WithProviders({ children }: { children: ReactNode }) {
  return createElement(
    ThemeProvider,
    null,
    createElement(
      ToastProvider,
      null,
      createElement(AuthProvider, null, children)
    )
  );
}

describe("Help Center Finalization, Search Synonyms, Safe Highlighting & Shared Layout", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    usePathnameMock.mockReturnValue("/help");
  });

  it("shares the exact centered pill header across Account Settings and Help Center without workspace tabs", () => {
    const helpHeaderHtml = renderToStaticMarkup(
      createElement(
        ThemeProvider,
        null,
        createElement(SecondaryPageHeader, {
          title: "Help Center",
          skipToId: "help-main",
          backExcludePrefix: "/help",
          publicMode: true,
        })
      )
    );

    expect(helpHeaderHtml).toContain("grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]");
    expect(helpHeaderHtml).toContain("<h1");
    expect(helpHeaderHtml).toContain("Help Center");
    expect(helpHeaderHtml).toContain('aria-label="Back"');
    expect(helpHeaderHtml).toContain("New Resume");
    expect(helpHeaderHtml).toContain("Sign in");
    expect(helpHeaderHtml).not.toContain("My Resumes");
    expect(helpHeaderHtml).not.toContain("Career Profile");
    expect(helpHeaderHtml).not.toContain("Resume Buddy");

    usePathnameMock.mockReturnValue("/settings");
    const settingsHeaderHtml = renderToStaticMarkup(
      createElement(WithProviders, null, createElement(SettingsHeader))
    );
    expect(settingsHeaderHtml).toContain("grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]");
    expect(settingsHeaderHtml).toContain("Account Settings");
    expect(settingsHeaderHtml).not.toContain("My Resumes");
  });

  it("removes floating bottom-right HomeThemeSwitcher on /help and /settings while rendering on landing routes", () => {
    usePathnameMock.mockReturnValue("/help");
    expect(
      renderToStaticMarkup(
        createElement(ThemeProvider, null, createElement(HomeThemeSwitcher))
      )
    ).toBe("");

    usePathnameMock.mockReturnValue("/settings");
    expect(
      renderToStaticMarkup(
        createElement(ThemeProvider, null, createElement(HomeThemeSwitcher))
      )
    ).toBe("");

    usePathnameMock.mockReturnValue("/");
    expect(
      renderToStaticMarkup(
        createElement(ThemeProvider, null, createElement(HomeThemeSwitcher))
      )
    ).toContain('aria-label="Color theme"');
  });

  it("guards back navigation against /help self-loops and open redirects", () => {
    const opts = { fallback: "/", excludePrefix: "/help" };
    expect(resolveSettingsBackHref("/help", null, opts)).toBe("/");
    expect(resolveSettingsBackHref("/help?foo=bar", null, opts)).toBe("/");
    expect(resolveSettingsBackHref("/dashboard?filter=published", null, opts)).toBe(
      "/dashboard?filter=published"
    );
    expect(resolveSettingsBackHref("/profile", null, opts)).toBe("/profile");
    expect(
      resolveSettingsBackHref("https://evil.example/phish", "https://app.test", opts)
    ).toBe("/");

    // Preserves /help as a valid return path when navigating back from /settings
    expect(resolveSettingsBackHref("/help")).toBe("/help");
  });

  it("covers all 5 Title Case categories, 39 verified FAQ entries, accurate formats, and no ungrounded template claims", () => {
    expect(HELP_CATEGORIES.map((c) => c.title)).toEqual([
      "Getting Started",
      "Resume Builder",
      "Download & Export",
      "Publishing & Privacy",
      "Account & Security",
    ]);

    expect(HELP_CATEGORIES.map((c) => c.navLabel)).toEqual([
      "Getting Started",
      "Resume Builder",
      "Export",
      "Sharing",
      "Account",
    ]);

    expect(countHelpMatches(HELP_CATEGORIES)).toBe(39);

    const allText = HELP_CATEGORIES.flatMap((c) =>
      c.items.map((item) => `${item.question} ${item.answer}`)
    ).join("\n");

    // Verify factual accuracy against real app behavior
    expect(allText).toContain("80 non-whitespace characters");
    expect(allText).toContain("Portfolio Classic A4");
    expect(allText).toContain("not a hiring guarantee");
    expect(allText).not.toContain("8 templates");
    expect(allText).not.toContain("guaranteed ATS");

    const actionHrefs = HELP_CATEGORIES.flatMap((c) =>
      c.items.map((item) => item.action?.href).filter(Boolean)
    );
    expect(actionHrefs).toContain("/profile");
    expect(actionHrefs).toContain("/preview");
    expect(actionHrefs).toContain("/create");
    expect(actionHrefs).toContain("/tailor");
    expect(actionHrefs).toContain("/dashboard");
    expect(actionHrefs).toContain("/dashboard?filter=published");
    expect(actionHrefs).toContain("/settings");
  });

  it("supports synonym search, question-title prioritization, special characters, and safe React highlighting", () => {
    expect(filterHelpCategories(HELP_CATEGORIES, "")).toHaveLength(5);

    // Synonym searches
    const cvMatches = filterHelpCategories(HELP_CATEGORIES, "cv");
    expect(cvMatches.flatMap((c) => c.items).some((i) => i.id === "create-resume")).toBe(true);

    const uploadMatches = filterHelpCategories(HELP_CATEGORIES, "upload");
    expect(uploadMatches.flatMap((c) => c.items).some((i) => i.id === "import-resume")).toBe(true);

    const publicUrlMatches = filterHelpCategories(HELP_CATEGORIES, "public url");
    expect(
      publicUrlMatches.flatMap((c) => c.items).some((i) => i.id === "copy-public-link")
    ).toBe(true);

    const autoFitSynonym = filterHelpCategories(HELP_CATEGORIES, "automatic fitting");
    expect(
      autoFitSynonym.flatMap((c) => c.items).some((i) => i.id === "auto-fit")
    ).toBe(true);

    // Question-title prioritization ("template" should rank "How do I choose a template?" before incidental mentions)
    const templateMatches = filterHelpCategories(HELP_CATEGORIES, "template");
    expect(templateMatches[0]?.items[0]?.id).toBe("choose-template");

    // Special characters never throw regex errors and highlight literally
    const specialSearch = filterHelpCategories(HELP_CATEGORIES, "(.docx)");
    expect(specialSearch.flatMap((c) => c.items).some((i) => i.id === "supported-formats")).toBe(true);

    const terms = collectHighlightTerms("<script>pdf+</script>");
    const segments = splitHighlightSegments(
      "Export a selectable PDF or Word (.docx) with <script>pdf+</script>",
      terms
    );
    expect(segments.some((seg) => seg.matched)).toBe(true);
    expect(segments.map((seg) => seg.text).join("")).toBe(
      "Export a selectable PDF or Word (.docx) with <script>pdf+</script>"
    );

    // Resolving deep-link IDs and legacy aliases safely
    expect(resolveHelpDeepLinkId("#download-pdf")).toBe("download-pdf");
    expect(resolveHelpDeepLinkId("#set-change-password")).toBe("set-password");
    expect(resolveHelpDeepLinkId("#nonexistent-id-999")).toBeNull();
  });

  it("renders refined search input, category pills, Title Case category headers, copy-link buttons, and conditional support section", () => {
    const withoutSupport = renderToStaticMarkup(
      createElement(ThemeProvider, null, createElement(HelpCenterWorkspace))
    );
    expect(withoutSupport).toContain(
      'placeholder="Search questions, features and solutions..."'
    );
    expect(withoutSupport).toContain('aria-label="Help categories"');
    expect(withoutSupport).toContain(">Getting Started<");
    expect(withoutSupport).toContain(">Resume Builder<");
    expect(withoutSupport).toContain(">Export<");
    expect(withoutSupport).toContain(">Sharing<");
    expect(withoutSupport).toContain(">Account<");
    expect(withoutSupport).toContain("Copy link");
    expect(withoutSupport).not.toContain("Home &gt; Help");
    expect(withoutSupport).not.toContain("Still need help?");

    const withSupport = renderToStaticMarkup(
      createElement(
        ThemeProvider,
        null,
        createElement(HelpCenterWorkspace, {
          supportHref: "mailto:support@skillbridge.test",
        })
      )
    );
    expect(withSupport).toContain("Still need help?");
    expect(withSupport).toContain("Can&#x27;t find what you&#x27;re looking for?");
    expect(withSupport).toContain('href="mailto:support@skillbridge.test"');
    expect(withSupport).toContain("Contact support");
  });

  it("validates SUPPORT_EMAIL cleanly before exposing contact actions", () => {
    vi.stubEnv("SUPPORT_EMAIL", "");
    expect(getSupportEmail()).toBeUndefined();

    vi.stubEnv("SUPPORT_EMAIL", "invalid-address");
    expect(getSupportEmail()).toBeUndefined();

    vi.stubEnv("SUPPORT_EMAIL", "help@resumebuddy.test?subject=inject");
    expect(getSupportEmail()).toBeUndefined();

    vi.stubEnv("SUPPORT_EMAIL", "  support@resumebuddy.test  ");
    expect(getSupportEmail()).toBe("support@resumebuddy.test");
  });
});
