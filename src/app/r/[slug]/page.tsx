import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ResumeRenderer } from "@/components/templates/ResumeRenderer";
import { PrintResumeButton } from "@/components/resumes/PrintResumeButton";
import { ThemeSwitcher } from "@/components/theme/ThemeSwitcher";
import { BrandMark } from "@/components/ui/MotionPrimitives";
import { SITE_URL } from "@/lib/config/site";
import { projectPublication, PublicationSettingsSchema, type PublicationRow, type PublishedDocument } from "@/lib/resume/publication";
import { enforceQuota } from "@/lib/security/quota";
import { getSupabaseServerClientOrNull } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const loadPublication = cache(async (slug: string) => {
  if (!/^[A-Za-z0-9_-]{32}$/.test(slug)) return null;
  const db = getSupabaseServerClientOrNull();
  if (!db) return null;
  try {
    await enforceQuota(new Request(SITE_URL, { headers: await headers() }), "public");
  } catch {
    return null;
  }

  const result = await db.from("resume_publications").select("*").eq("slug", slug)
    .eq("published", true).maybeSingle<PublicationRow>();
  if (!result.data || result.error) return null;
  const settings = PublicationSettingsSchema.safeParse(result.data.settings);
  if (!settings.success) return null;
  if (settings.data.mode === "fixed") {
    return result.data.snapshot ? { resume: result.data.snapshot, settings: settings.data } : null;
  }

  const live = await db.from("tailored_resumes").select("template_id, spacing_mode, tailored_content")
    .eq("id", result.data.resume_id).maybeSingle<PublishedDocument>();
  return live.data && !live.error ? { resume: projectPublication(live.data, settings.data), settings: settings.data } : null;
});

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const publication = await loadPublication(slug);
  return {
    title: "Shared resume",
    robots: { index: publication?.settings.index ?? false, follow: false },
    ...(publication?.settings.index ? { alternates: { canonical: `/r/${slug}` } } : {}),
    openGraph: { title: "Shared resume | Resume Buddy", description: "A resume shared with Resume Buddy by SkillBridge." },
  };
}

export default async function PublicResume({ params }: Props) {
  const publication = await loadPublication((await params).slug);
  if (!publication) notFound();
  const { resume, settings } = publication;

  return (
    <div className="min-h-screen bg-canvas text-ink print:min-h-0 print:bg-white">
      <main className="mx-auto max-w-[calc(210mm+3rem)] px-3 py-6 sm:px-6 print:max-w-none print:p-0">
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2.5">
            <BrandMark size={28} />
            <h1 className="font-display text-lg font-bold tracking-tight sm:text-xl">
              Shared resume
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <ThemeSwitcher layoutId="public-resume-theme-pill" />
            {settings.pdf && <PrintResumeButton />}
          </div>
        </header>

        <div
          className={`public-resume-paper studio-desk-bg rounded-3xl border border-border p-3 shadow-sm dark:border-white/[0.08] sm:p-5 print:rounded-none print:border-0 print:bg-white print:p-0 print:shadow-none ${
            settings.pdf ? "" : "print:hidden"
          }`}
        >
          <ResumeRenderer
            templateId={resume.template_id}
            spacingMode={resume.spacing_mode}
            content={resume.tailored_content}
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
