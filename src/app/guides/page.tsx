import type { Metadata } from "next";
import { buildPublicMetadata } from "@/lib/seo/metadata";
import Link from "next/link";
import { MarketingFooter, MarketingHeader } from "@/components/home/MarketingChrome";
import { ContextualPageHeader } from "@/components/navigation/ContextualPageHeader";
import { JsonLd } from "@/components/seo/JsonLd";
import { EDITORIAL_LAST_MODIFIED } from "@/lib/config/site";
import { RESUME_GUIDES } from "@/lib/content/guides";
import {
  buildBreadcrumbNode,
  buildOrganizationNode,
  buildWebPageNode,
  buildWebsiteNode,
} from "@/lib/seo/schema";

const TITLE = "Resume Writing & ATS Guides";
const DESCRIPTION =
  "Practical resume writing guides for students, fresh graduates, internship applicants, and career switchers—covering first resumes, project bullets, tailoring, and PDF checks.";

export const metadata: Metadata = buildPublicMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/guides",
});

const CATEGORIES = [
  "Fundamentals",
  "Students & Freshers",
  "Tailoring & ATS",
  "Formatting & Export",
] as const;

export default function GuidesHubPage() {
  const schemaGraph = [
    buildOrganizationNode(),
    buildWebsiteNode(),
    buildWebPageNode({
      urlPath: "/guides",
      type: "CollectionPage",
      name: TITLE,
      description: DESCRIPTION,
      dateModified: EDITORIAL_LAST_MODIFIED.guidesHub,
    }),
    buildBreadcrumbNode("/guides", [
      { name: "Home", path: "/" },
      { name: "Resume Guides", path: "/guides" },
    ]),
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <JsonLd data={schemaGraph} />
      <MarketingHeader />

      <main id="main-content" className="mx-auto max-w-5xl px-4 py-10 sm:px-8 sm:py-14">
        <ContextualPageHeader
          title={TITLE}
          subtitle="Focused documentation on writing truthful resumes, explaining academic projects, understanding ATS parsing, and checking PDFs."
          breadcrumbs={[{ label: "Home", href: "/" }, { label: "Resume Guides" }]}
        />

        <p className="mt-2 text-xs text-ink-muted">
          Updated:{" "}
          <time dateTime={EDITORIAL_LAST_MODIFIED.guidesHub}>
            {EDITORIAL_LAST_MODIFIED.guidesHub}
          </time>
        </p>

        <div className="mt-8 space-y-10">
          {CATEGORIES.map((category) => {
            const guides = RESUME_GUIDES.filter((g) => g.category === category);
            return (
              <section
                key={category}
                aria-labelledby={`cat-${category.replace(/\W+/g, "-").toLowerCase()}`}
                className="border-t border-border pt-6 dark:border-white/[0.08]"
              >
                <h2
                  id={`cat-${category.replace(/\W+/g, "-").toLowerCase()}`}
                  className="font-display text-xl font-bold text-ink"
                >
                  {category}
                </h2>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {guides.map((guide) => (
                    <article
                      key={guide.slug}
                      className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 dark:border-white/[0.1]"
                    >
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-ink-muted">
                          {guide.audience} · {guide.readingMinutes} min read
                        </p>
                        <h3 className="font-display text-lg font-bold text-ink">
                          <Link
                            href={`/guides/${guide.slug}`}
                            prefetch={false}
                            className="hover:text-accent hover:underline hover:underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 dark:hover:text-emerald-300"
                          >
                            {guide.title}
                          </Link>
                        </h3>
                        <p className="text-sm leading-relaxed text-ink-muted">
                          {guide.description}
                        </p>
                      </div>
                      <div className="mt-4 pt-2 text-xs font-semibold">
                        <Link
                          href={`/guides/${guide.slug}`}
                          prefetch={false}
                          className="text-accent underline-offset-4 hover:underline dark:text-emerald-300"
                        >
                          Read guide: {guide.shortLabel} →
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        <section className="mt-10 rounded-2xl border border-border bg-surface p-5 dark:border-white/[0.1]">
          <h2 className="font-display text-lg font-bold text-ink">
            See these guides applied in practice
          </h2>
          <p className="mt-1.5 text-sm text-ink-muted">
            Review our{" "}
            <Link
              href="/resume-examples"
              prefetch={false}
              className="font-semibold text-accent underline underline-offset-4 dark:text-emerald-300"
            >
              6 worked synthetic resume examples
            </Link>{" "}
            or inspect{" "}
            <Link
              href="/how-it-works"
              prefetch={false}
              className="font-semibold text-ink underline underline-offset-4"
            >
              how Resume Buddy safeguards edits
            </Link>
            .
          </p>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
