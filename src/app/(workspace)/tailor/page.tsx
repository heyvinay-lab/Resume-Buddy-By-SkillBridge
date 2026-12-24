"use client";

import Link from "next/link";
import { FileText, LockKeyhole } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { actionClass } from "@/components/home/MarketingChrome";
import { AppShell } from "@/components/layout/AppShell";
import { inputClass } from "@/components/resumes/ResumeFields";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import { JobFitReview } from "@/components/resumes/JobFitReview";
import type { JobFit } from "@/lib/ai/job-fit";
import { apiFetch, fetchMasterBank, fetchResumes, tailorResume } from "@/lib/api/client";
import type { ResumeTemplateId, TailoredResume } from "@/types/resume";

export default function TailorPage() {
  const { user } = useAuth();
  return <TailorForm key={user?.uid} uid={user?.uid} />;
}

function TailorForm({ uid }: { uid?: string }) {
  const router = useRouter();
  const [fit, setFit] = useState<JobFit | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [resumes, setResumes] = useState<TailoredResume[] | null>(null);
  const [profileReady, setProfileReady] = useState(false);
  const [description, setDescription] = useState("");
  const [source, setSource] = useState("");
  const [template, setTemplate] = useState<ResumeTemplateId>("classic-ats");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!uid) return;
    let active = true;
    void Promise.all([fetchMasterBank(), fetchResumes()]).then(([bank, saved]) => {
      if (!active) return;
      setProfileReady(bank.items.length > 0 || Boolean(bank.profile.summary?.trim()));
      setResumes(saved.resumes);
    }).catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [uid]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (fit?.score != null) return createDraft();
    setBusy(true);
    setReviewing(true);
    setError("");
    try {
      setFit(await apiFetch<JobFit>("/api/tailor?mode=fit", {
        method: "POST",
        body: JSON.stringify({ job_description: description, source_resume_id: source || undefined }),
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Fit review failed. Please try again.");
    } finally {
      setReviewing(false);
      setBusy(false);
    }
  }

  async function createDraft() {
    setBusy(true);
    setError("");
    try {
      const result = await tailorResume({
        job_description: description,
        template_id: template,
        ...(source ? { source_resume_id: source } : {}),
      });
      router.push(`/resumes/${result.resume.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tailoring could not finish. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return <AppShell title="Tailor for a job" subtitle="Check your experience against the role before creating a separate resume." breadcrumbs={[{ label: "My Resumes", href: "/dashboard" }, { label: "Tailor for a job" }]}>
    <form onSubmit={submit} className="workspace-enter mx-auto grid max-w-3xl gap-5 rounded-3xl border border-border bg-surface p-5 shadow-[0_14px_40px_-14px_rgba(20,20,19,0.12)] dark:shadow-[0_18px_48px_-14px_rgba(0,0,0,0.65)] sm:p-7">
      <div className="grid gap-2 rounded-2xl border border-border bg-canvas/65 px-4 py-3">
        <p className="flex items-center gap-2 text-xs text-ink-muted">
          <LockKeyhole aria-hidden="true" className="size-3.5 shrink-0 text-accent dark:text-purple-300" />
          Tailoring creates a separate resume from the information you select.
        </p>
        <label className="grid gap-1.5 text-xs font-semibold">Use career information from
        <select disabled={busy || !resumes} className={inputClass} value={source} onChange={(event) => { setFit(null); setError(""); setSource(event.target.value); }}>
          <option value="">Career Profile{resumes && !profileReady ? " (add entries first)" : ""}</option>
          {resumes?.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}
        </select>
        </label>
      </div>
      {!profileReady && !source && resumes && <p className="text-sm text-ink-muted">
        Select a saved resume, <Link className="underline" href="/profile">add career entries</Link>, or <Link className="underline" href="/create?mode=import">import a resume</Link>.
      </p>}
      <label className="grid gap-1.5 text-xs font-semibold">Job description
        <textarea disabled={busy} className={`${inputClass} rounded-2xl p-3.5 leading-relaxed`} rows={10} required minLength={40} maxLength={20_000}
          placeholder="Paste the job listing, including responsibilities and requirements." value={description} onChange={(event) => { setFit(null); setError(""); setDescription(event.target.value); }} />
      </label>
      <p className="-mt-3 text-right text-xs tabular-nums text-ink-muted">{description.length.toLocaleString()} / 20,000 characters</p>
      <div className="grid gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-display text-sm font-bold"><FileText aria-hidden="true" className="size-4 text-accent dark:text-purple-300" />Resume layout</span>
          <Link href="/preview" className="text-xs font-semibold text-accent hover:underline dark:text-purple-300">Preview Templates</Link>
        </div>
        <label className="grid gap-1.5 text-xs font-semibold"><span className="sr-only">Template</span>
        <select disabled={busy} className={inputClass} value={template} onChange={(event) => setTemplate(event.target.value as ResumeTemplateId)}>
          {TEMPLATE_REGISTRY.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
        </label>
      </div>
      <p className="text-sm leading-6 text-ink-muted">Reviewing fit sends the job description and visible career text to AI. Review and draft creation each use one AI request. A review saves no changes. You control every suggested edit before adding it.</p>
      {fit && <JobFitReview fit={fit} />}
      {error && <p className="text-sm text-red-700 dark:text-red-300" role="alert">{error}</p>}
      <div className="flex flex-wrap items-center gap-4">
      <button type="submit" className={`${actionClass} justify-self-start disabled:cursor-not-allowed disabled:opacity-55`}
        disabled={busy || !resumes || (!source && !profileReady) || description.trim().length < 40}>
        {reviewing ? "Checking projects and skills…" : busy ? "Preparing your draft…" : fit?.score != null ? "Create tailored resume" : "Review job fit"}
      </button>
      {fit?.score == null && <button type="button" className="text-sm underline disabled:opacity-50"
        disabled={busy || !resumes || (!source && !profileReady) || description.trim().length < 40}
        onClick={createDraft}>Create tailored resume without review</button>}
      </div>
    </form>
  </AppShell>;
}
