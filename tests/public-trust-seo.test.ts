import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import MarketingInfoPage, {
  generateMetadata as infoMetadata,
} from "@/app/(marketing)/[info]/page";
import GuidesHubPage, { metadata as guidesMetadata } from "@/app/guides/page";
import GuideDetailPage, {
  generateMetadata as guideMetadata,
} from "@/app/guides/[slug]/page";
import { metadata as helpMetadata } from "@/app/help/page";
import HowItWorksPage, { metadata as howItWorksMetadata } from "@/app/how-it-works/page";
import { GET as getLlmsTxt } from "@/app/llms.txt/route";
import HomePage, { metadata as homeMetadata } from "@/app/page";
import { metadata as previewMetadata } from "@/app/preview/page";
import ResumeExamplesPage, { metadata as examplesMetadata } from "@/app/resume-examples/page";
import { SITE_VIEWPORT } from "@/lib/seo/metadata";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { PRODUCTION_ORIGIN, resolveCanonicalOrigin } from "@/lib/config/site";
import { RESUME_GUIDES } from "@/lib/content/guides";
import { HOME_FAQS } from "@/lib/content/public-facts";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
  }),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

function renderWithTheme(node: ReactNode): string {
  return renderToStaticMarkup(createElement(ThemeProvider, null, node));
}

function countH1(html: string): number {
  return html.match(/<h1\b/gi)?.length ?? 0;
}

describe("Public Website Intelligence, SEO, AEO, GEO & Trust Architecture", () => {
  it("prevents localhost or preview hostnames from becoming canonical origin", () => {
    expect(resolveCanonicalOrigin("http://127.0.0.1:3100")).toBe(PRODUCTION_ORIGIN);
    expect(resolveCanonicalOrigin("http://localhost:3000")).toBe(PRODUCTION_ORIGIN);
    expect(resolveCanonicalOrigin("invalid-url")).toBe(PRODUCTION_ORIGIN);
    expect(resolveCanonicalOrigin(PRODUCTION_ORIGIN)).toBe(PRODUCTION_ORIGIN);
  });

  it("renders `/` with one clear H1, plain copy, synthetic tailoring demo, Organization+FAQ schema, and zero AI clichés", () => {
    const html = renderWithTheme(createElement(HomePage));

    expect(countH1(html)).toBe(1);
    expect(html).toContain("Build a resume that fits the job.");
    expect(html).toContain(
      "Add your experience once, create different resumes for different roles, and review every AI suggestion before you use it."
    );
    expect(html).toContain("Build my resume");
    expect(html).toContain("See a sample resume");

    // No generic SaaS cliché phrases or fabricated rating markup
    expect(html).not.toMatch(
      /Unlock your potential|Unlock better opportunities|Revolutionize your career|Supercharge your job search|Seamlessly transform|AI-powered magic|dream job instantly|Guaranteed ATS|Beat every ATS|aggregateRating|"Review"/i
    );
    expect(html).not.toContain('"@type":"Person"');

    // Entity graph + visible FAQ parity
    expect(html).toContain('"@type":"Organization"');
    expect(html).toContain('"@type":"WebSite"');
    expect(html).toContain('"@type":"WebApplication"');
    expect(html).toContain('"@type":"FAQPage"');
    for (const faq of HOME_FAQS) {
      expect(html).toContain(faq.question);
    }
  });

  it("renders substantive public pages (/about, /how-it-works, /resume-examples, /guides, and all 8 guides) with exactly 1 H1 and valid schema", async () => {
    const aboutEl = await MarketingInfoPage({ params: Promise.resolve({ info: "about" }) });
    const aboutHtml = renderWithTheme(aboutEl);
    expect(countH1(aboutHtml)).toBe(1);
    expect(aboutHtml).toContain("About Resume Buddy");
    expect(aboutHtml).toContain("SkillBridge");
    expect(aboutHtml).toContain('"@type":"AboutPage"');
    expect(aboutHtml).not.toMatch(/founded in \d{4}|ISO 27001|SOC 2/i);

    const privacyEl = await MarketingInfoPage({ params: Promise.resolve({ info: "privacy" }) });
    const privacyHtml = renderWithTheme(privacyEl);
    expect(countH1(privacyHtml)).toBe(1);
    expect(privacyHtml).toContain("Tailoring (/api/tailor)");
    expect(privacyHtml).toContain("noindex");
    expect(privacyHtml).not.toMatch(/end-to-end encrypted|zero data retention/i);

    const contactEl = await MarketingInfoPage({ params: Promise.resolve({ info: "contact" }) });
    const contactHtml = renderWithTheme(contactEl);
    expect(countH1(contactHtml)).toBe(1);
    expect(contactHtml).toContain('"@type":"ContactPage"');

    const hiwHtml = renderWithTheme(createElement(HowItWorksPage));
    expect(countH1(hiwHtml)).toBe(1);
    expect(hiwHtml).toContain("How Resume Buddy Works");

    const examplesHtml = renderWithTheme(createElement(ResumeExamplesPage));
    expect(countH1(examplesHtml)).toBe(1);
    expect(examplesHtml).toContain("synthetic examples");

    const guidesHubHtml = renderWithTheme(createElement(GuidesHubPage));
    expect(countH1(guidesHubHtml)).toBe(1);

    expect(RESUME_GUIDES.length).toBe(8);
    for (const guide of RESUME_GUIDES) {
      const el = await GuideDetailPage({ params: Promise.resolve({ slug: guide.slug }) });
      const html = renderWithTheme(el);
      expect(countH1(html), `${guide.slug} should have 1 H1`).toBe(1);
      expect(html).toContain('"@type":"Article"');
      expect(html).toContain('"@type":"BreadcrumbList"');
      expect(html).toContain("Direct answer");
      const meta = await guideMetadata({ params: Promise.resolve({ slug: guide.slug }) });
      expect(meta.alternates?.canonical).toBe(`/guides/${guide.slug}`);
    }

    const aboutMeta = await infoMetadata({ params: Promise.resolve({ info: "about" }) });
    expect(aboutMeta.alternates?.canonical).toBe("/about");

    for (const meta of [
      homeMetadata,
      previewMetadata,
      howItWorksMetadata,
      guidesMetadata,
      examplesMetadata,
      helpMetadata,
      aboutMeta,
    ]) {
      const images = Array.isArray(meta.openGraph?.images)
        ? meta.openGraph?.images
        : meta.openGraph?.images
          ? [meta.openGraph.images]
          : [];
      expect(images.length).toBeGreaterThanOrEqual(1);
      expect(JSON.stringify(images[0])).toContain("/opengraph-image");
      expect(meta.twitter).toMatchObject({ card: "summary_large_image" });
    }
    expect(Array.isArray(SITE_VIEWPORT.themeColor)).toBe(true);
  });

  it("configures robots.txt, sitemap.xml, and llms.txt cleanly excluding private paths", async () => {
    const robotsCfg = robots();
    const rules = Array.isArray(robotsCfg.rules) ? robotsCfg.rules : [robotsCfg.rules];
    expect(rules.length).toBeGreaterThanOrEqual(3);
    for (const r of rules) {
      const disallow = Array.isArray(r.disallow) ? r.disallow : [r.disallow];
      expect(disallow).toContain("/dashboard");
      expect(disallow).toContain("/api/");
      expect(disallow).toContain("/resumes/");
      expect(disallow).toContain("/settings");
    }

    const entries = await sitemap();
    const urls = entries.map((e) => e.url);
    for (const expectedPath of [
      "/",
      "/how-it-works",
      "/preview",
      "/resume-examples",
      "/guides",
      "/about",
      "/help",
      "/privacy",
      "/terms",
      "/contact",
      ...RESUME_GUIDES.map((g) => `/guides/${g.slug}`),
    ]) {
      expect(urls.some((u) => new URL(u).pathname === expectedPath), `Missing ${expectedPath} in sitemap`).toBe(true);
    }
    expect(urls.some((u) => u.includes("/dashboard") || u.includes("/sign-in") || u.includes("/templates"))).toBe(false);

    const llmsRes = getLlmsTxt();
    expect(llmsRes.status).toBe(200);
    const body = await llmsRes.text();
    expect(body).toContain("/how-it-works");
    expect(body).toContain("/guides/ats-friendly-resume");
    expect(body).not.toContain("/dashboard");
  });
});
