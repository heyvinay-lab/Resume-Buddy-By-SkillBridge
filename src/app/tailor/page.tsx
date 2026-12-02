"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  ExternalLink,
  LayoutTemplate,
  Loader2,
  Lock,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { AppShell } from "@/components/layout/AppShell";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import { useToast } from "@/components/ui/ToastProvider";
import { fetchMasterBank, tailorResume } from "@/lib/api/client";
import { hasCompletedOnboarding } from "@/lib/resume/base-resume";
import type { MasterBankItem, ResumeTemplateId } from "@/types/resume";

const TAILOR_STEPS = [
  "Detecting company name, role title, and key requirements...",
  "Selecting best-matching items from your permanent Profile...",
  "Drafting grounded 1-page A4 rewrites and saving tailored resume...",
] as const;

export default function TailorPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [bankItems, setBankItems] = useState<MasterBankItem[]>([]);
  const [jobDescription, setJobDescription] = useState("");
  const [templateId, setTemplateId] =
    useState<ResumeTemplateId>("portfolio-v1");

  const [submitting, setSubmitting] = useState(false);
  const [progressStep, setProgressStep] = useState(0);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;

    async function loadProfile() {
      try {
        const res = await fetchMasterBank((msg) =>
          showToast({ type: "error", message: msg })
        );
        if (!active) return;

        if (!hasCompletedOnboarding(res.profile, res.items)) {
          router.replace("/onboarding");
          return;
        }
        setBankItems(res.items);
      } catch {
        // Error toast already fired
      } finally {
        if (active) setLoadingProfile(false);
      }
    }

    loadProfile();
    return () => {
      active = false;
    };
  }, [authLoading, user, router, showToast]);

  useEffect(() => {
    if (!submitting) return;
    const timer = window.setInterval(() => {
      setProgressStep((prev) =>
        prev < TAILOR_STEPS.length - 1 ? prev + 1 : prev
      );
    }, 1700);
    return () => window.clearInterval(timer);
  }, [submitting]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (bankItems.length === 0) {
      showToast({
        type: "error",
        message: "Add at least one career entry on your Profile before creating a tailored resume.",
      });
      return;
    }

    if (jobDescription.trim().length < 40) {
      showToast({
        type: "error",
        message: "Paste at least 40 characters of the job listing.",
      });
      return;
    }

    setProgressStep(0);
    setSubmitting(true);
    try {
      const res = await tailorResume(
        {
          job_description: jobDescription.trim(),
          template_id: templateId,
        },
        (msg) => showToast({ type: "error", message: msg })
      );

      showToast({
        type: "success",
        message: `Tailored resume created via ${res.provider_used}. Opening Studio...`,
      });
      router.push(`/resumes/${res.resume.id}`);
    } catch {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Create Tailored Resume"
      subtitle="Paste an entire job listing in one box. AI detects the company and role and formats your permanent Profile into a 1-page A4 resume."
    >
      {loadingProfile ? (
        <div className="flex h-60 items-center justify-center rounded-2xl border border-border bg-surface">
          <Loader2 className="h-5 w-5 animate-spin text-accent" />
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="mx-auto max-w-3xl space-y-6 rounded-2xl border border-border bg-surface p-6 shadow-xs"
        >
          {bankItems.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
              <span>
                Your Profile has a summary saved, but no experience/project/skill
                entries yet. Add at least one entry first so AI can build a
                grounded resume.
              </span>
              <Link
                href="/profile"
                className="rounded-lg bg-amber-900 px-3 py-1.5 font-semibold text-white"
              >
                Open Profile
              </Link>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-canvas/70 px-4 py-2.5 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-2">
                <Lock className="h-3.5 w-3.5 text-accent" />
                <span>
                  Tailoring reads{" "}
                  <strong className="text-ink">{bankItems.length} item(s)</strong>{" "}
                  from your permanent{" "}
                  <Link href="/profile" className="text-accent underline">
                    Profile
                  </Link>{" "}
                  without modifying it.
                </span>
              </span>
            </div>
          )}

          {/* Single Paste Box */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="tailor-jd"
                className="font-mono text-[11px] uppercase tracking-wider text-ink-muted"
              >
                Paste Complete Job Listing / Description *
              </label>
              <span className="font-mono text-[11px] text-ink-muted">
                {jobDescription.trim().length} chars (min 40)
              </span>
            </div>
            <textarea
              id="tailor-jd"
              rows={12}
              required
              minLength={40}
              disabled={submitting}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the entire job post here — company description, role title, responsibilities, required tech stack, and qualifications all together. AI will detect the company and role automatically..."
              className="w-full rounded-xl border border-border px-4 py-3 text-sm leading-relaxed text-ink focus:border-accent focus:outline-none disabled:bg-canvas"
            />
          </div>

          {/* Template Selector */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                <LayoutTemplate className="h-3.5 w-3.5 text-accent" />
                Resume Template
              </span>
              <Link
                href="/preview"
                target="_blank"
                className="inline-flex items-center gap-1 font-mono text-[11px] text-accent hover:underline"
              >
                Preview Templates
                <ExternalLink className="h-3 w-3" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {TEMPLATE_REGISTRY.map((tpl) => {
                const selected = templateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    disabled={submitting}
                    onClick={() => setTemplateId(tpl.id)}
                    className={
                      selected
                        ? "rounded-xl border-2 border-accent bg-accent-soft/40 p-4 text-left transition"
                        : "rounded-xl border border-border bg-canvas/50 p-4 text-left transition hover:border-accent/40"
                    }
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-ink">
                        {tpl.name}
                      </span>
                      <span className="rounded-full bg-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-ink-muted">
                        {tpl.columns} col • A4
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                      {tpl.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {submitting ? (
            <div className="space-y-2.5 rounded-xl border border-accent/30 bg-accent-soft/40 p-4">
              {TAILOR_STEPS.map((stepText, idx) => {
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
                    <span
                      className={active ? "font-semibold text-ink" : "text-ink-muted"}
                    >
                      {stepText}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
            <Link
              href="/dashboard"
              className="text-xs font-semibold text-ink-muted hover:text-ink"
            >
              ← Back to Resumes
            </Link>

            <button
              type="submit"
              disabled={submitting || bankItems.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {submitting
                ? "Generating Tailored Resume..."
                : "Generate Tailored Resume"}
            </button>
          </div>
        </form>
      )}
    </AppShell>
  );
}
