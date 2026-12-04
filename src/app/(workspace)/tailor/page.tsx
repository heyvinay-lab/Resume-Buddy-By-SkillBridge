"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { actionClass } from "@/components/home/MarketingChrome";
import { AppShell } from "@/components/layout/AppShell";
import { inputClass } from "@/components/resumes/ResumeFields";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import { fetchMasterBank, fetchResumes, tailorResume } from "@/lib/api/client";
import type { ResumeTemplateId, TailoredResume } from "@/types/resume";

export default function TailorPage() {
  const router = useRouter();
  const { user } = useAuth();
  const uid = user?.uid;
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

  return <AppShell title="Tailor for a job" subtitle="Create a separate resume using your existing career information.">
    <form onSubmit={submit} className="grid max-w-3xl gap-4 rounded-xl border border-border bg-surface p-4 sm:p-6">
      <label className="grid gap-1 text-sm font-semibold">Use career information from
        <select disabled={busy || !resumes} className={inputClass} value={source} onChange={(event) => setSource(event.target.value)}>
          <option value="">Career Profile{resumes && !profileReady ? " (add entries first)" : ""}</option>
          {resumes?.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}
        </select>
      </label>
      {!profileReady && !source && resumes && <p className="text-sm text-ink-muted">
        Select a saved resume, <Link className="underline" href="/profile">add career entries</Link>, or <Link className="underline" href="/create?mode=import">import a resume</Link>.
      </p>}
      <label className="grid gap-1 text-sm font-semibold">Job description
        <textarea disabled={busy} className={inputClass} rows={10} required minLength={40} maxLength={20_000}
          placeholder="Paste the job listing, including responsibilities and requirements." value={description} onChange={(event) => setDescription(event.target.value)} />
      </label>
      <p className="text-right text-xs text-ink-muted">{description.length.toLocaleString()} / 20,000 characters</p>
      <label className="grid gap-1 text-sm font-semibold">Template
        <select disabled={busy} className={inputClass} value={template} onChange={(event) => setTemplate(event.target.value as ResumeTemplateId)}>
          {TEMPLATE_REGISTRY.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <p className="text-sm leading-6 text-ink-muted">The job description and selected career text are sent to the AI provider. Review suggestions before adding them to the draft.</p>
      {error && <p className="text-sm text-red-700 dark:text-red-300" role="alert">{error}</p>}
      <button className={`${actionClass} justify-self-start disabled:cursor-not-allowed disabled:opacity-55`}
        disabled={busy || !resumes || (!source && !profileReady) || description.trim().length < 40}>
        {busy ? "Analyzing the job and preparing your draft…" : "Create tailored resume"}
      </button>
    </form>
  </AppShell>;
}
