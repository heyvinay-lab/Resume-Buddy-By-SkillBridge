import { cache } from "react";
import type { Metadata } from "next";
import { OG_IMAGE_DESCRIPTOR } from "@/lib/seo/metadata";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { PublicResumeHeader } from "@/components/navigation/PublicResumeHeader";
import { ResumeRenderer } from "@/components/templates/ResumeRenderer";
import { SITE_URL } from "@/lib/config/site";
import { projectPublication, PublicationSettingsSchema, type PublicationRow, type PublishedDocument } from "@/lib/resume/publication";
import { resolveEffectiveSpacingMode } from "@/lib/resume/spacing-preference";
import { enforceQuota, QuotaError } from "@/lib/security/quota";
import { getSupabaseServerClientOrNull } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type PublicPublicationResult =
  | { status: "ok"; resume: PublishedDocument; settings: ReturnType<typeof PublicationSettingsSchema.parse> }
  | { status: "rate_limited"; retryAfter: number }
  | { status: "unavailable" }
  | { status: "not_found" };

const loadPublication = cache(async (slug: string): Promise<PublicPublicationResult> => {
  if (!/^[A-Za-z0-9_-]{32}$/.test(slug)) return { status: "not_found" };
  const db = getSupabaseServerClientOrNull();
  if (!db) return { status: "unavailable" };
  try {
    await enforceQuota(new Request(SITE_URL, { headers: await headers() }), "public");
  } catch (error) {
    if (error instanceof QuotaError) {
      return { status: "rate_limited", retryAfter: error.retryAfter };
    }
    return { status: "unavailable" };
  }

  const result = await db.from("resume_publications").select("*").eq("slug", slug)
    .eq("published", true).maybeSingle<PublicationRow>();
  if (result.error) return { status: "unavailable" };
  if (!result.data) return { status: "not_found" };
  const settings = PublicationSettingsSchema.safeParse(result.data.settings);
  if (!settings.success) return { status: "not_found" };
  if (settings.data.mode === "fixed") {
    return result.data.snapshot
      ? { status: "ok", resume: result.data.snapshot, settings: settings.data }
      : { status: "not_found" };
  }

  const live = await db.from("tailored_resumes").select("template_id, spacing_mode, tailored_content")
    .eq("id", result.data.resume_id).maybeSingle<PublishedDocument>();
  if (live.error) return { status: "unavailable" };
  return live.data
    ? { status: "ok", resume: projectPublication(live.data, settings.data), settings: settings.data }
    : { status: "not_found" };
});

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const loaded = await loadPublication(slug);
  if (loaded.status === "rate_limited" || loaded.status === "unavailable") {
    return { title: "Shared resume temporarily unavailable" };
  }
  const indexable = loaded.status === "ok" && loaded.settings.index;
  return {
    title: "Shared resume",
    robots: { index: indexable, follow: false },
    ...(indexable ? { alternates: { canonical: `/r/${slug}` } } : {}),
    openGraph: {
      title: "Shared resume | Resume Buddy",
      description: "A resume shared with Resume Buddy by SkillBridge.",
      images: [OG_IMAGE_DESCRIPTOR],
    },
    twitter: {
      card: "summary_large_image",
      title: "Shared resume | Resume Buddy",
      description: "A resume shared with Resume Buddy by SkillBridge.",
      images: [OG_IMAGE_DESCRIPTOR.url],
    },
  };
}

export default async function PublicResume({ params }: Props) {
  const loaded = await loadPublication((await params).slug);
  if (loaded.status === "not_found") notFound();
  if (loaded.status === "rate_limited" || loaded.status === "unavailable") {
    return (
      <div className="min-h-screen bg-canvas text-ink">
        <main className="mx-auto flex max-w-lg flex-col items-center px-6 py-24 text-center">
          <h1 className="font-display text-2xl font-bold text-ink">
            {loaded.status === "rate_limited"
              ? "Too many requests to this shared resume"
              : "Shared resume temporarily unavailable"}
          </h1>
          <p className="mt-3 text-sm leading-6 text-ink-muted">
            {loaded.status === "rate_limited"
              ? `Please wait about ${loaded.retryAfter} seconds before reloading.`
              : "The database service could not be reached cleanly right now. Please try again in a moment."}
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex min-h-10 items-center rounded-full bg-primary px-5 py-2 text-xs font-semibold text-primary-ink transition hover:bg-primary-hover"
          >
            Back to Resume Buddy
          </Link>
        </main>
      </div>
    );
  }
  const { resume, settings } = loaded;

  return (
    <div className="min-h-screen bg-canvas text-ink print:min-h-0 print:bg-white">
      <PublicResumeHeader
        candidateName={resume.tailored_content.contact.full_name}
        allowPdf={settings.pdf}
      />

      <main
        id="public-resume-document"
        className="mx-auto max-w-[calc(216mm+3rem)] px-3 pt-6 pb-16 sm:px-6 print:max-w-none print:p-0"
      >
        <div
          className={`public-resume-paper studio-desk-bg rounded-3xl border border-border p-3 shadow-sm dark:border-white/[0.08] sm:p-5 print:rounded-none print:border-0 print:bg-white print:p-0 print:shadow-none ${
            settings.pdf ? "" : "print:hidden"
          }`}
        >
          <ResumeRenderer
            templateId={resume.template_id}
            spacingMode={resolveEffectiveSpacingMode(resume.spacing_mode, resume.tailored_content.layout)}
            content={resume.tailored_content}
            headingTag="h1"
            syncPrintPageRule
            enablePrintRoot={settings.pdf}
          />
        </div>

        {!settings.pdf && (
          <p className="hidden print:block">
            The owner disabled PDF export for this shared resume.
          </p>
        )}

        <footer className="mt-6 flex justify-center print:hidden">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-surface/85 px-3.5 py-1.5 text-xs font-medium text-ink-muted transition hover:border-accent/40 hover:text-ink dark:border-white/[0.08]"
          >
            Built with Resume Buddy by SkillBridge
          </Link>
        </footer>
      </main>
    </div>
  );
}
