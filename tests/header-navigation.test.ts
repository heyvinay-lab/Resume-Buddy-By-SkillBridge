import { createElement, type ComponentType, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HomeThemeSwitcher } from "@/components/home/HomeThemeSwitcher";
import { AuthHeader } from "@/components/navigation/AuthHeader";
import { BrandIdentity } from "@/components/navigation/BrandIdentity";
import { ContextualPageHeader } from "@/components/navigation/ContextualPageHeader";
import { HeaderFrame } from "@/components/navigation/HeaderFrame";
import { MARKETING_NAV_LINKS } from "@/components/navigation/MarketingNavClient";
import { PublicResumeHeader } from "@/components/navigation/PublicResumeHeader";
import {
  WORKSPACE_NAV_ITEMS,
  isWorkspaceNavActive,
} from "@/components/navigation/WorkspaceHeader";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import {
  AUTH_HINT_STORAGE_KEY,
  readAuthHint,
  subscribeAuthHint,
  writeAuthHint,
} from "@/lib/auth/session-hint";

describe("Unified Header & Navigation Architecture", () => {
  it("maps workspace active routes accurately across primary and nested pages", () => {
    expect(isWorkspaceNavActive("/dashboard", "/dashboard")).toBe(true);
    expect(isWorkspaceNavActive("/dashboard", "/create")).toBe(true);
    expect(isWorkspaceNavActive("/dashboard", "/tailor")).toBe(true);
    expect(isWorkspaceNavActive("/dashboard", "/resumes/abc-123")).toBe(true);
    expect(isWorkspaceNavActive("/dashboard", "/profile")).toBe(false);

    expect(isWorkspaceNavActive("/profile", "/profile")).toBe(true);
    expect(isWorkspaceNavActive("/profile", "/master-bank")).toBe(true);
    expect(isWorkspaceNavActive("/profile", "/published")).toBe(false);

    expect(isWorkspaceNavActive("/preview", "/preview")).toBe(true);
    expect(isWorkspaceNavActive("/preview", "/dashboard")).toBe(false);

    expect(isWorkspaceNavActive("/published", "/published")).toBe(true);
    expect(isWorkspaceNavActive("/published", "/dashboard")).toBe(false);
  });

  it("keeps marketing and workspace navigation grounded strictly in real routes", () => {
    expect(MARKETING_NAV_LINKS.map((item) => item.label)).toEqual([
      "Features",
      "Templates",
      "How it works",
      "FAQ",
    ]);
    expect(MARKETING_NAV_LINKS.map((item) => item.href)).toEqual([
      "/#features",
      "/preview",
      "/#how-it-works",
      "/#home-faq",
    ]);

    expect(WORKSPACE_NAV_ITEMS.map((item) => item.label)).toEqual([
      "My Resumes",
      "Career Profile",
      "Templates",
      "Published Resumes",
    ]);
    expect(WORKSPACE_NAV_ITEMS.map((item) => item.href)).toEqual([
      "/dashboard",
      "/profile",
      "/preview",
      "/published",
    ]);
  });

  it("renders accessible brand identity, skip link, and contextual breadcrumbs", () => {
    const brandHtml = renderToStaticMarkup(
      createElement(BrandIdentity, { href: "/", bylineVisibility: "always" })
    );
    expect(brandHtml).toContain("Resume Buddy");
    expect(brandHtml).toContain("by SkillBridge");
    expect(brandHtml).toContain('href="/"');

    const Frame = HeaderFrame as ComponentType<{
      skipToId?: string;
      maxWidth?: "6xl" | "7xl";
      children?: ReactNode;
    }>;
    const headerFrameHtml = renderToStaticMarkup(
      createElement(
        Frame,
        { skipToId: "main-content", maxWidth: "6xl" },
        createElement("span", null, "Nav")
      )
    );
    expect(headerFrameHtml).toContain('href="#main-content"');
    expect(headerFrameHtml).toContain("Skip to content");

    const contextualHtml = renderToStaticMarkup(
      createElement(ContextualPageHeader, {
        breadcrumbs: [
          { label: "Dashboard", href: "/dashboard" },
          { label: "Career Profile" },
        ],
        title: "Career Profile",
        subtitle: "Manage reusable experience bullets.",
      })
    );
    expect(contextualHtml).toContain('aria-label="Breadcrumb"');
    expect(contextualHtml).toContain('aria-current="page"');
    expect(contextualHtml).toContain("<h1");
    expect(contextualHtml).toContain("Career Profile");
  });

  it("renders minimal AuthHeader without guest links and respects PublicResumeHeader privacy", () => {
    const ThemeWrap = ThemeProvider as ComponentType<{ children?: ReactNode }>;
    const authHtml = renderToStaticMarkup(
      createElement(ThemeWrap, null, createElement(AuthHeader))
    );
    expect(authHtml).toContain('href="/"');
    expect(authHtml).toContain("Back to home");
    expect(authHtml).toContain("Resume Buddy");
    expect(authHtml).not.toMatch(/guest/i);

    const hiddenNameHtml = renderToStaticMarkup(
      createElement(
        ThemeWrap,
        null,
        createElement(PublicResumeHeader, {
          candidateName: null,
          allowPdf: false,
        })
      )
    );
    expect(hiddenNameHtml).toContain("Shared resume");
    expect(hiddenNameHtml).not.toContain("Save as PDF");

    const liveWithPdfHtml = renderToStaticMarkup(
      createElement(
        ThemeWrap,
        null,
        createElement(PublicResumeHeader, {
          candidateName: "Jordan Candidate",
          allowPdf: true,
        })
      )
    );
    expect(liveWithPdfHtml).toContain("Jordan Candidate");
    expect(liveWithPdfHtml).toContain("Save as PDF");
    expect(liveWithPdfHtml).toContain("Shared via");
    expect(liveWithPdfHtml).toContain("rounded-full");
    expect(liveWithPdfHtml).toContain("pointer-events-none");
    expect(liveWithPdfHtml).toContain("backdrop-blur-md");
  });

  it("renders compact global floating Light/Dark theme pill without top-bar clutter", () => {
    const ThemeWrap = ThemeProvider as ComponentType<{ children?: ReactNode }>;
    const pillHtml = renderToStaticMarkup(
      createElement(ThemeWrap, null, createElement(HomeThemeSwitcher))
    );
    expect(pillHtml).toContain('role="radiogroup"');
    expect(pillHtml).toContain('aria-label="Color theme"');
    expect(pillHtml).toContain('aria-label="Light"');
    expect(pillHtml).toContain('aria-label="Dark"');
    expect(pillHtml).toContain("h-7 w-7");
    expect(pillHtml).toContain("print:hidden");
  });

  it("handles auth session hints safely in SSR and browser storage contexts", () => {
    expect(readAuthHint()).toBe(false);
    expect(() => writeAuthHint(true)).not.toThrow();

    const store = new Map<string, string>();
    const dispatchEvent = vi.fn();
    const addEventListener = vi.fn();
    const removeEventListener = vi.fn();

    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        },
        removeItem: (key: string) => {
          store.delete(key);
        },
      },
      dispatchEvent,
      addEventListener,
      removeEventListener,
    });

    try {
      expect(readAuthHint()).toBe(false);
      writeAuthHint(true);
      expect(store.get(AUTH_HINT_STORAGE_KEY)).toBe("1");
      expect(readAuthHint()).toBe(true);
      expect(dispatchEvent).toHaveBeenCalledTimes(1);

      const unsubscribe = subscribeAuthHint(() => {});
      expect(addEventListener).toHaveBeenCalledTimes(2);
      unsubscribe();
      expect(removeEventListener).toHaveBeenCalledTimes(2);

      writeAuthHint(false);
      expect(readAuthHint()).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
