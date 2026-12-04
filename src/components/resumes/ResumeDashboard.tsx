"use client";

import { Copy, FilePlus, FileText, Pencil, Printer, Share2, Sparkles, Trash2, Upload } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { actionClass, secondaryClass } from "@/components/home/MarketingChrome";
import { AppShell } from "@/components/layout/AppShell";
import { ResumeRenderer } from "@/components/templates/ResumeRenderer";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import { useToast } from "@/components/ui/ToastProvider";
import { createResume, deleteResumeById, fetchResumes } from "@/lib/api/client";
import { resolveEffectiveSpacing } from "@/lib/resume/spacing-preference";
import type { TailoredResume } from "@/types/resume";
import { smallButton } from "./ResumeFields";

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

  const owned = resumes?.filter((resume) => resume.user_id === uid && (!publishedOnly || resume.published));
  const displayed = owned?.filter((resume) => resume.title.toLowerCase().includes(query.trim().toLowerCase()));

  return <AppShell maxWidth="7xl" title={publishedOnly ? "Published Resumes" : "My Resumes"}
    subtitle={publishedOnly ? "Manage the versions recruiters can view." : "Create and manage independent versions of your resume."}>
    <div className="grid gap-6 print:hidden">
      {!publishedOnly && <div className="flex flex-wrap gap-2">
        <Link href="/create" className={actionClass}><FilePlus className="size-4" />Create New Resume</Link>
        <Link href="/create?mode=import" className={secondaryClass}><Upload className="size-4" />Import Resume</Link>
        <Link href="/create?mode=tailor" className={secondaryClass}><Sparkles className="size-4" />Tailor for a Job</Link>
        <button type="button" disabled={busy} className={secondaryClass} onClick={async () => {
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
        }}>Use Career Profile</button>
      </div>}
      <nav aria-label="Workspace sections" className="flex flex-wrap gap-x-5 gap-y-2 border-y border-border py-2.5 text-sm font-medium">
        {([["/dashboard", "My Resumes"], ["/profile", "Career Profile"], ["/published", "Published Resumes"], ["/preview", "Template Gallery"], ["/settings", "Account Settings"]] as const)
          .map(([href, label]) => <Link className="inline-flex min-h-9 items-center text-ink-muted hover:text-ink hover:underline" key={href}
            aria-current={href === (publishedOnly ? "/published" : "/dashboard") ? "page" : undefined} href={href}>{label}</Link>)}
      </nav>

      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
      {!owned && !error && <div role="status" className="grid gap-3 sm:grid-cols-2"><span className="sr-only">Loading resumes</span><div className="h-33 animate-pulse rounded-xl bg-surface" /><div className="h-33 animate-pulse rounded-xl bg-surface" /></div>}
      {owned?.length === 0 && <div className="rounded-xl border border-border bg-surface p-7">
        <FileText className="size-6 text-violet-700 dark:text-violet-300" aria-hidden="true" />
        <h2 className="mt-4 text-xl font-semibold">{publishedOnly ? "No published resumes" : "Create your first resume"}</h2>
        <p className="my-3 max-w-md text-sm leading-6 text-ink-muted">
          {publishedOnly ? "Open a resume and select Share when it is ready to publish." : "Start with a blank sheet, import an existing file, or reuse entries from your career profile."}
        </p>
        <Link className={actionClass} href={publishedOnly ? "/dashboard" : "/create"}>{publishedOnly ? "Open My Resumes" : "Get Started"}</Link>
      </div>}

      {Boolean(owned?.length) && <label className="grid max-w-xs gap-1 text-sm font-medium">Find a resume
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} className="min-h-10 rounded-lg border border-border bg-surface px-3" />
      </label>}
      {Boolean(owned?.length) && displayed?.length === 0 && <p className="text-sm text-ink-muted">No resumes match that name.</p>}
      <div className="grid gap-3 md:grid-cols-2">
        {displayed?.map((resume) => {
          const path = `/resumes/${resume.id}`;
          return <article key={resume.id} className="grid gap-4 rounded-xl border border-border bg-surface p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="break-words text-base font-semibold"><Link href={path} className="hover:underline">{resume.title}</Link></h2>
                <p className="mt-1 text-sm text-ink-muted">{TEMPLATE_REGISTRY.find((item) => item.id === resume.template_id)?.name ?? resume.template_id}
                  {" · "}<time dateTime={resume.updated_at}>{new Date(resume.updated_at).toLocaleDateString()}</time>
                </p>
                {resume.job_title && <p className="mt-1 text-sm text-ink-muted">{resume.job_title}</p>}
              </div>
              <span className={`rounded-md px-2 py-1 text-xs font-medium ${resume.published ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200" : "bg-canvas text-ink-muted"}`}>{resume.published ? "Published" : "Draft"}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Link className={smallButton} href={path}><Pencil className="size-4" />Edit</Link>
              <Link className={smallButton} href={`${path}?view=preview`}>Preview</Link>
              <button type="button" disabled={busy} className={smallButton} onClick={() => void copy(resume)}><Copy className="size-4" />Duplicate</button>
              <button type="button" className={smallButton} onClick={() => {
                setPrint(resume);
                window.requestAnimationFrame(() => window.requestAnimationFrame(() => window.print()));
              }}><Printer className="size-4" />PDF</button>
              <Link className={smallButton} href={`${path}?view=share`}><Share2 className="size-4" />Share</Link>
              <button type="button" className={smallButton} aria-label={`Delete ${resume.title}`} title="Delete resume" onClick={() => setRemoved(resume)}><Trash2 className="size-4" /></button>
            </div>
          </article>;
        })}
      </div>
    </div>
    <dialog ref={dialog} onClose={() => setRemoved(null)} aria-labelledby="delete-resume-title"
      className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-xl border border-border bg-surface p-6 text-ink backdrop:bg-black/45 print:hidden">
      <h2 id="delete-resume-title" className="text-lg font-semibold">Delete resume?</h2>
      <p className="mt-2 text-sm text-ink-muted">{removed?.title} will be deleted and any public link will stop working.</p>
      <div className="mt-4 flex gap-2">
        <button type="button" className={smallButton} onClick={() => dialog.current?.close()}>Cancel</button>
        <button type="button" className="rounded-lg bg-red-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={busy} onClick={deleteSaved}>Delete resume</button>
      </div>
    </dialog>
    {print && <div className="hidden print:block"><ResumeRenderer templateId={print.template_id} spacingMode={print.spacing_mode} content={print.tailored_content} /></div>}
  </AppShell>;
}
