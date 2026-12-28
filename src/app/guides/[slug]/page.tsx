import type { Metadata } from "next";
import { buildPublicMetadata } from "@/lib/seo/metadata";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AuthAwareLink } from "@/components/home/AuthAwareLink";
import { MarketingFooter, MarketingHeader } from "@/components/home/MarketingChrome";
import { ContextualPageHeader } from "@/components/navigation/ContextualPageHeader";
import { JsonLd } from "@/components/seo/JsonLd";
import { findGuideBySlug, RESUME_GUIDES } from "@/lib/content/guides";
import { SYNTHETIC_CASE_STUDIES } from "@/lib/content/case-studies";
import {
  buildArticleNode,
  buildBreadcrumbNode,
  buildOrganizationNode,
  buildWebPageNode,
  buildWebsiteNode,
} from "@/lib/seo/schema";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return RESUME_GUIDES.map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const guide = findGuideBySlug(slug);
  if (!guide) return {};
  return buildPublicMetadata({
    title: guide.title,
    ogTitle: `${guide.title} | Resume Buddy`,
    description: guide.description,
    path: `/guides/${guide.slug}`,
    type: "article",
    publishedTime: guide.datePublished,
    modifiedTime: guide.dateModified,
  });
}

export default async function GuideDetailPage({ params }: Props) {
  const { slug } = await params;
  const guide = findGuideBySlug(slug);
  if (!guide) notFound();

  const relatedGuides = guide.relatedGuideSlugs
    .map((id) => findGuideBySlug(id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
  const relatedExample = guide.relatedExampleId
    ? SYNTHETIC_CASE_STUDIES.find((item) => item.id === guide.relatedExampleId)
    : undefined;

  const urlPath = `/guides/${guide.slug}`;
  const schemaGraph = [
    buildOrganizationNode(),
    buildWebsiteNode(),
    buildWebPageNode({
      urlPath,
      name: guide.title,
      description: guide.description,
      dateModified: guide.dateModified,
    }),
    buildArticleNode({
      urlPath,
      headline: guide.title,
      description: guide.description,
      datePublished: guide.datePublished,
      dateModified: guide.dateModified,
      section: guide.category,
    }),
    buildBreadcrumbNode(urlPath, [
      { name: "Home", path: "/" },
      { name: "Resume Guides", path: "/guides" },
      { name: guide.shortLabel, path: urlPath },
    ]),
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <JsonLd data={schemaGraph} />
      <MarketingHeader />

      <main id="main-content" className="mx-auto max-w-4xl px-4 py-10 sm:px-8 sm:py-14">
        <ContextualPageHeader
          title={guide.title}
          subtitle={guide.description}
          breadcrumbs={[
            { label: "Home", href: "/" },
            { label: "Resume Guides", href: "/guides" },
            { label: guide.shortLabel },
          ]}
        />

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
          <span>
            <strong className="font-semibold text-ink">Author:</strong> Resume Buddy Editorial Team (SkillBridge)
          </span>
          <span>
            <strong className="font-semibold text-ink">Published:</strong>{" "}
            <time dateTime={guide.datePublished}>{guide.datePublished}</time>
          </span>
          <span>
            <strong className="font-semibold text-ink">Updated:</strong>{" "}
            <time dateTime={guide.dateModified}>{guide.dateModified}</time>
          </span>
          <span>Audience: {guide.audience}</span>
        </div>

        <article className="mt-7 space-y-9">
          {/* Direct Answer */}
          <section
            aria-labelledby="direct-answer-heading"
            className="rounded-2xl border border-emerald-600/25 bg-surface p-5 dark:border-emerald-400/25"
          >
            <h2
              id="direct-answer-heading"
              className="font-display text-base font-bold text-accent dark:text-emerald-300"
            >
              Direct answer
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink sm:text-[15px]">
              {guide.directAnswer}
            </p>
          </section>

          {/* Practical Steps */}
          <section className="space-y-3 border-t border-border pt-6 dark:border-white/[0.08]">
            <h2 className="font-display text-xl font-bold text-ink">
              Practical steps
            </h2>
            <ol className="list-decimal space-y-2.5 pl-5 text-sm leading-relaxed text-ink-muted sm:text-[15px]">
              {guide.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </section>

          {/* Explanations */}
          {guide.sections.map((section) => (
            <section
              key={section.heading}
              className="space-y-3 border-t border-border pt-6 dark:border-white/[0.08]"
            >
              <h2 className="font-display text-xl font-bold text-ink">
                {section.heading}
              </h2>
              {section.paragraphs.map((para) => (
                <p
                  key={para}
                  className="text-sm leading-relaxed text-ink-muted sm:text-[15px]"
                >
                  {para}
                </p>
              ))}
              {section.bullets ? (
                <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-muted">
                  {section.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}

          {/* Before/After Table */}
          {guide.beforeAfter ? (
            <section className="space-y-3 border-t border-border pt-6 dark:border-white/[0.08]">
              <h2 className="font-display text-xl font-bold text-ink">
                Before and after rewrite examples (synthetic)
              </h2>
              <div className="overflow-x-auto rounded-2xl border border-border bg-surface dark:border-white/[0.1]">
                <table className="w-full border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-border bg-canvas/60 font-semibold text-ink dark:border-white/[0.08]">
                      <th scope="col" className="px-4 py-3">
                        Weak Draft
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Improved Factual Rewrite
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Why It Helps
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/80 dark:divide-white/[0.08]">
                    {guide.beforeAfter.map((row) => (
                      <tr key={row.before} className="align-top">
                        <td className="px-4 py-3 leading-relaxed text-ink-muted">
                          {row.before}
                        </td>
                        <td className="px-4 py-3 leading-relaxed font-medium text-ink">
                          {row.after}
                        </td>
                        <td className="px-4 py-3 leading-relaxed text-ink-muted">
                          {row.why}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          {/* Comparison Table */}
          {guide.comparisonTable ? (
            <section className="space-y-3 border-t border-border pt-6 dark:border-white/[0.08]">
              <h2 className="font-display text-xl font-bold text-ink">
                {guide.comparisonTable.caption}
              </h2>
              <div className="overflow-x-auto rounded-2xl border border-border bg-surface dark:border-white/[0.1]">
                <table className="w-full border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-border bg-canvas/60 font-semibold text-ink dark:border-white/[0.08]">
                      {guide.comparisonTable.headers.map((header) => (
                        <th key={header} scope="col" className="px-4 py-3">
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/80 dark:divide-white/[0.08]">
                    {guide.comparisonTable.rows.map((cells) => (
                      <tr key={cells[0]} className="align-top">
                        <th scope="row" className="px-4 py-3 font-semibold text-ink">
                          {cells[0]}
                        </th>
                        <td className="px-4 py-3 leading-relaxed text-ink-muted">
                          {cells[1]}
                        </td>
                        <td className="px-4 py-3 leading-relaxed text-ink-muted">
                          {cells[2]}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          {/* Common Mistakes & Limitations */}
          <section className="grid gap-6 border-t border-border pt-6 md:grid-cols-2 dark:border-white/[0.08]">
            <div>
              <h2 className="font-display text-lg font-bold text-ink">
                Common mistakes to avoid
              </h2>
              <ul className="mt-2.5 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-muted">
                {guide.commonMistakes.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-ink">
                Limitations and exceptions
              </h2>
              <ul className="mt-2.5 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-muted">
                {guide.limitations.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </section>
        </article>

        {/* Internal Links & Action */}
        <aside className="mt-10 space-y-4 rounded-2xl border border-border bg-surface p-5 dark:border-white/[0.1]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-bold text-ink">
                Apply this inside Resume Buddy
              </h2>
              <p className="text-xs text-ink-muted">
                Your Career Profile keeps reusable facts safe while you test tailored drafts.
              </p>
            </div>
            {guide.ctaHref === "/create" ? (
              <AuthAwareLink
                href="/create"
                className="inline-flex min-h-10 items-center rounded-full bg-primary px-5 text-xs font-semibold text-primary-ink hover:bg-primary-hover"
              >
                {guide.ctaLabel}
              </AuthAwareLink>
            ) : (
              <Link
                href={guide.ctaHref}
                prefetch={false}
                className="inline-flex min-h-10 items-center rounded-full bg-primary px-5 text-xs font-semibold text-primary-ink hover:bg-primary-hover"
              >
                {guide.ctaLabel}
              </Link>
            )}
          </div>

          {relatedExample ? (
            <p className="text-xs text-ink-muted">
              Worked scenario:{" "}
              <Link
                href={`/resume-examples#${relatedExample.id}`}
                prefetch={false}
                className="font-semibold text-accent underline underline-offset-4 dark:text-emerald-300"
              >
                {relatedExample.title}
              </Link>
            </p>
          ) : null}

          {relatedGuides.length > 0 ? (
            <div className="border-t border-border/80 pt-3 dark:border-white/[0.08]">
              <p className="text-xs font-semibold text-ink">Related guides</p>
              <ul className="mt-1.5 flex flex-wrap gap-x-5 gap-y-2.5 text-xs">
                {relatedGuides.map((rel) => (
                  <li key={rel.slug}>
                    <Link
                      href={`/guides/${rel.slug}`}
                      prefetch={false}
                      className="inline-flex min-h-6 items-center font-medium text-ink underline-offset-4 hover:text-accent hover:underline dark:hover:text-emerald-300"
                    >
                      {rel.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </aside>
      </main>

      <MarketingFooter />
    </div>
  );
}
