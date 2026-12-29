import type { Metadata } from "next";
import { buildPublicMetadata } from "@/lib/seo/metadata";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { AuthAwareLink } from "@/components/home/AuthAwareLink";
import { HomeFooter } from "@/components/home/HomeFooter";
import { HomeHeader } from "@/components/home/HomeHeader";
import { HomeStudioShowcase } from "@/components/home/HomeStudioShowcase";
import { HomeTailoringHeading } from "@/components/home/HomeTailoringHeading";
import { LandingAccess } from "@/components/home/LandingAccess";
import { JsonLd } from "@/components/seo/JsonLd";
import { EDITORIAL_LAST_MODIFIED, SITE_DESCRIPTION } from "@/lib/config/site";
import { SYNTHETIC_CASE_STUDIES } from "@/lib/content/case-studies";
import { RESUME_GUIDES } from "@/lib/content/guides";
import { HOME_FAQS, PRODUCT_CAPABILITY_MATRIX } from "@/lib/content/public-facts";
import {
  buildApplicationNode,
  buildFaqNode,
  buildOrganizationNode,
  buildWebPageNode,
  buildWebsiteNode,
} from "@/lib/seo/schema";
import "@/components/home/home-redesign.css";

export const metadata: Metadata = buildPublicMetadata({
  title: "Resume Buddy by SkillBridge — Build a Resume That Fits the Job",
  ogTitle: "Resume Buddy by SkillBridge — Build a Resume That Fits the Job",
  description: SITE_DESCRIPTION,
  path: "/",
});

const FEATURED_GUIDES = RESUME_GUIDES.slice(0, 4);
const FEATURED_EXAMPLES = SYNTHETIC_CASE_STUDIES.slice(0, 3);

export default function HomePage() {
  const schemaGraph = [
    buildOrganizationNode(),
    buildWebsiteNode(),
    buildApplicationNode(),
    buildWebPageNode({
      urlPath: "/",
      name: "Resume Buddy by SkillBridge — Build a Resume That Fits the Job",
      description: SITE_DESCRIPTION,
      dateModified: EDITORIAL_LAST_MODIFIED.home,
    }),
    buildFaqNode("/", HOME_FAQS),
  ];

  return (
    <div className="rb-home-scope relative isolate min-h-screen overflow-x-clip bg-canvas text-ink selection:bg-primary selection:text-primary-ink">
      {/* Quiet editorial top radial illumination & delicate drafting rings (continuous behind header and hero) */}
      <div
        aria-hidden="true"
        className="rb-home-hero-backdrop pointer-events-none absolute inset-x-0 top-0 -z-10 h-[640px] print:hidden"
      />
      <div
        aria-hidden="true"
        className="rb-home-orbital-ring pointer-events-none absolute top-[-140px] left-1/2 -z-10 h-[720px] w-[720px] -translate-x-1/2 rounded-full border print:hidden sm:h-[980px] sm:w-[980px]"
      />
      <div
        aria-hidden="true"
        className="rb-home-orbital-ring-accent pointer-events-none absolute top-[-60px] left-1/2 -z-10 hidden h-[640px] w-[640px] -translate-x-1/2 rounded-full border print:hidden lg:block"
      />

      <JsonLd data={schemaGraph} />

      <HomeHeader />

      <main id="main-content" className="relative overflow-x-clip">
        {/* 1. Product-focused Hero + Direct Workspace Access */}
        <section
          aria-labelledby="hero-heading"
          className="mx-auto max-w-6xl px-4 pt-8 pb-12 sm:px-6 sm:pt-12 sm:pb-16 lg:px-8 lg:pt-16 lg:pb-20"
        >
          <div className="grid items-start gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
            <div className="min-w-0 space-y-5 lg:col-span-7">


              <h1
                id="hero-heading"
                className="font-display text-4xl leading-[1.08] font-bold tracking-[-0.03em] text-balance sm:text-5xl lg:text-[3.25rem]"
              >
                Build a resume that fits the job.
              </h1>

              <p className="max-w-[56ch] text-base leading-relaxed text-ink-muted sm:text-[1.0625rem]">
                Add your experience once, create different resumes for different roles, and review every AI suggestion before you use it.
              </p>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pt-1">
                <AuthAwareLink
                  href="/create"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-ink shadow-xs transition-colors duration-150 hover:bg-primary-hover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                >
                  <span>Build my resume</span>
                  <ArrowRight aria-hidden="true" className="size-4" />
                </AuthAwareLink>

                <Link
                  href="/preview"
                  prefetch={false}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-ink underline-offset-4 transition-colors duration-150 hover:text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 dark:hover:text-emerald-300"
                >
                  <span>See a sample resume</span>
                </Link>
              </div>

              <a
                href="#how-it-works"
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent underline-offset-4 hover:underline sm:hidden dark:text-emerald-300"
              >
                Try a tailoring example
              </a>
              <dl className="rb-home-divider grid gap-4 border-t pt-5 sm:grid-cols-3 sm:gap-5">
                <div className="min-w-0 space-y-1">
                  <dt className="font-display text-xs font-bold text-ink">
                    12-section Career Profile
                  </dt>
                  <dd className="text-xs leading-5 text-ink-muted">
                    Store education, projects, jobs, skills, and links once without rewriting old versions.
                  </dd>
                </div>
                <div className="min-w-0 space-y-1">
                  <dt className="font-display text-xs font-bold text-ink">
                    Evidence-checked AI diffs
                  </dt>
                  <dd className="text-xs leading-5 text-ink-muted">
                    Accept, edit, or reject every proposed phrasing change alongside missing requirement checks.
                  </dd>
                </div>
                <div className="min-w-0 space-y-1">
                  <dt className="font-display text-xs font-bold text-ink">
                    Selectable A4 &amp; DOCX export
                  </dt>
                  <dd className="text-xs leading-5 text-ink-muted">
                    Smart Auto Fit layout across web preview, print PDF, and revocable noindex share links.
                  </dd>
                </div>
              </dl>
            </div>

            <aside aria-label="Workspace access" className="min-w-0 lg:col-span-5">
              <LandingAccess />
            </aside>
          </div>
        </section>

        {/* 2. Interactive Tailoring & Diff Demonstration (No Login Required) */}
        <section
          id="how-it-works"
          aria-labelledby="demo-heading"
          className="rb-home-divider border-t"
        >
          <div className="mx-auto max-w-6xl scroll-mt-24 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
            <div className="mb-7 max-w-3xl space-y-2">
              <h2
                id="demo-heading"
                className="font-display text-2xl font-bold tracking-tight text-balance sm:text-3xl"
              >
                <HomeTailoringHeading />
              </h2>
              <p className="text-sm leading-relaxed text-ink-muted sm:text-base">
                Resume Buddy starts with what you have actually built or studied, checks missing job requirements transparently, and prepares an editable side-by-side draft without altering your saved Career Profile.
              </p>
            </div>

            <HomeStudioShowcase />
          </div>
        </section>

        {/* 3. How It Works + Career Profile + Verified Capabilities Table */}
        <section
          id="features"
          aria-labelledby="workflow-heading"
          className="rb-home-divider border-t"
        >
          <div className="mx-auto max-w-6xl scroll-mt-24 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <h2
                  id="workflow-heading"
                  className="font-display text-2xl font-bold tracking-tight sm:text-3xl"
                >
                  A Career Profile paired with independent drafts
                </h2>
                <p className="text-sm leading-relaxed text-ink-muted sm:text-[15px]">
                  Most resume editors force a compromise: overwrite your master document every week or manage messy duplicate files. Inside Resume Buddy, your permanent Career Profile stores verified education, projects, work history, certifications, achievements, languages, volunteering, and publications.
                </p>
                <p className="text-sm leading-relaxed text-ink-muted sm:text-[15px]">
                  Whenever you import a file (selectable PDF, Word .docx up to 4 MiB, or pasted text) or tailor for a posting, each resume stays an independent draft with its own layout, A4 or US Letter formatting, and share controls.
                </p>
                <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-sm">
                  <Link
                    href="/how-it-works"
                    prefetch={false}
                    className="font-semibold text-accent underline-offset-4 hover:underline dark:text-emerald-300"
                  >
                    Read the full workflow &amp; safeguards
                  </Link>
                  <Link
                    href="/about"
                    prefetch={false}
                    className="font-semibold text-ink underline-offset-4 hover:underline"
                  >
                    About Resume Buddy &amp; SkillBridge
                  </Link>
                </div>
              </div>

              <div className="min-w-0 lg:col-span-7">
                <div className="overflow-x-auto rounded-2xl border border-border bg-surface dark:border-white/[0.1]">
                  <table className="w-full border-collapse text-left text-xs sm:text-sm">
                    <caption className="sr-only">
                      Implemented Resume Buddy capabilities and practical boundaries
                    </caption>
                    <thead>
                      <tr className="border-b border-border bg-canvas/60 text-xs font-semibold text-ink dark:border-white/[0.08]">
                        <th scope="col" className="px-4 py-3">
                          Feature
                        </th>
                        <th scope="col" className="px-4 py-3">
                          What It Does Today
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Explicit Boundary
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/80 dark:divide-white/[0.08]">
                      {PRODUCT_CAPABILITY_MATRIX.map((row) => (
                        <tr key={row.capability} className="align-top">
                          <th scope="row" className="px-4 py-3 font-semibold text-ink">
                            {row.capability}
                          </th>
                          <td className="px-4 py-3 leading-relaxed text-ink-muted">
                            {row.implementedBehavior}
                          </td>
                          <td className="px-4 py-3 leading-relaxed text-ink-muted">
                            {row.boundary}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Privacy, Export Control & Trust Disclosures */}
        <section
          id="templates"
          aria-labelledby="privacy-export-heading"
          className="rb-home-divider border-t"
        >
          <div className="mx-auto max-w-6xl scroll-mt-24 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
            <div className="grid gap-8 md:grid-cols-2 lg:gap-12">
              <div className="space-y-3">
                <h2
                  id="privacy-export-heading"
                  className="font-display text-2xl font-bold tracking-tight"
                >
                  Clear export formats and owner-controlled links
                </h2>
                <p className="text-sm leading-relaxed text-ink-muted">
                  Export directly to selectable-text A4 or US Letter PDFs via the print pipeline or download editable Word (.docx) documents. Smart Auto Fit balances headings, body sizing, and margins without cutting text or converting your resume into an unsearchable image.
                </p>
                <p className="text-sm leading-relaxed text-ink-muted">
                  Published web resume links start turned off, receive random 32-character tokens, default to <code className="rounded bg-surface px-1.5 py-0.5 text-xs">noindex</code>, let you hide phone, email, location, or portfolio URLs, and can be rotated or revoked immediately from the editor or dashboard.
                </p>
                <p className="pt-1 text-sm">
                  <Link
                    href="/preview"
                    prefetch={false}
                    className="font-semibold text-accent underline-offset-4 hover:underline dark:text-emerald-300"
                  >
                    Inspect A4 typography and export controls in Templates preview
                  </Link>
                </p>
              </div>

              <div className="space-y-3">
                <h2 className="font-display text-2xl font-bold tracking-tight">
                  Privacy and AI request handling
                </h2>
                <p className="text-sm leading-relaxed text-ink-muted">
                  When tailoring a resume, improving bullet phrasing inside Resume Studio, or generating starter bullets in Onboarding, Resume Buddy omits your name, email, phone number, and social URLs before sending text to our configured AI providers (Gemini with Groq fallback).
                </p>
                <p className="text-sm leading-relaxed text-ink-muted">
                  Account deletion permanently cascades across your Career Profile, saved drafts, public share tokens, and authentication identity, and clears local browser IndexedDB draft caches upon sign-out.
                </p>
                <p className="pt-1 text-sm">
                  <Link
                    href="/privacy"
                    prefetch={false}
                    className="font-semibold text-accent underline-offset-4 hover:underline dark:text-emerald-300"
                  >
                    Read complete Privacy Policy &amp; AI handling disclosures
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Practical Educational Resources & Synthetic Case Studies */}
        <section
          aria-labelledby="resources-heading"
          className="rb-home-divider border-t"
        >
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2
                    id="resources-heading"
                    className="font-display text-2xl font-bold tracking-tight"
                  >
                    Practical resume writing guides
                  </h2>
                  <Link
                    href="/guides"
                    prefetch={false}
                    className="text-sm font-semibold text-accent underline-offset-4 hover:underline dark:text-emerald-300"
                  >
                    Browse all 8 guides
                  </Link>
                </div>

                <ul className="divide-y divide-border/80 border-y border-border/80 dark:divide-white/[0.08] dark:border-white/[0.08]">
                  {FEATURED_GUIDES.map((guide) => (
                    <li key={guide.slug} className="py-3.5">
                      <Link
                        href={`/guides/${guide.slug}`}
                        prefetch={false}
                        className="group block space-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
                      >
                        <h3 className="font-display text-base font-bold text-ink group-hover:text-accent dark:group-hover:text-emerald-300">
                          {guide.title}
                        </h3>
                        <p className="text-xs leading-relaxed text-ink-muted sm:text-sm">
                          {guide.description}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-4 lg:col-span-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-display text-2xl font-bold tracking-tight">
                    Worked synthetic examples
                  </h2>
                  <Link
                    href="/resume-examples"
                    prefetch={false}
                    className="text-sm font-semibold text-accent underline-offset-4 hover:underline dark:text-emerald-300"
                  >
                    View all 6 scenarios
                  </Link>
                </div>

                <div className="space-y-3">
                  {FEATURED_EXAMPLES.map((example) => (
                    <article
                      key={example.id}
                      className="rounded-xl border border-border bg-surface p-4 dark:border-white/[0.1]"
                    >
                      <p className="text-[11px] font-semibold text-ink-muted">
                        {example.candidateProfileLabel}
                      </p>
                      <h3 className="mt-1 font-display text-sm font-bold text-ink sm:text-base">
                        {example.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                        {example.outcomeAndLimitations}
                      </p>
                    </article>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Direct-Answer FAQ */}
        <section
          id="home-faq"
          aria-labelledby="home-faq-heading"
          className="rb-home-divider border-t"
        >
          <div className="mx-auto max-w-6xl scroll-mt-24 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
            <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
              <div className="space-y-3 lg:col-span-5">
                <h2
                  id="home-faq-heading"
                  className="font-display text-2xl font-bold tracking-tight text-balance sm:text-3xl"
                >
                  Frequently asked questions
                </h2>
                <p className="max-w-sm text-sm leading-relaxed text-ink-muted">
                  Direct answers about accounts, student resumes, AI data boundaries, ATS vs Job Match diagnostics, and PDF export. See the{" "}
                  <Link
                    href="/help"
                    prefetch={false}
                    className="font-semibold text-ink underline underline-offset-4 transition-colors duration-150 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 dark:hover:text-emerald-300"
                  >
                    Help Center
                  </Link>{" "}
                  for searchable troubleshooting.
                </p>
              </div>

              <div className="rb-home-faq rb-home-divider divide-y border-t lg:col-span-7">
                {HOME_FAQS.map((faq) => (
                  <details key={faq.question} className="group">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 rounded-lg py-4 text-left text-sm font-semibold text-ink transition-colors duration-150 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 dark:hover:text-emerald-300 sm:text-[15px]">
                      <span>{faq.question}</span>
                      <Plus
                        aria-hidden="true"
                        className="rb-home-faq-plus size-4 shrink-0 text-ink-muted transition-transform duration-150 group-hover:text-accent dark:group-hover:text-emerald-300"
                      />
                    </summary>
                    <p className="max-w-[64ch] pb-4 text-sm leading-relaxed text-ink-muted">
                      {faq.answer}
                    </p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 7. Credible Final CTA */}
        <section
          aria-labelledby="final-cta-heading"
          className="rb-home-divider border-t"
        >
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-5 px-4 py-12 sm:flex-row sm:items-center sm:px-6 lg:px-8">
            <div className="space-y-1.5">
              <h2 id="final-cta-heading" className="font-display text-2xl font-bold tracking-tight">
                Start your permanent Career Profile
              </h2>
              <p className="text-sm text-ink-muted">
                Import a document or build step by step—your base record stays intact across every application.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <AuthAwareLink
                href="/create"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-ink transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
              >
                <span>Build my resume</span>
                <ArrowRight aria-hidden="true" className="size-4" />
              </AuthAwareLink>
              <Link
                href="/preview"
                prefetch={false}
                className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-ink underline-offset-4 hover:underline"
              >
                See a sample resume
              </Link>
            </div>
          </div>
        </section>
      </main>

      <HomeFooter />
    </div>
  );
}
