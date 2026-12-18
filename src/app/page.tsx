import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { AuthAwareLink } from "@/components/home/AuthAwareLink";
import { HomeFooter } from "@/components/home/HomeFooter";
import { HomeHeader } from "@/components/home/HomeHeader";
import { HomeStudioShowcase } from "@/components/home/HomeStudioShowcase";
import { HomeThemeSwitcher } from "@/components/home/HomeThemeSwitcher";
import { LandingAccess } from "@/components/home/LandingAccess";
import { SITE_DESCRIPTION, SITE_URL } from "@/lib/config/site";
import "@/components/home/home-redesign.css";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Resume Buddy by SkillBridge",
    description: SITE_DESCRIPTION,
  },
};

const PROOF_METRICS = [
  ["01", "Permanent Profile", "Saved history never overwritten by job drafts"],
  ["02", "8 A4 Templates", "Switch layouts anytime with Auto-Fit Page 1"],
  ["03", "Private Links", "Revocable share URLs with hidden contact toggles"],
] as const;

const CAPABILITIES = [
  {
    index: "01",
    title: "Strict Grounding, Zero Fabrication",
    detail:
      "AI tailoring selects and prioritizes verified entries from your profile. Suggested wording rewrites appear side by side so you approve every change before saving.",
  },
  {
    index: "02",
    title: "Eight Layouts Without Re-Entry",
    detail:
      "Move between Classic ATS, Technical, Executive, Minimal, Student, Creative, and Portfolio Two-Column A4 while preserving every project, skill, and metric.",
  },
  {
    index: "03",
    title: "Real Selectable-Text A4 PDFs",
    detail:
      "Export crisp white A4 documents directly from your browser with selectable typography aligned identically across desktop, mobile preview, and public share links.",
  },
  {
    index: "04",
    title: "Deterministic ATS Gap Checks",
    detail:
      "Inspect keyword coverage, matched skills, and missing job terms directly inside the studio before you apply — no inflated scores or opaque guesswork.",
  },
] as const;

const FAQS = [
  [
    "Do I need an account?",
    "Yes. Sign in with Google or email to save your career profile, import or tailor resumes, and access your work from any device.",
  ],
  [
    "Do I need a job description?",
    "Only for job-specific tailoring. You can write or import a resume yourself and export it as an A4 PDF at any time.",
  ],
  [
    "What can I import?",
    "Use a text-selectable PDF, a Word DOCX up to 4 MiB, or paste your resume text. Review every extracted detail before building your base resume.",
  ],
  [
    "Will the templates work with an ATS?",
    "Classic ATS and single-column layouts keep standard headings and pure selectable text. ATS match feedback is a deterministic keyword estimate, not an employer guarantee.",
  ],
  [
    "What happens to my resume and career profile?",
    "Your drafts stay private until you publish a link. You can revoke share links, delete individual drafts, or delete your entire account permanently in Settings.",
  ],
] as const;

export default function HomePage() {
  const structuredData = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Resume Buddy by SkillBridge",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description: SITE_DESCRIPTION,
    url: SITE_URL.href,
  }).replace(/</g, "\\u003c");

  return (
    <div className="rb-home-scope min-h-screen bg-canvas text-ink selection:bg-primary selection:text-primary-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: structuredData }}
      />

      <HomeHeader />

      <main id="main-content" className="relative isolate overflow-x-clip">
        {/* Quiet editorial top radial illumination & delicate drafting rings */}
        <div
          aria-hidden="true"
          className="rb-home-hero-backdrop pointer-events-none absolute inset-x-0 top-0 -z-10 h-[560px]"
        />
        <div
          aria-hidden="true"
          className="rb-home-orbital-ring pointer-events-none absolute top-[-140px] left-1/2 -z-10 h-[720px] w-[720px] -translate-x-1/2 rounded-full border sm:h-[980px] sm:w-[980px]"
        />
        <div
          aria-hidden="true"
          className="rb-home-orbital-ring-accent pointer-events-none absolute top-[-60px] left-1/2 -z-10 hidden h-[640px] w-[640px] -translate-x-1/2 rounded-full border lg:block"
        />

        {/* Hero Split Composition */}
        <section
          id="features"
          aria-labelledby="hero-heading"
          className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-8 pb-14 sm:px-6 sm:pt-12 sm:pb-20 lg:px-8 lg:pt-20 lg:pb-32"
        >
          <div className="grid items-start gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
            {/* Left Editorial Pitch */}
            <div className="min-w-0 space-y-6 lg:col-span-7">
              <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-muted sm:text-xs sm:tracking-[0.14em]">
                <span
                  aria-hidden="true"
                  className="inline-block size-1.5 shrink-0 rounded-full bg-primary"
                />
                Career Vault · Grounded AI · A4 PDF
              </p>

              <h1
                id="hero-heading"
                className="font-display text-4xl leading-[1.06] font-bold tracking-[-0.03em] text-balance sm:text-5xl lg:text-[3.4rem]"
              >
                One permanent profile.{" "}
                <span className="text-ink-muted dark:text-zinc-400">
                  Tailored resumes{" "}
                </span>
                <span className="text-accent dark:text-[#34D399]">
                  for every role.
                </span>
              </h1>

              <p className="max-w-[54ch] text-base leading-relaxed text-ink-muted sm:text-[1.0625rem]">
                Record your experience once in a private career vault. Import existing resumes, tailor verified job drafts, auto-fit clean A4 PDFs, and share links under your full control.
              </p>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pt-1">
                <AuthAwareLink
                  href="/create"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-ink shadow-sm shadow-primary/20 transition-colors duration-150 hover:bg-primary-hover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                >
                  <span>Create My Resume</span>
                  <ArrowRight aria-hidden="true" className="size-4" />
                </AuthAwareLink>

                <Link
                  href="/preview"
                  prefetch={false}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-ink-muted underline-offset-4 transition-colors duration-150 hover:text-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
                >
                  <span>Explore 8 templates</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>

              <dl className="rb-home-divider grid gap-4 border-t pt-6 sm:grid-cols-3 sm:gap-5">
                {PROOF_METRICS.map(([num, label, desc]) => (
                  <div key={num} className="min-w-0 space-y-1">
                    <dt className="flex items-center gap-2 font-display text-xs font-bold tracking-tight text-ink">
                      <span className="font-mono text-[11px] font-semibold text-accent dark:text-emerald-300">
                        {num}
                      </span>
                      <span>{label}</span>
                    </dt>
                    <dd className="text-xs leading-5 text-ink-muted">{desc}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Right Clean Workspace Auth Entry */}
            <aside
              aria-label="Workspace access"
              className="min-w-0 lg:col-span-5"
            >
              <LandingAccess />
            </aside>
          </div>
        </section>

        {/* Interactive Workflow & Template Preview Stage */}
        <section
          id="how-it-works"
          aria-labelledby="studio-workflow-heading"
          className="rb-home-divider border-t"
        >
          <div className="mx-auto max-w-6xl scroll-mt-24 px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
            <div className="mb-8 flex flex-col justify-between gap-4 sm:mb-10 sm:flex-row sm:items-end">
              <div className="max-w-2xl space-y-2">
                <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-accent dark:text-emerald-300">
                  Studio Workflow
                </p>
                <h2
                  id="studio-workflow-heading"
                  className="font-display text-2xl font-bold tracking-tight text-balance sm:text-3xl lg:text-[2.125rem]"
                >
                  From raw resume history to submission-ready A4{" "}
                  <span className="text-ink-muted dark:text-zinc-400">
                    without fighting margins or inventing facts.
                  </span>
                </h2>
              </div>

              <Link
                href="/preview"
                prefetch={false}
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 text-sm font-semibold text-ink underline-offset-4 transition-colors duration-150 hover:text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 dark:hover:text-emerald-300"
              >
                <span>Open Template Gallery</span>
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>

            <HomeStudioShowcase />
          </div>
        </section>

        {/* Hairline 2-Column Architectural Capabilities Grid */}
        <section
          id="templates"
          aria-labelledby="capabilities-heading"
          className="rb-home-divider border-t"
        >
          <div className="mx-auto max-w-6xl scroll-mt-24 px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
            <div className="mb-8 max-w-2xl space-y-2 sm:mb-10">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
                Designed for Precision
              </p>
              <h2
                id="capabilities-heading"
                className="font-display text-2xl font-bold tracking-tight text-balance sm:text-3xl"
              >
                Built like a document tool,{" "}
                <span className="text-ink-muted dark:text-zinc-400">
                  not a bloated AI wrapper.
                </span>
              </h2>
            </div>

            <div className="rb-home-divider grid overflow-hidden rounded-3xl border bg-surface/90 md:grid-cols-2 dark:bg-surface/75">
              {CAPABILITIES.map((item, idx) => (
                <article
                  key={item.index}
                  className={`rb-home-divider p-6 sm:p-8 ${
                    idx % 2 === 1 ? "md:border-l" : ""
                  } ${idx >= 2 ? "border-t" : idx === 1 ? "border-t md:border-t-0" : ""}`}
                >
                  <span className="font-mono text-xs font-semibold text-accent dark:text-emerald-300">
                    {item.index}
                  </span>
                  <h3 className="mt-3 font-display text-lg font-bold tracking-tight text-ink">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    {item.detail}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Quiet Editorial FAQ */}
        <section
          id="home-faq"
          aria-labelledby="home-faq-heading"
          className="rb-home-divider border-t"
        >
          <div className="mx-auto max-w-6xl scroll-mt-24 px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
            <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
              <div className="space-y-3 lg:col-span-5">
                <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  Questions
                </p>
                <h2
                  id="home-faq-heading"
                  className="font-display text-2xl font-bold tracking-tight text-balance sm:text-3xl"
                >
                  Frequently asked questions
                </h2>
                <p className="max-w-sm text-sm leading-relaxed text-ink-muted">
                  Need help importing an older CV or managing shared links? Visit the{" "}
                  <Link
                    href="/help"
                    prefetch={false}
                    className="font-semibold text-ink underline underline-offset-4 transition-colors duration-150 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 dark:hover:text-emerald-300"
                  >
                    Help Guide
                  </Link>{" "}
                  or start building directly.
                </p>
              </div>

              <div className="rb-home-faq rb-home-divider divide-y border-t lg:col-span-7">
                {FAQS.map(([question, answer]) => (
                  <details key={question} className="group">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 rounded-lg py-4 text-left text-sm font-semibold text-ink transition-colors duration-150 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 dark:hover:text-emerald-300 sm:text-[15px]">
                      <span>{question}</span>
                      <Plus
                        aria-hidden="true"
                        className="rb-home-faq-plus size-4 shrink-0 text-ink-muted transition-transform duration-150 group-hover:text-accent dark:group-hover:text-emerald-300"
                      />
                    </summary>
                    <p className="max-w-[62ch] pb-4 text-sm leading-relaxed text-ink-muted">
                      {answer}
                    </p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <HomeFooter />
      <HomeThemeSwitcher />
    </div>
  );
}
