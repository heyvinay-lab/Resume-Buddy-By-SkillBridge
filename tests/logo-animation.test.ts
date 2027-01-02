import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import WorkspaceLoading from "@/app/(workspace)/loading";
import { BrandIdentity } from "@/components/navigation/BrandIdentity";
import { BrandLoader } from "@/components/ui/BrandLoader";
import { Logo } from "@/components/ui/Logo";

describe("Logo Animation & Brand Loading System", () => {
  it("renders three animated SVG geometry groups across static, entrance, and loading states", () => {
    const staticHtml = renderToStaticMarkup(createElement(Logo, { size: 24 }));
    expect(staticHtml).toContain("rb-logo-group-spine");
    expect(staticHtml).toContain("rb-logo-group-top");
    expect(staticHtml).toContain("rb-logo-group-bottom");
    expect(staticHtml).not.toContain('data-motion="loading"');

    const entranceHtml = renderToStaticMarkup(
      createElement(Logo, { size: 28, motion: "entrance" })
    );
    expect(entranceHtml).toContain('data-motion="entrance"');

    const loadingHtml = renderToStaticMarkup(
      createElement(Logo, { size: 34, motion: "loading" })
    );
    expect(loadingHtml).toContain('data-motion="loading"');
    expect(loadingHtml).toContain('fill="#34D399"');
  });

  it("applies subtle wordmark reveal only when BrandIdentity mounts with entrance motion", () => {
    const entranceIdentity = renderToStaticMarkup(
      createElement(BrandIdentity, { href: "/", animateLogo: "entrance" })
    );
    expect(entranceIdentity).toContain("rb-brand-wordmark-enter");
    expect(entranceIdentity).toContain('data-motion="entrance"');

    const staticIdentity = renderToStaticMarkup(
      createElement(BrandIdentity, { href: "/", animateLogo: "none" })
    );
    expect(staticIdentity).not.toContain("rb-brand-wordmark-enter");
  });

  it("renders accessible BrandLoader across all variants and Next.js route loading", () => {
    for (const variant of ["screen", "card", "pill", "inline"] as const) {
      const html = renderToStaticMarkup(
        createElement(BrandLoader, { variant, label: "Syncing workspace" })
      );
      expect(html).toContain('role="status"');
      expect(html).toContain('data-motion="loading"');
      expect(html).toContain("Syncing workspace");
    }

    const appLoadingHtml = renderToStaticMarkup(createElement(WorkspaceLoading));
    expect(appLoadingHtml).toContain('role="status"');
    expect(appLoadingHtml).toContain("Loading Resume Buddy");
    expect(appLoadingHtml).toContain("by SkillBridge");
    expect(appLoadingHtml).toContain('data-motion="loading"');
  });

  it("defines GPU-composited keyframes and reduced-motion safeguards in globals.css", () => {
    const css = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/globals.css"),
      "utf8"
    );
    expect(css).toContain("--ease-expo");
    expect(css).toContain("@keyframes rb-logo-load-spine");
    expect(css).toContain("@keyframes rb-logo-load-top");
    expect(css).toContain("@keyframes rb-logo-load-bottom");
    expect(css).toContain("@keyframes rb-logo-halo-breathe");
    expect(css).toContain("@keyframes rb-brand-wordmark-enter");
    expect(css).toContain("@keyframes rb-logo-reduced-pulse");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
  });
});
