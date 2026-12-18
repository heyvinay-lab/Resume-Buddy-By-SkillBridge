"use client";

import { motion } from "framer-motion";
import { Copy, Eye, FilePlus, MoreHorizontal, Pencil, Printer, Search, Share2, Sparkles, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { secondaryClass } from "@/components/home/MarketingChrome";
import { AppShell } from "@/components/layout/AppShell";
import { ResumeThumbnail } from "@/components/resume/ResumeThumbnail";
import { ResumeRenderer } from "@/components/templates/ResumeRenderer";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import { BrandLoader } from "@/components/ui/BrandLoader";
import { useToast } from "@/components/ui/ToastProvider";
import { createResume, deleteResumeById, fetchOnboardingStatus, fetchResumes } from "@/lib/api/client";
import { readOnboardingDismissed, writeOnboardingDismissed } from "@/lib/auth/onboarding-status";
import { cardHoverMotion, SNAPPY_SPRING, staggerContainer, staggerItem } from "@/lib/motion";
import { resolveEffectiveSpacing } from "@/lib/resume/spacing-preference";
import type { TailoredResume } from "@/types/resume";

type DashboardFilter = "all" | "base" | "tailored" | "published";

const cardButtonBase =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-45";
const cardPrimaryButton = `${cardButtonBase} bg-primary text-primary-ink shadow-xs shadow-primary/20 hover:bg-primary-hover`;
const cardSecondaryButton = `${cardButtonBase} border border-border bg-surface text-ink hover:border-accent/40 hover:bg-canvas dark:border-white/10 dark:hover:border-emerald-400/45 dark:hover:bg-white/[0.04]`;
const menuItem =
  "flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-xs font-semibold text-ink transition hover:bg-canvas dark:hover:bg-white/[0.06] disabled:opacity-50";

export function ResumeDashboard({ publishedOnly = false }: { publishedOnly?: boolean }) {
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [resumes, setResumes] = useState<TailoredResume[] | null>(null);
  const [error, setError] = useState("");
  const [checkingOnboarding, setCheckingOnboarding] = useState(false);
  const checkedOnboardingRef = useRef(false);
  const [query, setQuery] = useState("");
  const [localFilter, setLocalFilter] = useState<Exclude<DashboardFilter, "published">>("all");
  const filter: DashboardFilter = publishedOnly ? "published" : localFilter;
  const [removed, setRemoved] = useState<TailoredResume | null>(null);
  const [busy, setBusy] = useState(false);
  const profileRequest = useRef<string | null>(null);
  const [print, setPrint] = useState<TailoredResume | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const uid = user?.uid;

  useEffect(() => {
    if (!uid) return;
    let active = true;
    checkedOnboardingRef.current = false;
    void fetchResumes().then((res) => {
      if (!active) return;
      const ownedResumes = res.resumes
        .filter((item) => item.user_id === uid)
        .map(resolveEffectiveSpacing);
      setResumes(ownedResumes);

      if (
        !publishedOnly &&
        ownedResumes.length === 0 &&
        !readOnboardingDismissed(uid) &&
        !checkedOnboardingRef.current
      ) {
        checkedOnboardingRef.current = true;
        setCheckingOnboarding(true);
        void fetchOnboardingStatus()
          .then((status) => {
            if (!active) return;
            if (status.dismissed) {
              writeOnboardingDismissed(uid, true);
            } else if (status.needs_onboarding) {
              router.replace("/onboarding");
              return;
            }
            setCheckingOnboarding(false);
          })
          .catch(() => {
            if (active) setCheckingOnboarding(false);
          });
      }
    }).catch((err) => {
      if (active) setError(err.message);
    });
    return () => { active = false; };
  }, [uid, publishedOnly, router]);

  useEffect(() => {
    const reset = () => setPrint(null);
    window.addEventListener("afterprint", reset);
    return () => window.removeEventListener("afterprint", reset);
  }, []);

  useEffect(() => {
    if (removed && !dialog.current?.open) dialog.current?.showModal();
  }, [removed]);

  const copy = async (resume: TailoredResume) => {
    setBusy(true);
    try {
      const result = await createResume({ kind: "duplicate", request_id: crypto.randomUUID(), resume_id: resume.id });
      setResumes((current) => [result.resume, ...(current ?? [])]);
      showToast({ type: "success", message: "Resume duplicated." });
    } catch (err) {
      showToast({ type: "error", message: err instanceof Error ? err.message : "Could not duplicate resume." });
    } finally {
      setBusy(false);
    }
  };

  const createFromProfile = async () => {
    setBusy(true);
    profileRequest.current ??= crypto.randomUUID();
    try {
      const result = await createResume({ kind: "profile", request_id: profileRequest.current });
      profileRequest.current = null;
      setResumes((current) => [result.resume, ...(current ?? []).filter((item) => item.id !== result.resume.id)]);
      showToast({ type: "success", message: "Resume created from your career profile." });
    } catch (err) {
      showToast({ type: "error", message: err instanceof Error ? err.message : "Could not create a resume from your profile." });
    } finally {
      setBusy(false);
    }
  };

  const deleteSaved = async () => {
    if (!removed) return;
    setBusy(true);
    try {
      await deleteResumeById(removed.id);
      setResumes((current) => current?.filter((resume) => resume.id !== removed.id) ?? []);
      dialog.current?.close();
      showToast({ type: "success", message: "Resume deleted." });
    } catch (err) {
      showToast({ type: "error", message: err instanceof Error ? err.message : "Could not delete resume." });
    } finally {
      setBusy(false);
    }
  };

  const owned = resumes?.filter((resume) => resume.user_id === uid);
  const baseList = owned?.filter((resume) => resume.kind === "base");
  const tailoredList = owned?.filter((resume) => resume.kind === "tailored");
  const published = owned?.filter((resume) => resume.published);

  const selected =
    filter === "published"
      ? published
      : filter === "base"
        ? baseList
        : filter === "tailored"
          ? tailoredList
          : owned;

  const displayed = selected
    ?.filter((resume) => resume.title.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => Number(b.kind === "base") - Number(a.kind === "base"));

  const filterTabs: Array<{ key: DashboardFilter; label: string; count?: number; href?: string }> = [
    { key: "all", label: "All", count: owned?.length, href: publishedOnly ? "/dashboard" : undefined },
    { key: "base", label: "Base", count: baseList?.length },
    { key: "tailored", label: "Tailored", count: tailoredList?.length },
    { key: "published", label: "Published", count: published?.length, href: !publishedOnly ? "/published" : undefined },
  ];

  return (
    <AppShell
      title={publishedOnly ? "Published Resumes" : "My Resumes"}
      subtitle={
        publishedOnly
          ? "Manage the live or fixed versions recruiters can open."
          : user?.displayName
            ? `Welcome back, ${user.displayName.split(" ")[0]}`
            : "Build, tailor, and organize versions of your resume."
      }
      breadcrumbs={
        publishedOnly
          ? [{ label: "My Resumes", href: "/dashboard" }, { label: "Published Resumes" }]
          : [{ label: "Workspace" }, { label: "My Resumes" }]
      }
    >
      <div className="space-y-5 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Filter resumes" className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-border bg-surface p-1 shadow-2xs dark:border-white/[0.08]">
            {filterTabs.map((tab) => {
              const active = filter === tab.key;
              const pillContent = (
                <>
                  {active && (
                    <motion.span
                      layoutId="dashboard-filter-pill"
                      transition={SNAPPY_SPRING}
                      className="absolute inset-0 -z-10 rounded-xl border border-accent/20 bg-accent-soft dark:border-emerald-400/25 dark:bg-emerald-500/20"
                    />
                  )}
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span className="rounded-full bg-canvas/85 px-1.5 py-0.5 text-[10px] tabular-nums dark:bg-black/35">
                      {tab.count}
                    </span>
                  )}
                </>
              );

              if (tab.href) {
                return (
                  <Link
                    key={tab.key}
                    href={tab.href}
                    aria-current={active ? "page" : undefined}
                    className={`relative isolate inline-flex min-h-8 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors ${
                      active ? "text-accent dark:text-emerald-300" : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {pillContent}
                  </Link>
                );
              }

              return (
                <button
                  key={tab.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    if (tab.key !== "published") {
                      setLocalFilter(tab.key);
                    }
                  }}
                  className={`relative isolate inline-flex min-h-8 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors ${
                    active ? "text-accent dark:text-emerald-300" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {pillContent}
                </button>
              );
            })}
          </nav>

          {Boolean(owned?.length) && (
            <label className="relative w-full max-w-60">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" />
              <span className="sr-only">Find a resume</span>
              <input
                type="search"
                placeholder="Find a resume"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="min-h-9 w-full rounded-xl border border-border bg-surface py-1.5 pr-3 pl-9 text-base text-ink placeholder:text-ink-muted/65 focus:border-accent focus:outline-none sm:text-sm dark:border-white/10 dark:bg-[#0B0B0F] dark:focus:border-emerald-400"
              />
            </label>
          )}
        </div>

        {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}

        {(!selected || checkingOnboarding) && !error && (
          <div className="space-y-4">
            <BrandLoader variant="inline" label="Loading your resumes…" />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((index) => (
                <div key={index} className="h-96 animate-pulse rounded-2xl border border-border bg-surface/80" />
              ))}
            </div>
          </div>
        )}

        {filter === "published" && selected?.length === 0 && (
          <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm dark:border-white/[0.08]">
            <Share2 className="size-5 text-accent dark:text-emerald-300" aria-hidden="true" />
            <h2 className="mt-3 font-display text-xl font-semibold">No published resumes</h2>
            <p className="my-3 text-sm text-ink-muted">Open a resume and select Share when it is ready to publish.</p>
            <Link className={cardPrimaryButton} href="/dashboard">Open My Resumes</Link>
          </div>
        )}

        {Boolean(selected?.length) && displayed?.length === 0 && (
          <p className="text-sm text-ink-muted">No resumes match that filter or search.</p>
        )}

        {displayed && !checkingOnboarding && (
          <motion.div
            variants={staggerContainer(0.04)}
            initial="hidden"
            animate="visible"
            className="grid items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6"
          >
            {displayed.map((resume) => {
              const path = `/resumes/${resume.id}`;
              const isBase = resume.kind === "base";
              return (
                <motion.article
                  key={resume.id}
                  variants={staggerItem}
                  {...cardHoverMotion}
                  className={`group relative flex h-full min-w-0 flex-col rounded-2xl border bg-surface shadow-2xs transition-shadow hover:shadow-md dark:border-white/[0.08] ${
                    isBase
                      ? "border-accent/45 ring-1 ring-accent/20 dark:border-emerald-400/40"
                      : "border-border hover:border-accent/35"
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className="studio-desk-bg block overflow-hidden rounded-t-2xl border-b border-border/80 p-4 dark:border-white/[0.08]"
                  >
                    <div className="aspect-[210/297] w-full overflow-hidden rounded-lg transition-transform duration-300 group-hover:scale-[1.015]">
                      <ResumeThumbnail
                        templateId={resume.template_id}
                        spacingMode={resume.spacing_mode}
                        content={resume.tailored_content}
                        className="h-full w-full"
                      />
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="min-w-0 break-words font-display text-base leading-snug font-bold text-ink">
                        <Link
                          href={path}
                          className="transition-colors after:absolute after:inset-0 after:z-0 group-hover:text-accent dark:group-hover:text-emerald-300"
                        >
                          {resume.title}
                        </Link>
                      </h2>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                          resume.published
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-200"
                            : isBase
                              ? "border-accent/20 bg-accent-soft text-accent dark:border-emerald-400/25 dark:text-emerald-300"
                              : "border-border bg-canvas text-ink-muted dark:border-white/10"
                        }`}
                      >
                        {resume.published ? "Published" : isBase ? "Base" : resume.kind === "tailored" ? "Tailored" : "Draft"}
                      </span>
                    </div>

                    {resume.job_title && resume.job_title !== resume.title && (
                      <p className="text-xs font-medium text-ink-muted">{resume.job_title}</p>
                    )}

                    <p className="mt-auto text-xs leading-relaxed text-ink-muted">
                      {TEMPLATE_REGISTRY.find((item) => item.id === resume.template_id)?.name ?? resume.template_id}
                      {" · "}
                      <time dateTime={resume.updated_at}>{new Date(resume.updated_at).toLocaleDateString()}</time>
                    </p>

                    <div className="relative z-10 flex items-center gap-2 border-t border-border/80 pt-3 dark:border-white/[0.08]">
                      <Link className={isBase ? cardPrimaryButton : cardSecondaryButton} href={path}>
                        <Pencil aria-hidden="true" className="size-3.5" />
                        <span>{isBase ? "Open & Edit" : "Edit"}</span>
                      </Link>
                      <button
                        type="button"
                        className={cardSecondaryButton}
                        onClick={() => {
                          setPrint(resume);
                          window.requestAnimationFrame(() => window.requestAnimationFrame(() => window.print()));
                        }}
                      >
                        <Printer aria-hidden="true" className="size-3.5" />
                        <span>PDF</span>
                      </button>
                      <details
                        className="group/actions relative ml-auto"
                        onKeyDown={(event) => {
                          if (event.key !== "Escape") return;
                          event.currentTarget.open = false;
                          event.currentTarget.querySelector("summary")?.focus();
                        }}
                      >
                        <summary
                          aria-label={`More actions for ${resume.title}`}
                          className={`${cardSecondaryButton} w-9 cursor-pointer list-none px-0 [&::-webkit-details-marker]:hidden`}
                        >
                          <MoreHorizontal aria-hidden="true" className="size-4" />
                        </summary>
                        <div className="absolute right-0 bottom-full z-20 mb-2 w-40 rounded-xl border border-border bg-elevated p-1.5 shadow-lg dark:border-white/10 dark:shadow-[0_18px_42px_-10px_rgba(0,0,0,0.85)]">
                          <Link className={menuItem} href={`${path}?view=preview`}>
                            <Eye aria-hidden="true" className="size-4" />Preview
                          </Link>
                          <Link className={menuItem} href={`${path}?view=share`}>
                            <Share2 aria-hidden="true" className="size-4" />Share
                          </Link>
                          <button
                            type="button"
                            disabled={busy}
                            className={menuItem}
                            onClick={(event) => {
                              event.currentTarget.closest("details")?.removeAttribute("open");
                              void copy(resume);
                            }}
                          >
                            <Copy aria-hidden="true" className="size-4" />Duplicate
                          </button>
                          <button
                            type="button"
                            className={`${menuItem} text-red-700 dark:text-red-300`}
                            aria-label={`Delete ${resume.title}`}
                            onClick={(event) => {
                              event.currentTarget.closest("details")?.removeAttribute("open");
                              setRemoved(resume);
                            }}
                          >
                            <Trash2 aria-hidden="true" className="size-4" />Delete
                          </button>
                        </div>
                      </details>
                    </div>
                  </div>
                </motion.article>
              );
            })}

            {!publishedOnly && filter === "all" && !query.trim() && (
              <motion.div
                variants={staggerItem}
                className="flex h-full min-h-72 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-border bg-surface/45 p-6 text-center dark:border-white/12 dark:bg-surface/30"
              >
                <span className="grid size-12 place-items-center rounded-2xl border border-accent/20 bg-accent-soft text-accent dark:border-emerald-400/25 dark:text-emerald-300">
                  <Sparkles aria-hidden="true" className="size-5" />
                </span>
                <div className="space-y-1">
                  <h2 className="font-display text-base font-bold text-ink">
                    {owned?.length ? "Tailor for a New Job" : "Create your first resume"}
                  </h2>
                  <p className="max-w-56 text-xs leading-relaxed text-ink-muted">
                    Match your permanent profile to a job description, or start a custom draft.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <Link className={cardPrimaryButton} href="/tailor">
                    <Sparkles aria-hidden="true" className="size-3.5" />
                    <span>+ Tailor for a New Job</span>
                  </Link>
                  <Link className={cardSecondaryButton} href="/create">
                    <FilePlus aria-hidden="true" className="size-3.5" />
                    <span>Create Resume</span>
                  </Link>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  className="min-h-8 text-xs font-semibold text-ink-muted underline-offset-4 hover:text-ink hover:underline disabled:opacity-50"
                  onClick={createFromProfile}
                >
                  Use Career Profile
                </button>
              </motion.div>
            )}
          </motion.div>
        )}
      </div>

      <dialog
        ref={dialog}
        onClose={() => setRemoved(null)}
        aria-labelledby="delete-resume-title"
        className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-2xl border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50 dark:border-white/10 print:hidden"
      >
        <h2 id="delete-resume-title" className="font-display text-lg font-bold">Delete resume?</h2>
        <p className="mt-2 text-sm text-ink-muted">
          {removed?.title} will be deleted and any public link will stop working.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className={secondaryClass} onClick={() => dialog.current?.close()}>Cancel</button>
          <button
            type="button"
            className="rounded-xl bg-red-700 px-3 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
            disabled={busy}
            onClick={deleteSaved}
          >
            Delete resume
          </button>
        </div>
      </dialog>

      {print && (
        <div className="hidden print:block">
          <ResumeRenderer templateId={print.template_id} spacingMode={print.spacing_mode} content={print.tailored_content} />
        </div>
      )}
    </AppShell>
  );
}
