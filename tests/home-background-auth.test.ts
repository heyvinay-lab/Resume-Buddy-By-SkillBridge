import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "@/app/page";
import { ThemeProvider } from "@/components/theme/ThemeProvider";

const mockAuthState = {
  value: null as { user: { uid: string; email: string } | null; loading: boolean } | null,
};

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
  }),
}));

vi.mock("@/components/auth/AuthProvider", async () => {
  const actual = await vi.importActual<
    typeof import("@/components/auth/AuthProvider")
  >("@/components/auth/AuthProvider");
  return {
    ...actual,
    useOptionalAuth: () => mockAuthState.value,
    useAuth: () =>
      mockAuthState.value ?? {
        user: null,
        loading: false,
        isConfigured: true,
        signOut: vi.fn(),
      },
  };
});

import {
  AUTH_TAILORING_HEADING,
  HomeTailoringHeading,
  UNAUTH_TAILORING_HEADING,
} from "@/components/home/HomeTailoringHeading";
import { HomeThemeSwitcher } from "@/components/home/HomeThemeSwitcher";
import { AccountMenu } from "@/components/navigation/AccountMenu";

describe("Homepage Restored Background, Auth-Aware Heading & Design Preservation Rule", () => {
  beforeEach(() => {
    mockAuthState.value = null;
  });

  it("restores editorial radial glow and concentric drafting rings non-intrusively on `/`", () => {
    const html = renderToStaticMarkup(
      createElement(ThemeProvider, null, createElement(HomePage))
    );

    expect(html).toContain("rb-home-scope relative isolate min-h-screen overflow-x-clip");
    expect(html).toContain('id="main-content" class="relative overflow-x-clip"');
    const headerIdx = html.indexOf("<header");
    expect(headerIdx).toBeGreaterThan(-1);
    expect(html.indexOf("rb-home-hero-backdrop")).toBeGreaterThan(-1);
    expect(html.indexOf("rb-home-hero-backdrop")).toBeLessThan(headerIdx);
    expect(html.indexOf("rb-home-orbital-ring")).toBeGreaterThan(-1);
    expect(html.indexOf("rb-home-orbital-ring")).toBeLessThan(headerIdx);
    expect(html.indexOf("rb-home-orbital-ring-accent")).toBeGreaterThan(-1);
    expect(html.indexOf("rb-home-orbital-ring-accent")).toBeLessThan(headerIdx);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("pointer-events-none");
    expect(html).toContain("print:hidden");
    expect(html).toContain(UNAUTH_TAILORING_HEADING);
    // Regression guard (UI-01): HomeStudioShowcase must render once in `#how-it-works`, never duplicated inside hidden hero `<details>`
    expect(html).not.toContain('<details class="sm:hidden">');
    expect(html.match(/Kabir Verma \(Synthetic Example\)/g)?.length ?? 0).toBe(1);

    const css = fs.readFileSync(
      path.join(process.cwd(), "src/components/home/home-redesign.css"),
      "utf8"
    );
    expect(css).toContain("--rb-home-glow:");
    expect(css).toContain("--rb-home-ring:");
    expect(css).toContain("--rb-home-ring-accent:");
    expect(css).toContain(".rb-home-hero-backdrop");
    expect(css).toContain(".rb-home-orbital-ring");
    expect(css).toContain(".rb-home-orbital-ring-accent");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("@media print");
  });

  it("switches the demo section heading based on authentication state", () => {
    mockAuthState.value = { user: null, loading: false };
    const signedOutHtml = renderToStaticMarkup(createElement(HomeTailoringHeading));
    expect(signedOutHtml).toBe(UNAUTH_TAILORING_HEADING);

    mockAuthState.value = {
      user: { uid: "user-123", email: "member@example.com" },
      loading: false,
    };
    const signedInHtml = renderToStaticMarkup(createElement(HomeTailoringHeading));
    expect(signedInHtml).toBe(AUTH_TAILORING_HEADING);
    expect(signedInHtml).not.toContain("before you sign in");
  });

  it("hides bottom corner theme switcher when authenticated and renders AccountMenu trigger cleanly", () => {
    mockAuthState.value = {
      user: { uid: "user-123", email: "member@example.com" },
      loading: false,
    };
    const signedInSwitcher = renderToStaticMarkup(
      createElement(ThemeProvider, null, createElement(HomeThemeSwitcher))
    );
    expect(signedInSwitcher).toBe("");

    const accountHtml = renderToStaticMarkup(
      createElement(ThemeProvider, null, createElement(AccountMenu))
    );
    expect(accountHtml).toContain("Account menu ");
    expect(accountHtml).toContain(">member<");
    expect(accountHtml).toContain(">ME<");
  });

  it("documents the permanent Design Preservation Rule in AGENTS.md", () => {
    const agents = fs.readFileSync(path.join(process.cwd(), "AGENTS.md"), "utf8");
    expect(agents).toContain("Design Preservation Rule");
    expect(agents).toContain(".rb-home-hero-backdrop");
    expect(agents).toContain(".studio-desk-bg");
    expect(agents).toContain("#34D399");
  });
});
