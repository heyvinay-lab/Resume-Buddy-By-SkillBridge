"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Edit3,
  FileText,
  Loader2,
  Plus,
  Printer,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { AppShell } from "@/components/layout/AppShell";
import { ResumeRenderer } from "@/components/templates/ResumeRenderer";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import { useToast } from "@/components/ui/ToastProvider";
import {
  createBaseResume,
  deleteResumeById,
  fetchMasterBank,
  fetchResumes,
} from "@/lib/api/client";
import {
  BASE_RESUME_TITLE,
  hasCompletedOnboarding,
} from "@/lib/resume/base-resume";
import type { Profile, TailoredResume } from "@/types/resume";

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getTemplateLabel(templateId: TailoredResume["template_id"]): string {
  return (
    TEMPLATE_REGISTRY.find((tpl) => tpl.id === templateId)?.name ?? templateId
  );
}

export default function ResumesHomePage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [resumes, setResumes] = useState<TailoredResume[]>([]);
  const [creatingBase, setCreatingBase] = useState(false);
  const [printTarget, setPrintTarget] = useState<TailoredResume | null>(null);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;

    async function loadResumes() {
      try {
        const [bankRes, resumesRes] = await Promise.all([
          fetchMasterBank((msg) => showToast({ type: "error", message: msg })),
          fetchResumes((msg) => showToast({ type: "error", message: msg })),
        ]);
        if (!active) return;

        if (!hasCompletedOnboarding(bankRes.profile, bankRes.items)) {
          router.replace("/onboarding");
          return;
        }

        setProfile(bankRes.profile);
        setResumes(resumesRes.resumes);
      } catch {
        // Error toast already shown
      } finally {
        if (active) setLoading(false);
      }
    }

    loadResumes();
    return () => {
      active = false;
    };
  }, [authLoading, user, router, showToast]);

  useEffect(() => {
    const clearPrintTarget = () => setPrintTarget(null);
    window.addEventListener("afterprint", clearPrintTarget);
    return () => window.removeEventListener("afterprint", clearPrintTarget);
  }, []);

  const handleDownloadPdf = (resume: TailoredResume) => {
    setPrintTarget(resume);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        window.print();
      });
    });
  };

  const handleGenerateBaseResume = async () => {
    setCreatingBase(true);
    try {
      const res = await createBaseResume(
        { template_id: "portfolio-v1", spacing_mode: "standard" },
        (msg) => showToast({ type: "error", message: msg })
      );
      setResumes((prev) => [
        res.resume,
        ...prev.filter((item) => item.id !== res.resume.id),
      ]);
      showToast({
        type: "success",
        message: "Main Resume (Base) created from your Profile.",
      });
    } catch {
      // Handled via toast
    } finally {
      setCreatingBase(false);
    }
  };

  const handleDeleteResume = async (id: string) => {
    try {
      await deleteResumeById(id, (msg) =>
        showToast({ type: "error", message: msg })
      );
      setResumes((prev) => prev.filter((item) => item.id !== id));
      showToast({ type: "info", message: "Resume deleted." });
    } catch {
      // Handled via toast
    }
  };

  const mainResume =
    resumes.find((resume) => resume.title === BASE_RESUME_TITLE) ?? null;
  const tailoredResumes = resumes.filter(
    (resume) => resume.id !== mainResume?.id
  );

  return (
    <AppShell
      title="My Resumes"
      subtitle={
        profile?.full_name
          ? `${profile.full_name} • Edit your base resume or tailor a fresh 1-page A4 resume to any job listing.`
          : "Your Main Base Resume and tailored job-specific versions."
      }
      actions={
        <Link
          href="/tailor"
          className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-purple-700"
        >
          <Plus className="h-4 w-4" />
          Create Resume
        </Link>
      }
    >
      <div className={printTarget ? "print:hidden" : undefined}>
        {loading ? (
          <div className="flex h-60 items-center justify-center rounded-2xl border border-border bg-surface">
            <Loader2 className="h-5 w-5 animate-spin text-accent" />
          </div>
        ) : (
          <div className="space-y-8">
            {/* Pinned Main / Base Resume Card */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-mono text-xs font-semibold uppercase tracking-widest text-accent">
                  Main Resume
                </h2>
              </div>

              {mainResume ? (
                <div className="flex flex-col justify-between gap-4 rounded-2xl border border-accent/35 bg-surface p-6 shadow-xs sm:flex-row sm:items-center">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-accent-soft px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-accent">
                        Base Resume
                      </span>
                      <span className="font-mono text-[11px] text-ink-muted">
                        Updated {formatShortDate(mainResume.updated_at)}
                      </span>
                    </div>
                    <h3 className="truncate font-display text-xl font-bold text-ink">
                      {mainResume.title}
                    </h3>
                    <p className="font-mono text-xs text-ink-muted">
                      {getTemplateLabel(mainResume.template_id)} •{" "}
                      {mainResume.spacing_mode}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                    <Link
                      href={`/resumes/${mainResume.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white transition hover:bg-purple-700"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Open &amp; Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDownloadPdf(mainResume)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-canvas px-4 py-2 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Download PDF
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col justify-between gap-4 rounded-2xl border border-dashed border-accent/40 bg-accent-soft/25 p-6 sm:flex-row sm:items-center">
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-bold text-ink">
                      Generate Your Main Resume (Base)
                    </h3>
                    <p className="text-xs text-ink-muted">
                      Build your default 1-page A4 base resume straight from your
                      saved Profile.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={creatingBase}
                    onClick={handleGenerateBaseResume}
                    className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white transition hover:bg-purple-700 disabled:opacity-50"
                  >
                    {creatingBase ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <FileText className="h-3.5 w-3.5" />
                    )}
                    Create Base Resume
                  </button>
                </div>
              )}
            </section>

            {/* Job-Specific Tailored Resumes Grid */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-ink">
                  Tailored Resumes ({tailoredResumes.length})
                </h2>
                <Link
                  href="/tailor"
                  className="font-mono text-xs font-semibold text-accent hover:underline"
                >
                  + Create Resume
                </Link>
              </div>

              {tailoredResumes.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
                  <p className="font-display text-sm font-bold text-ink">
                    No job-tailored resumes yet
                  </p>
                  <p className="mx-auto mt-1 max-w-md text-xs text-ink-muted">
                    Paste any job listing into one box and AI will generate a
                    tailored 1-page resume from your Profile without altering
                    your base data.
                  </p>
                  <Link
                    href="/tailor"
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white transition hover:bg-purple-700"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    + Create Resume
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {tailoredResumes.map((resume) => (
                    <article
                      key={resume.id}
                      className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-2xs transition hover:border-accent/40"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            href={`/resumes/${resume.id}`}
                            className="line-clamp-2 font-display text-base font-bold text-ink hover:text-accent"
                          >
                            {resume.title}
                          </Link>
                        </div>

                        <p className="font-mono text-[11px] text-ink-muted">
                          {getTemplateLabel(resume.template_id)}
                        </p>

                        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-ink-muted">
                          <span>Updated {formatShortDate(resume.updated_at)}</span>
                          {resume.ats_score_before !== null &&
                          resume.ats_score_after !== null ? (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                              ATS {resume.ats_score_before}% →{" "}
                              {resume.ats_score_after}%
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="mt-5 flex items-center justify-between gap-2 border-t border-border pt-3.5">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/resumes/${resume.id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent"
                          >
                            <Edit3 className="h-3 w-3" />
                            Edit
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDownloadPdf(resume)}
                            className="inline-flex items-center gap-1 rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent"
                          >
                            <Printer className="h-3 w-3" />
                            Download PDF
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeleteResume(resume.id)}
                          aria-label={`Delete ${resume.title}`}
                          className="rounded-lg border border-border p-1.5 text-ink-muted transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {/* On-Demand Print Mount for Dashboard Download PDF */}
      {printTarget ? (
        <div className="hidden print:block">
          <ResumeRenderer
            templateId={printTarget.template_id}
            spacingMode={printTarget.spacing_mode}
            content={printTarget.tailored_content}
          />
        </div>
      ) : null}
    </AppShell>
  );
}
