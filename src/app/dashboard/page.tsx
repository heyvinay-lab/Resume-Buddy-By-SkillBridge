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
  Pin,
  Plus,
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
import {
  recordAutoSpacingPreference,
  resolveEffectiveSpacing,
} from "@/lib/resume/spacing-preference";
import type { Profile, TailoredResume } from "@/types/resume";

type DashboardFilter = "all" | "base" | "tailored";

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

function splitTitleCompany(title: string): {
  role: string;
  company: string | null;
} {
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
  const [filter, setFilter] = useState<DashboardFilter>("all");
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
        setResumes(resumesRes.resumes.map(resolveEffectiveSpacing));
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
        { template_id: "portfolio-v1", spacing_mode: "auto" },
        (msg) => showToast({ type: "error", message: msg })
      );
      recordAutoSpacingPreference(res.resume.id);
      const resolved = resolveEffectiveSpacing(res.resume);
      setResumes((prev) => [
        resolved,
        ...prev.filter((item) => item.id !== resolved.id),
      ]);
      showToast({
        type: "success",
        message: "Main Resume created from your Profile.",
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

  const rawFirstName =
    profile?.full_name?.trim().split(/\s+/)[0] ||
    user?.displayName?.trim().split(/\s+/)[0] ||
    "";
  const firstName = rawFirstName
    ? rawFirstName.charAt(0).toUpperCase() + rawFirstName.slice(1).toLowerCase()
    : "";
  const welcomeSubtitle = firstName
    ? `Welcome back, ${firstName}`
    : "Welcome back";

  const showBaseSlot = filter === "all" || filter === "base";
  const showTailoredSlots = filter === "all" || filter === "tailored";
  const showGhostSlot = filter !== "base";

  const totalCount = (mainResume ? 1 : 0) + tailoredResumes.length;
  const filterTabs: ReadonlyArray<{
    id: DashboardFilter;
    label: string;
    count: number;
  }> = [
    { id: "all", label: "All", count: totalCount },
    { id: "base", label: "Base", count: mainResume ? 1 : 0 },
    { id: "tailored", label: "Tailored", count: tailoredResumes.length },
  ];

  return (
    <AppShell title="My Resumes" subtitle={welcomeSubtitle}>
      <div className={printTarget ? "print:hidden" : undefined}>
        {loading ? (
          <div className="space-y-5">
            <div className="h-9 w-56 animate-pulse rounded-xl border border-border bg-surface/80" />
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="h-96 animate-pulse rounded-2xl border border-border bg-surface/80"
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {!onboarded ? (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={EDITORIAL_TRANSITION}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-accent/25 bg-accent-soft/60 px-5 py-3.5 sm:flex-row sm:items-center dark:border-purple-400/25 dark:bg-purple-500/15"
              >
                <div>
                  <p className="text-sm font-semibold text-ink">
                    Finish setting up your permanent profile
                  </p>
                  <p className="text-xs text-ink-muted">
                    Upload a resume or add career entries so AI can tailor
                    grounded resumes for any job.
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

            {/* Compact Filter Pills */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Filter resumes"
                className="relative inline-flex items-center gap-1 rounded-2xl border border-border bg-surface p-1 dark:border-white/[0.08]"
              >
                {filterTabs.map((tab) => {
                  const active = filter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setFilter(tab.id)}
                      className={`relative z-10 inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? "text-accent dark:text-purple-300"
                          : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      {active ? (
                        <motion.span
                          layoutId="dashboard-filter-pill"
                          transition={SNAPPY_SPRING}
                          className="absolute inset-0 -z-10 rounded-xl border border-accent/20 bg-accent-soft shadow-2xs dark:border-purple-400/30 dark:bg-purple-500/20"
                        />
                      ) : null}
                      <span>{tab.label}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                          active
                            ? "bg-white/75 text-accent dark:bg-purple-400/20 dark:text-purple-200"
                            : "bg-canvas text-ink-muted"
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Unified Responsive Grid (Slot 1: Main Resume, Slots 2+: Tailored Resumes, Final: Ghost Card) */}
            <motion.div
              variants={staggerContainer(0.05)}
              initial="hidden"
              animate="visible"
              className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
            >
              {/* Slot 1: Pinned Base / Main Resume Card */}
              {showBaseSlot ? (
                mainResume ? (
                  <motion.article
                    key={mainResume.id}
                    variants={staggerItem}
                    whileHover={{ y: -4 }}
                    transition={SNAPPY_SPRING}
                    className="group flex h-full flex-col overflow-hidden rounded-2xl border border-accent/45 bg-surface shadow-sm ring-1 ring-accent/20 transition-colors hover:border-accent/70 hover:shadow-[0_14px_34px_-12px_rgba(127,19,236,0.2)] dark:border-purple-400/40 dark:ring-purple-400/20 dark:hover:border-purple-400/70"
                  >
                    <button
                      type="button"
                      onClick={() => router.push(`/resumes/${mainResume.id}`)}
                      aria-label="Open Main Resume"
                      className="studio-desk-bg relative block w-full shrink-0 border-b border-border/80 p-3.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:p-4"
                    >
                      <div className="aspect-[210/297] w-full overflow-hidden rounded-lg bg-white shadow-sm transition-transform duration-300 ease-out group-hover:scale-[1.02]">
                        <ResumeThumbnail
                          templateId={mainResume.template_id}
                          spacingMode={mainResume.spacing_mode}
                          content={mainResume.tailored_content}
                          className="h-full w-full"
                          paperClassName="rounded-lg shadow-xs"
                        />
                      </div>
                    </button>

                    <div className="flex flex-1 flex-col justify-between p-5">
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            href={`/resumes/${mainResume.id}`}
                            className="line-clamp-1 font-display text-base font-bold text-slate-900 transition-colors group-hover:text-accent dark:text-[#F4F4F6] dark:group-hover:text-purple-300"
                          >
                            Main Resume
                          </Link>
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-accent/25 bg-accent-soft px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent dark:border-purple-400/35 dark:bg-purple-500/20 dark:text-purple-300">
                            <Pin className="h-3 w-3" />
                            BASE RESUME
                          </span>
                        </div>
                        <p className="line-clamp-1 text-xs font-medium text-ink-muted">
                          Synced from your permanent Profile
                        </p>
                        <p className="pt-0.5 text-xs text-ink-muted">
                          {getTemplateLabel(mainResume.template_id)} · Updated{" "}
                          {formatShortDate(mainResume.updated_at)}
                        </p>
                      </div>

                      <div className="mt-4 flex min-h-[36px] items-center gap-2 border-t border-border/80 pt-3.5">
                        <Link
                          href={`/resumes/${mainResume.id}`}
                          className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-accent px-3.5 text-sm font-semibold text-white shadow-xs transition hover:bg-purple-700"
                        >
                          <Edit3 className="h-3.5 w-3.5 shrink-0" />
                          Open &amp; Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDownloadPdf(mainResume)}
                          className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-border bg-canvas px-3.5 text-sm font-semibold text-ink transition hover:border-accent/45 hover:text-accent dark:bg-elevated dark:hover:border-purple-400/50 dark:hover:text-purple-300"
                        >
                          <Printer className="h-3.5 w-3.5 shrink-0" />
                          Download PDF
                        </button>
                      </div>
                    </div>
                  </motion.article>
                ) : (
                  <motion.div
                    key="generate-base-slot"
                    variants={staggerItem}
                    className="flex h-full flex-col justify-between rounded-2xl border-2 border-dashed border-accent/35 bg-accent-soft/20 p-6 text-center dark:border-purple-400/35 dark:bg-purple-500/10"
                  >
                    <div className="my-auto space-y-2.5 py-6">
                      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-accent dark:bg-purple-500/20 dark:text-purple-300">
                        <FileText className="h-5 w-5" />
                      </div>
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-[#F4F4F6]">
                        Create Main Resume
                      </h2>
                      <p className="text-xs leading-relaxed text-ink-muted">
                        Build your pinned 1-page A4 base resume straight from
                        your Profile.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={creatingBase}
                      onClick={handleGenerateBaseResume}
                      className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-white transition hover:bg-purple-700 disabled:opacity-50"
                    >
                      {creatingBase ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <FileText className="h-3.5 w-3.5" />
                      )}
                      Create Base Resume
                    </button>
                  </motion.div>
                )
              ) : null}

              {/* Slots 2+: Job-Specific Tailored Resume Cards */}
              {showTailoredSlots
                ? tailoredResumes.map((resume) => {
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
                        className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xs transition-colors hover:border-accent/40 hover:shadow-[0_14px_34px_-12px_rgba(20,20,19,0.12)] dark:hover:border-purple-400/40 dark:hover:shadow-[0_14px_34px_-12px_rgba(0,0,0,0.65)]"
                      >
                        {/* Top Scaled Document Thumbnail (non-link container avoids nested <a>) */}
                        <button
                          type="button"
                          onClick={() => router.push(`/resumes/${resume.id}`)}
                          aria-label={`Open ${resume.title}`}
                          className="studio-desk-bg relative block w-full shrink-0 border-b border-border/80 p-3.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:p-4"
                        >
                          <div className="aspect-[210/297] w-full overflow-hidden rounded-lg bg-white shadow-sm transition-transform duration-300 ease-out group-hover:scale-[1.02]">
                            <ResumeThumbnail
                              templateId={resume.template_id}
                              spacingMode={resume.spacing_mode}
                              content={resume.tailored_content}
                              className="h-full w-full"
                              paperClassName="rounded-lg shadow-xs"
                            />
                          </div>
                        </button>

                        {/* Body: Clamped Role, ATS Badge & Company */}
                        <div className="flex flex-1 flex-col justify-between p-5">
                          <div className="space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <Link
                                href={`/resumes/${resume.id}`}
                                className="line-clamp-2 font-display text-base font-bold leading-snug text-slate-900 transition-colors group-hover:text-accent dark:text-[#F4F4F6] dark:group-hover:text-purple-300"
                              >
                                {role}
                              </Link>
                              {hasScore ? (
                                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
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
                                </span>
                              ) : null}
                            </div>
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
                          <div className="mt-4 flex min-h-[36px] items-center justify-between gap-2 border-t border-border/80 pt-3.5">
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
                                  <span className="text-xs font-medium text-rose-700 dark:text-rose-300">
                                    Delete resume?
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      disabled={deletingId === resume.id}
                                      className="inline-flex h-9 items-center gap-1 rounded-xl border border-border bg-canvas px-3 text-xs font-medium text-ink transition hover:bg-surface dark:bg-elevated"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteResume(resume.id)}
                                      disabled={deletingId === resume.id}
                                      className="inline-flex h-9 items-center gap-1 rounded-xl bg-rose-600 px-3 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
                                    >
                                      {deletingId === resume.id ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      ) : (
                                        <Check className="h-3.5 w-3.5" />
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
                                      className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-border bg-canvas px-3.5 text-sm font-semibold text-ink transition hover:border-accent/45 hover:text-accent dark:bg-elevated dark:hover:border-purple-400/50 dark:hover:text-purple-300"
                                    >
                                      <Edit3 className="h-3.5 w-3.5 shrink-0" />
                                      Edit
                                    </Link>
                                    <button
                                      type="button"
                                      onClick={() => handleDownloadPdf(resume)}
                                      className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-border bg-canvas px-3.5 text-sm font-semibold text-ink transition hover:border-accent/45 hover:text-accent dark:bg-elevated dark:hover:border-purple-400/50 dark:hover:text-purple-300"
                                    >
                                      <Printer className="h-3.5 w-3.5 shrink-0" />
                                      PDF
                                    </button>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(resume.id)}
                                    aria-label={`Delete ${resume.title}`}
                                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border text-ink-muted transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:hover:border-rose-500/35 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>
                      </motion.article>
                    );
                  })
                : null}

              {/* Final Slot: Ghost Action Card */}
              {showGhostSlot ? (
                <motion.div variants={staggerItem} className="flex h-full">
                  <Link
                    href="/tailor"
                    className="group flex h-full min-h-[300px] w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-border bg-surface/50 p-6 text-center transition hover:border-accent/55 hover:bg-accent-soft/20 dark:border-white/15 dark:bg-surface/40 dark:hover:border-purple-400/55 dark:hover:bg-purple-500/10"
                  >
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-accent/25 bg-accent-soft text-accent transition-transform duration-200 group-hover:scale-105 dark:border-purple-400/30 dark:bg-purple-500/20 dark:text-purple-300">
                      <Plus className="h-5 w-5" />
                    </span>
                    <div className="space-y-1">
                      <p className="font-display text-sm font-bold text-slate-900 transition-colors group-hover:text-accent dark:text-[#F4F4F6] dark:group-hover:text-purple-300">
                        + Tailor for a New Job
                      </p>
                      <p className="mx-auto max-w-[220px] text-xs leading-relaxed text-ink-muted">
                        Paste a job listing and generate a grounded 1-page A4
                        resume in seconds.
                      </p>
                    </div>
                  </Link>
                </motion.div>
              ) : null}
            </motion.div>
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
