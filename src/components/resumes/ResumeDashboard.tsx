"use client";

import { motion } from "framer-motion";
import { Copy, Eye, FilePlus, MoreHorizontal, Pencil, Printer, Search, Share2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { actionClass, secondaryClass } from "@/components/home/MarketingChrome";
import { AppShell } from "@/components/layout/AppShell";
import { ResumeThumbnail } from "@/components/resume/ResumeThumbnail";
import { ResumeRenderer } from "@/components/templates/ResumeRenderer";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import { useToast } from "@/components/ui/ToastProvider";
import { createResume, deleteResumeById, fetchResumes } from "@/lib/api/client";
import { cardHoverMotion, SNAPPY_SPRING, staggerContainer, staggerItem } from "@/lib/motion";
import { resolveEffectiveSpacing } from "@/lib/resume/spacing-preference";
import type { TailoredResume } from "@/types/resume";
import { smallButton } from "./ResumeFields";

const menuItem = "flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-xs font-semibold text-ink transition hover:bg-canvas disabled:opacity-50";
const filters = [{ href: "/dashboard", label: "All" }, { href: "/published", label: "Published" }] as const;

export function ResumeDashboard({ publishedOnly = false }: { publishedOnly?: boolean }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [resumes, setResumes] = useState<TailoredResume[] | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [removed, setRemoved] = useState<TailoredResume | null>(null);
  const [busy, setBusy] = useState(false);
  const profileRequest = useRef<string | null>(null);
  const [print, setPrint] = useState<TailoredResume | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const uid = user?.uid;

  useEffect(() => {
    if (!uid) return;
    let active = true;
    void fetchResumes().then((res) => {
      if (active) setResumes(res.resumes.filter((item) => item.user_id === uid).map(resolveEffectiveSpacing));
    }).catch((err) => {
      if (active) setError(err.message);
    });
    return () => { active = false; };
  }, [uid]);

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
  const published = owned?.filter((resume) => resume.published);
  const selected = publishedOnly ? published : owned;
  const displayed = selected
    ?.filter((resume) => resume.title.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => Number(b.kind === "base") - Number(a.kind === "base"));

  return (
    <AppShell title={publishedOnly ? "Published Resumes" : "My Resumes"}
      subtitle={publishedOnly ? "Manage the versions recruiters can view." : user?.displayName ? `Welcome back, ${user.displayName.split(" ")[0]}` : "Build and manage versions of your resume."}>
      <div className="space-y-5 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Filter resumes" className="inline-flex items-center gap-1 rounded-2xl border border-border bg-surface p-1 shadow-2xs">
            {filters.map(({ href, label }) => {
              const active = href === (publishedOnly ? "/published" : "/dashboard");
              const count = href === "/published" ? published?.length : owned?.length;
              return <Link key={href} href={href} aria-current={active ? "page" : undefined}
                className={`relative isolate inline-flex min-h-8 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold ${active ? "text-accent dark:text-purple-300" : "text-ink-muted hover:text-ink"}`}>
                {active && <motion.span layoutId="dashboard-filter-pill" transition={SNAPPY_SPRING} className="absolute inset-0 -z-10 rounded-xl border border-accent/20 bg-accent-soft" />}
                {label}{count !== undefined && <span className="rounded-full bg-canvas/75 px-1.5 py-0.5 text-[10px] tabular-nums">{count}</span>}
              </Link>;
            })}
          </nav>
          {Boolean(selected?.length) && <label className="relative w-full max-w-56">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" />
            <span className="sr-only">Find a resume</span>
            <input type="search" placeholder="Find a resume" value={query} onChange={(event) => setQuery(event.target.value)}
              className="min-h-9 w-full rounded-xl border border-border bg-surface py-1.5 pr-3 pl-9 text-sm" />
          </label>}
        </div>
        {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
        {!selected && !error && <div role="status" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <span className="sr-only">Loading resumes</span>
          {[1, 2, 3].map((index) => <div key={index} className="h-80 animate-pulse rounded-2xl border border-border bg-surface/80" />)}
        </div>}
        {publishedOnly && selected?.length === 0 && <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
          <Share2 className="size-5 text-accent dark:text-purple-300" aria-hidden="true" />
          <h2 className="mt-3 font-display text-xl font-semibold">No published resumes</h2>
          <p className="my-3 text-sm text-ink-muted">Open a resume and select Share when it is ready to publish.</p>
          <Link className={actionClass} href="/dashboard">Open My Resumes</Link>
        </div>}
        {Boolean(selected?.length) && displayed?.length === 0 && <p className="text-sm text-ink-muted">No resumes match that name.</p>}
        {displayed && <motion.div variants={staggerContainer(0.04)} initial="hidden" animate="visible"
          className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {displayed.map((resume) => {
            const path = `/resumes/${resume.id}`;
            const isBase = resume.kind === "base";
            return <motion.article key={resume.id} variants={staggerItem} {...cardHoverMotion}
              className={`group relative flex min-w-0 flex-col rounded-2xl border bg-surface shadow-2xs transition-shadow hover:shadow-md ${isBase ? "border-accent/45 ring-1 ring-accent/20 dark:border-purple-400/40" : "border-border hover:border-accent/35"}`}>
              <Link href={path} aria-label={`Open ${resume.title}`} className="studio-desk-bg block overflow-hidden rounded-t-2xl border-b border-border/80 p-4">
                <div aria-hidden="true" className="aspect-[210/297] overflow-hidden rounded-lg transition-transform duration-300 group-hover:scale-[1.015]">
                  <ResumeThumbnail templateId={resume.template_id} spacingMode={resume.spacing_mode} content={resume.tailored_content} className="h-full w-full" />
                </div>
              </Link>
              <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="min-w-0 break-words font-display text-base leading-snug font-bold">
                    <Link href={path} className="hover:text-accent dark:hover:text-purple-300">{resume.title}</Link>
                  </h2>
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${resume.published
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-200"
                    : isBase ? "border-accent/20 bg-accent-soft text-accent dark:text-purple-300" : "border-border bg-canvas text-ink-muted"}`}>
                    {resume.published ? "Published" : isBase ? "Base resume" : "Draft"}
                  </span>
                </div>
                {resume.job_title && resume.job_title !== resume.title && <p className="text-xs font-medium text-ink-muted">{resume.job_title}</p>}
                <p className="mt-auto text-xs leading-relaxed text-ink-muted">
                  {TEMPLATE_REGISTRY.find((item) => item.id === resume.template_id)?.name ?? resume.template_id}
                  {" · "}<time dateTime={resume.updated_at}>{new Date(resume.updated_at).toLocaleDateString()}</time>
                </p>
                <div className="flex items-center gap-2 border-t border-border/80 pt-3">
                  <Link className={isBase ? actionClass : smallButton} href={path}><Pencil aria-hidden="true" className="size-3.5" />Edit</Link>
                  <button type="button" className={smallButton} onClick={() => {
                    setPrint(resume);
                    window.requestAnimationFrame(() => window.requestAnimationFrame(() => window.print()));
                  }}><Printer aria-hidden="true" className="size-3.5" />PDF</button>
                  <details className="group/actions relative ml-auto" onKeyDown={(event) => {
                    if (event.key !== "Escape") return;
                    event.currentTarget.open = false;
                    event.currentTarget.querySelector("summary")?.focus();
                  }}>
                    <summary aria-label={`More actions for ${resume.title}`} className={`${smallButton} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
                      <MoreHorizontal aria-hidden="true" className="size-4" />
                    </summary>
                    <div className="absolute right-0 bottom-full z-20 mb-2 w-40 rounded-xl border border-border bg-elevated p-1.5 shadow-lg">
                      <Link className={menuItem} href={`${path}?view=preview`}><Eye aria-hidden="true" className="size-4" />Preview</Link>
                      <Link className={menuItem} href={`${path}?view=share`}><Share2 aria-hidden="true" className="size-4" />Share</Link>
                      <button type="button" disabled={busy} className={menuItem} onClick={(event) => {
                        event.currentTarget.closest("details")?.removeAttribute("open");
                        void copy(resume);
                      }}><Copy aria-hidden="true" className="size-4" />Duplicate</button>
                      <button type="button" className={`${menuItem} text-red-700 dark:text-red-300`} aria-label={`Delete ${resume.title}`} onClick={(event) => {
                        event.currentTarget.closest("details")?.removeAttribute("open");
                        setRemoved(resume);
                      }}><Trash2 aria-hidden="true" className="size-4" />Delete</button>
                    </div>
                  </details>
                </div>
              </div>
            </motion.article>;
          })}
          {!publishedOnly && !query.trim() && (
            <motion.div variants={staggerItem} className="flex min-h-58 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-border bg-surface/35 p-5 text-center">
              <span className="grid size-11 place-items-center rounded-2xl border border-accent/20 bg-accent-soft text-accent dark:text-purple-300">
                <FilePlus aria-hidden="true" className="size-5" />
              </span>
              <h2 className="font-display text-base font-bold">{owned?.length ? "Start another resume" : "Create your first resume"}</h2>
              <p className="max-w-52 text-xs leading-relaxed text-ink-muted">Start with a blank sheet, import a file, or tailor for a job.</p>
              <Link className={actionClass} href="/create">Create Resume</Link>
              <button type="button" disabled={busy} className="min-h-9 text-xs font-semibold text-ink-muted underline-offset-4 hover:text-ink hover:underline disabled:opacity-50" onClick={createFromProfile}>
                Use Career Profile
              </button>
            </motion.div>
          )}
        </motion.div>}
      </div>
      <dialog ref={dialog} onClose={() => setRemoved(null)} aria-labelledby="delete-resume-title"
        className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-2xl border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/45 print:hidden">
        <h2 id="delete-resume-title" className="font-display text-lg font-bold">Delete resume?</h2>
        <p className="mt-2 text-sm text-ink-muted">{removed?.title} will be deleted and any public link will stop working.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className={secondaryClass} onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="button" className="rounded-xl bg-red-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={busy} onClick={deleteSaved}>Delete resume</button>
        </div>
      </dialog>
      {print && <div className="hidden print:block"><ResumeRenderer templateId={print.template_id} spacingMode={print.spacing_mode} content={print.tailored_content} /></div>}
    </AppShell>
  );
}
