import type { Metadata } from "next";
import { buildPublicMetadata } from "@/lib/seo/metadata";
import Link from "next/link";
import { MarketingFooter, MarketingHeader } from "@/components/home/MarketingChrome";
import { ContextualPageHeader } from "@/components/navigation/ContextualPageHeader";
import { JsonLd } from "@/components/seo/JsonLd";
import { EDITORIAL_LAST_MODIFIED } from "@/lib/config/site";
import { SYNTHETIC_CASE_STUDIES } from "@/lib/content/case-studies";
import {
  buildBreadcrumbNode,
  buildOrganizationNode,
  buildWebPageNode,
  buildWebsiteNode,
} from "@/lib/seo/schema";

const TITLE = "Synthetic Resume Examples & Walkthroughs";
const DESCRIPTION =
  "Six clearly labeled synthetic product walkthroughs showing student resumes without work experience, internship tailoring, mandatory gap detection, and PDF checking.";

export const metadata: Metadata = buildPublicMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/resume-examples",
});

export default function ResumeExamplesPage() {
  const schemaGraph = [
    buildOrganizationNode(),
    buildWebsiteNode(),
    buildWebPageNode({
      urlPath: "/resume-examples",
      type: "CollectionPage",
      name: TITLE,
      description: DESCRIPTION,
      dateModified: EDITORIAL_LAST_MODIFIED.resumeExamples,
    }),
    buildBreadcrumbNode("/resume-examples", [
      { name: "Home", path: "/" },
      { name: "Resume Examples", path: "/resume-examples" },
    ]),
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <JsonLd data={schemaGraph} />
      <MarketingHeader />

      <main id="main-content" className="mx-auto max-w-5xl px-4 py-10 sm:px-8 sm:py-14">
        <ContextualPageHeader
          title={TITLE}
          subtitle="Evidence-based workflow walkthroughs illustrating how Resume Buddy handles students, career pivots, qualification gaps, and PDF formatting."
          breadcrumbs={[{ label: "Home", href: "/" }, { label: "Resume Examples" }]}
        />

        <p
          role="note"
          className="mt-3 rounded-xl border border-border bg-surface px-4 py-3 text-xs leading-relaxed text-ink-muted dark:border-white/[0.1]"
        >
          <strong className="font-semibold text-ink">Disclosure:</strong> The candidates, projects, and before/after diffs below are realistic synthetic examples constructed from Resume Buddy&apos;s implemented features. They are not customer testimonials or guaranteed interview results.
        </p>

        <div className="mt-8 space-y-8">
          {SYNTHETIC_CASE_STUDIES.map((example) => (
            <article
              key={example.id}
              id={example.id}
              className="scroll-mt-24 rounded-2xl border border-border bg-surface p-5 sm:p-6 dark:border-white/[0.1]"
            >
              <p className="text-xs font-semibold text-accent dark:text-emerald-300">
                {example.candidateProfileLabel} · Target audience: {example.audience}
              </p>
              <h2 className="mt-1 font-display text-xl font-bold text-ink">
                {example.title}
              </h2>

              <div className="mt-4 grid gap-4 text-sm leading-relaxed text-ink-muted md:grid-cols-3">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-ink">
                    Candidate Goal
                  </h3>
                  <p className="mt-1">{example.candidateGoal}</p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-ink">
                    Starting Information
                  </h3>
                  <p className="mt-1">{example.startingState}</p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-ink">
                    Problem to Solve
                  </h3>
                  <p className="mt-1">{example.problem}</p>
                </div>
              </div>

              <div className="mt-5 border-t border-border/80 pt-4 dark:border-white/[0.08]">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-ink">
                  Product Workflow Used
                </h3>
                <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-ink-muted">
                  {example.workflowSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </div>

              <div className="mt-5 overflow-x-auto rounded-xl border border-border/80 bg-canvas/50 dark:border-white/[0.08]">
                <table className="w-full border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-border/80 font-semibold text-ink dark:border-white/[0.08]">
                      <th scope="col" className="px-3.5 py-2.5">
                        Section
                      </th>
                      <th scope="col" className="px-3.5 py-2.5">
                        Before
                      </th>
                      <th scope="col" className="px-3.5 py-2.5">
                        After (Verified)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70 dark:divide-white/[0.07]">
                    {example.changesApplied.map((change) => (
                      <tr key={`${example.id}-${change.section}`} className="align-top">
                        <th scope="row" className="px-3.5 py-2.5 font-semibold text-ink">
                          {change.section}
                        </th>
                        <td className="px-3.5 py-2.5 text-ink-muted">{change.before}</td>
                        <td className="px-3.5 py-2.5 font-medium text-ink">{change.after}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <p className="max-w-3xl leading-relaxed text-ink-muted">
                  <strong className="font-semibold text-ink">Result &amp; Limitations:</strong>{" "}
                  {example.outcomeAndLimitations}
                </p>
                <Link
                  href={`/guides/${example.relatedGuideSlug}`}
                  prefetch={false}
                  className="shrink-0 font-semibold text-accent underline-offset-4 hover:underline dark:text-emerald-300"
                >
                  Read related guide →
                </Link>
              </div>
            </article>
          ))}
        </div>

        <section className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 dark:border-white/[0.08]">
          <p className="text-sm text-ink-muted">
            Inspect the underlying A4 template live without signing in.
          </p>
          <div className="flex flex-wrap gap-4 text-sm font-semibold">
            <Link
              href="/preview"
              prefetch={false}
              className="text-accent underline-offset-4 hover:underline dark:text-emerald-300"
            >
              Open interactive A4 preview (/preview)
            </Link>
            <Link href="/guides" prefetch={false} className="text-ink underline-offset-4 hover:underline">
              Explore all writing guides (/guides)
            </Link>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
