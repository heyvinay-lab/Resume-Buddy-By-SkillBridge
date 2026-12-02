"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Loader2,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { AppShell } from "@/components/layout/AppShell";
import { useToast } from "@/components/ui/ToastProvider";
import { fetchMasterBank, tailorResume } from "@/lib/api/client";
import type { MasterBankItem, SpacingMode } from "@/types/resume";

const PROGRESS_STEPS = [
  "Analyzing Job Description keywords and requirements...",
  "Selecting highest-impact 1-page items from your Master Bank...",
  "Verifying zero hallucinations and computing ATS match score...",
] as const;

export default function TailorPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [loadingBank, setLoadingBank] = useState(true);
  const [bankItems, setBankItems] = useState<MasterBankItem[]>([]);

  const [companyName, setCompanyName] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [spacingMode, setSpacingMode] = useState<SpacingMode>("standard");
  const [jobDescription, setJobDescription] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [progressStep, setProgressStep] = useState(0);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    async function loadBank() {
      try {
        const res = await fetchMasterBank((msg) =>
          showToast({ type: "error", message: msg })
        );
        if (active) setBankItems(res.items);
      } catch {
        // Error toast already fired
      } finally {
        if (active) setLoadingBank(false);
      }
    }
    loadBank();
    return () => {
      active = false;
    };
  }, [authLoading, user, showToast]);

  useEffect(() => {
    if (!submitting) return;
    const timer = window.setInterval(() => {
      setProgressStep((prev) =>
        prev < PROGRESS_STEPS.length - 1 ? prev + 1 : prev
      );
    }, 1800);
    return () => window.clearInterval(timer);
  }, [submitting]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (bankItems.length === 0) {
      showToast({
        type: "error",
        message: "Add items to your Master Bank before tailoring a resume.",
      });
      return;
    }

    if (jobDescription.trim().length < 40) {
      showToast({
        type: "error",
        message: "Paste at least 40 characters of the Job Description.",
      });
      return;
    }

    setProgressStep(0);
    setSubmitting(true);
    try {
      const res = await tailorResume(
        {
          company_name: companyName.trim(),
          role_title: roleTitle.trim(),
          job_description: jobDescription.trim(),
          ...(jobUrl.trim() ? { job_url: jobUrl.trim() } : {}),
          template_id: "portfolio-v1",
          spacing_mode: spacingMode,
        },
        (msg) => showToast({ type: "error", message: msg })
      );

      showToast({
        type: "success",
        message: `Tailored draft created via ${res.provider_used}. Redirecting to Studio...`,
      });
      router.push(`/resumes/${res.resume.id}`);
    } catch {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Tailor Resume to Job Description"
      subtitle="Generate a grounded 1-page A4 resume tailored to a target role without modifying your permanent Master Bank."
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form Column */}
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-2xl border border-border bg-surface p-6 shadow-2xs lg:col-span-8"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="tailor-company"
                className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-ink-muted"
              >
                Company Name *
              </label>
              <input
                id="tailor-company"
                type="text"
                required
                disabled={submitting}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g., Razorpay"
                className="w-full rounded-xl border border-border px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none disabled:bg-canvas"
              />
            </div>

            <div>
              <label
                htmlFor="tailor-role"
                className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-ink-muted"
              >
                Role Title *
              </label>
              <input
                id="tailor-role"
                type="text"
                required
                disabled={submitting}
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                placeholder="e.g., Software Engineer Intern (Android & Web)"
                className="w-full rounded-xl border border-border px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none disabled:bg-canvas"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="tailor-url"
                className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-ink-muted"
              >
                Job Posting URL (optional)
              </label>
              <input
                id="tailor-url"
                type="url"
                disabled={submitting}
                value={jobUrl}
                onChange={(e) => setJobUrl(e.target.value)}
                placeholder="https://careers.example.com/jobs/123"
                className="w-full rounded-xl border border-border px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none disabled:bg-canvas"
              />
            </div>

            <div>
              <label
                htmlFor="tailor-spacing"
                className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-ink-muted"
              >
                Target Density
              </label>
              <select
                id="tailor-spacing"
                disabled={submitting}
                value={spacingMode}
                onChange={(e) => setSpacingMode(e.target.value as SpacingMode)}
                className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none disabled:bg-canvas"
              >
                <option value="compact">Compact (dense 1-page fit)</option>
                <option value="standard">Standard (Portfolio v1 default)</option>
                <option value="relaxed">Relaxed (more whitespace)</option>
              </select>
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label
                htmlFor="tailor-jd"
                className="font-mono text-[11px] uppercase tracking-wider text-ink-muted"
              >
                Job Description *
              </label>
              <span className="font-mono text-[11px] text-ink-muted">
                {jobDescription.trim().length} chars (min 40)
              </span>
            </div>
            <textarea
              id="tailor-jd"
              rows={11}
              required
              minLength={40}
              disabled={submitting}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the full responsibilities, qualifications, and tech stack from the job listing..."
              className="w-full rounded-xl border border-border px-3.5 py-3 text-sm leading-relaxed text-ink focus:border-accent focus:outline-none disabled:bg-canvas"
            />
          </div>

          {submitting ? (
            <div className="space-y-2.5 rounded-xl border border-accent/30 bg-accent-soft/40 p-4">
              {PROGRESS_STEPS.map((stepText, idx) => {
                const done = idx < progressStep;
                const active = idx === progressStep;
                return (
                  <div
                    key={stepText}
                    className="flex items-center gap-2.5 text-xs font-medium"
                  >
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : active ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-accent" />
                    ) : (
                      <span className="h-2 w-2 rounded-full bg-stone-300" />
                    )}
                    <span className={active ? "font-semibold text-ink" : "text-ink-muted"}>
                      {stepText}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={submitting || loadingBank || bankItems.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {submitting ? "Tailoring Resume..." : "Tailor Resume & Open Studio"}
            </button>
          </div>
        </form>

        {/* Master Bank Readiness Sidebar */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-2xs">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-widest text-accent">
                Source Readiness
              </span>
              <Database className="h-4 w-4 text-accent" />
            </div>

            {loadingBank ? (
              <div className="flex items-center gap-2 py-4 text-xs text-ink-muted">
                <Loader2 className="h-4 w-4 animate-spin text-accent" />
                Checking Master Bank...
              </div>
            ) : bankItems.length === 0 ? (
              <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <p>
                    Your Master Bank is empty. Add your career items or upload
                    a PDF first.
                  </p>
                </div>
                <Link
                  href="/master-bank"
                  className="inline-flex rounded-lg bg-amber-900 px-3 py-1.5 font-semibold text-white"
                >
                  Go to Master Bank
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="font-display text-2xl font-bold text-ink">
                  {bankItems.length} items ready
                </p>
                <p className="text-xs leading-relaxed text-ink-muted">
                  The AI engine can only select and refine bullets grounded in
                  these verified Master Bank items:
                </p>
                <ul className="space-y-1.5 font-mono text-xs text-ink">
                  {(
                    [
                      "experience",
                      "project",
                      "education",
                      "skill",
                      "certification",
                      "achievement",
                    ] as const
                  ).map((type) => {
                    const count = bankItems.filter(
                      (item) => item.item_type === type
                    ).length;
                    return (
                      <li
                        key={type}
                        className="flex items-center justify-between rounded-lg bg-canvas px-3 py-1.5"
                      >
                        <span className="capitalize text-ink-muted">{type}</span>
                        <span className="font-semibold text-ink">{count}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
