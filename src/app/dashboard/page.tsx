"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Edit3,
  FileText,
  Loader2,
  Printer,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { AppShell } from "@/components/layout/AppShell";
import { ResumeThumbnail } from "@/components/resume/ResumeThumbnail";
import { ResumeRenderer } from "@/components/templates/ResumeRenderer";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import { AnimatedNumber } from "@/components/ui/MotionPrimitives";
import { useToast } from "@/components/ui/ToastProvider";
import {
  createBaseResume,
  deleteResumeById,
  fetchMasterBank,
  fetchResumes,
} from "@/lib/api/client";
import {
  EDITORIAL_TRANSITION,
  SNAPPY_SPRING,
  staggerContainer,
  staggerItem,
} from "@/lib/motion";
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

function formatSpacingLabel(mode: TailoredResume["spacing_mode"]): string {
  return mode.charAt(0).toUpperCase() + mode.slice(1);
}

function splitTitleCompany(title: string): { role: string; company: string | null } {
  const emDashParts = title.split(/\s+[—–]\s+/);
  if (emDashParts.length >= 2) {
    return {
      role: emDashParts[0].trim(),
      company: emDashParts.slice(1).join(" · ").trim(),
    };
  }
  const atParts = title.split(/\s+@\s+/);
  if (atParts.length >= 2) {
    return {
      role: atParts[0].trim(),
      company: atParts.slice(1).join(" · ").trim(),
    };
  }
  const hyphenParts = title.split(/\s+-\s+/);
  if (hyphenParts.length >= 2) {
    return {
      role: hyphenParts[0].trim(),
      company: hyphenParts.slice(1).join(" · ").trim(),
    };
  }
  return { role: title.trim(), company: null };
}

export default function ResumesHomePage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [onboarded, setOnboarded] = useState(true);
  const [resumes, setResumes] = useState<TailoredResume[]>([]);
  const [creatingBase, setCreatingBase] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [printTarget, setPrintTarget] = useState<TailoredResume | null>(null);

  useEffect(() => {
    if (authLoading || !user) return;
    const currentUser = user;
    let active = true;

    async function loadResumes() {
      try {
        const [bankRes, resumesRes] = await Promise.all([
          fetchMasterBank((msg) => showToast({ type: "error", message: msg })),
          fetchResumes((msg) => showToast({ type: "error", message: msg })),
        ]);
        if (!active) return;

        const isDone = hasCompletedOnboarding(bankRes.profile, bankRes.items);
        setOnboarded(isDone);

        const skipped =
          typeof window !== "undefined" &&
          window.sessionStorage.getItem(
            `rb_onboarding_skipped_${currentUser.uid}`
          ) === "1";

        if (!isDone && !skipped) {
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
    setDeletingId(id);
    try {
      await deleteResumeById(id, (msg) =>
        showToast({ type: "error", message: msg })
      );
      setResumes((prev) => prev.filter((item) => item.id !== id));
      setConfirmDeleteId(null);
      showToast({ type: "info", message: "Resume deleted." });
    } catch {
      // Handled via toast
    } finally {
      setDeletingId(null);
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
          ? `${profile.full_name} · Your permanent base resume and tailored 1-page A4 versions.`
          : "Your Main Base Resume and job-specific tailored versions."
      }
    >
      <div className={printTarget ? "print:hidden" : undefined}>
        {loading ? (
          <div className="space-y-6">
            <div className="h-52 animate-pulse rounded-3xl border border-border bg-surface/80" />
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="h-80 animate-pulse rounded-2xl border border-border bg-surface/80"
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-10">
            {!onboarded ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={EDITORIAL_TRANSITION}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-accent/25 bg-accent-soft/50 px-5 py-4 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-semibold text-ink">
                    Finish setting up your permanent profile
                  </p>
                  <p className="text-xs text-ink-muted">
                    Upload an existing resume or add a few details so AI can
                    tailor grounded resumes for any job.
                  </p>
                </div>
                <Link
                  href="/onboarding"
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white transition hover:bg-purple-700"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Finish Onboarding
                </Link>
              </motion.div>
            ) : null}

            {/* Spotlight Main / Base Resume Card */}
            <section className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">
                Main Resume
              </h2>

              {mainResume ? (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={EDITORIAL_TRANSITION}
                  className="group rounded-3xl border border-accent/25 bg-gradient-to-br from-surface via-surface to-accent-soft/20 p-5 shadow-[0_14px_40px_-14px_rgba(127,19,236,0.12)] sm:p-6"
                >
                  <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
                    {/* Left A4 Scaled Miniature */}
                    <Link
                      href={`/resumes/${mainResume.id}`}
                      aria-label={`Open ${mainResume.title}`}
                      className="studio-desk-bg relative block w-full shrink-0 overflow-hidden rounded-2xl border border-border/90 p-3 sm:w-44"
                    >
                      <div className="aspect-[210/200] overflow-hidden rounded-lg transition-transform duration-300 ease-out group-hover:scale-[1.03]">
                        <ResumeThumbnail
                          templateId={mainResume.template_id}
                          spacingMode={mainResume.spacing_mode}
                          content={mainResume.tailored_content}
                        />
                      </div>
                    </Link>

                    {/* Middle Metadata & Title */}
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-accent">
                          Base Resume
                        </span>
                        <span className="text-xs text-ink-muted">
                          Updated {formatShortDate(mainResume.updated_at)}
                        </span>
                      </div>
                      <h3 className="truncate font-display text-xl font-bold text-ink sm:text-2xl">
                        {mainResume.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-ink-muted">
                        Synced from your Profile — safe to tweak anytime without
                        affecting your job-tailored resumes.
                      </p>
                      <p className="text-xs font-medium text-ink-muted">
                        {getTemplateLabel(mainResume.template_id)} ·{" "}
                        {formatSpacingLabel(mainResume.spacing_mode)} spacing
                      </p>
                    </div>

                    {/* Right Primary Actions */}
                    <div className="flex shrink-0 flex-wrap items-center gap-2.5 sm:flex-col sm:items-stretch">
                      <motion.div whileHover={{ y: -1 }} transition={SNAPPY_SPRING}>
                        <Link
                          href={`/resumes/${mainResume.id}`}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white shadow-sm shadow-accent/20 transition hover:bg-purple-700"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Open &amp; Edit
                        </Link>
                      </motion.div>
                      <button
                        type="button"
                        onClick={() => handleDownloadPdf(mainResume)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-ink transition hover:border-accent/45 hover:text-accent"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Download PDF
                      </button>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <div className="flex flex-col justify-between gap-4 rounded-3xl border border-dashed border-accent/35 bg-accent-soft/20 p-6 sm:flex-row sm:items-center">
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
                    className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-purple-700 disabled:opacity-50"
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

            {/* Job-Specific Tailored Resumes Visual Gallery */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-ink">
                  Tailored Resumes ({tailoredResumes.length})
                </h2>
              </div>

              {tailoredResumes.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={EDITORIAL_TRANSITION}
                  className="rounded-3xl border-2 border-dashed border-border bg-surface/80 p-10 text-center"
                >
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <p className="font-display text-base font-bold text-ink">
                    No job-tailored resumes yet
                  </p>
                  <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-ink-muted">
                    Paste any job listing into one box and AI will highlight
                    relevant experience from your profile onto a crisp 1-page A4
                    sheet.
                  </p>
                  <motion.div
                    whileHover={{ y: -1.5 }}
                    transition={SNAPPY_SPRING}
                    className="mt-5 inline-block"
                  >
                    <Link
                      href="/tailor"
                      className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-xs font-semibold text-white shadow-sm shadow-accent/20 transition hover:bg-purple-700"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      + Tailor your first job resume
                    </Link>
                  </motion.div>
                </motion.div>
              ) : (
                <motion.div
                  variants={staggerContainer(0.06)}
                  initial="hidden"
                  animate="visible"
                  className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
                >
                  {tailoredResumes.map((resume) => {
                    const { role, company } = splitTitleCompany(resume.title);
                    const hasScore =
                      resume.ats_score_before !== null &&
                      resume.ats_score_after !== null;
                    const delta = hasScore
                      ? (resume.ats_score_after ?? 0) -
                        (resume.ats_score_before ?? 0)
                      : 0;
                    const isConfirming = confirmDeleteId === resume.id;

                    return (
                      <motion.article
                        key={resume.id}
                        variants={staggerItem}
                        whileHover={{ y: -4 }}
                        transition={SNAPPY_SPRING}
                        className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xs transition-colors hover:border-accent/40 hover:shadow-[0_14px_34px_-12px_rgba(20,20,19,0.1)]"
                      >
                        {/* Top Scaled Document Thumbnail Frame */}
                        <Link
                          href={`/resumes/${resume.id}`}
                          aria-label={`Open ${resume.title}`}
                          className="studio-desk-bg relative block border-b border-border/80 px-5 pt-5"
                        >
                          {hasScore ? (
                            <div className="absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/95 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-800 shadow-xs backdrop-blur-xs">
                              {delta > 0 ? (
                                <>
                                  <span>+</span>
                                  <AnimatedNumber value={delta} suffix="% ATS" />
                                </>
                              ) : (
                                <AnimatedNumber
                                  value={resume.ats_score_after ?? 0}
                                  suffix="% ATS"
                                />
                              )}
                            </div>
                          ) : null}

                          <div className="aspect-[210/165] overflow-hidden rounded-t-lg shadow-sm transition-transform duration-300 ease-out group-hover:scale-[1.03]">
                            <ResumeThumbnail
                              templateId={resume.template_id}
                              spacingMode={resume.spacing_mode}
                              content={resume.tailored_content}
                              paperClassName="rounded-t-md shadow-xs"
                            />
                          </div>
                        </Link>

                        {/* Body: Clamped Role & Company */}
                        <div className="flex flex-1 flex-col justify-between p-5">
                          <div className="space-y-1.5">
                            <Link
                              href={`/resumes/${resume.id}`}
                              className="line-clamp-2 font-display text-base font-bold leading-snug text-ink transition-colors group-hover:text-accent"
                            >
                              {role}
                            </Link>
                            {company ? (
                              <p className="line-clamp-1 text-xs font-medium text-ink-muted">
                                {company}
                              </p>
                            ) : null}
                            <p className="pt-1 text-xs text-ink-muted">
                              {getTemplateLabel(resume.template_id)} · Updated{" "}
                              {formatShortDate(resume.updated_at)}
                            </p>
                          </div>

                          {/* Card Footer Actions */}
                          <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/80 pt-3.5">
                            <AnimatePresence mode="wait" initial={false}>
                              {isConfirming ? (
                                <motion.div
                                  key="confirm-delete"
                                  initial={{ opacity: 0, y: 4 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, y: -4 }}
                                  transition={EDITORIAL_TRANSITION}
                                  className="flex w-full items-center justify-between gap-2"
                                >
                                  <span className="text-xs font-medium text-red-700">
                                    Delete this resume?
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      disabled={deletingId === resume.id}
                                      className="inline-flex items-center gap-1 rounded-lg border border-border bg-canvas px-2.5 py-1 text-xs font-medium text-ink transition hover:bg-surface"
                                    >
                                      <X className="h-3 w-3" />
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteResume(resume.id)}
                                      disabled={deletingId === resume.id}
                                      className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                                    >
                                      {deletingId === resume.id ? (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                      ) : (
                                        <Check className="h-3 w-3" />
                                      )}
                                      Confirm
                                    </button>
                                  </div>
                                </motion.div>
                              ) : (
                                <motion.div
                                  key="default-actions"
                                  initial={{ opacity: 0 }}
                                  animate={{ opacity: 1 }}
                                  exit={{ opacity: 0 }}
                                  transition={EDITORIAL_TRANSITION}
                                  className="flex w-full items-center justify-between gap-2"
                                >
                                  <div className="flex items-center gap-2">
                                    <Link
                                      href={`/resumes/${resume.id}`}
                                      className="inline-flex items-center gap-1 rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent/45 hover:text-accent"
                                    >
                                      <Edit3 className="h-3 w-3" />
                                      Edit
                                    </Link>
                                    <button
                                      type="button"
                                      onClick={() => handleDownloadPdf(resume)}
                                      className="inline-flex items-center gap-1 rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent/45 hover:text-accent"
                                    >
                                      <Printer className="h-3 w-3" />
                                      PDF
                                    </button>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(resume.id)}
                                    aria-label={`Delete ${resume.title}`}
                                    className="rounded-lg border border-border p-1.5 text-ink-muted transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>
                      </motion.article>
                    );
                  })}
                </motion.div>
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
