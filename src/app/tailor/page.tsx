"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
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
import { EDITORIAL_TRANSITION, SNAPPY_SPRING } from "@/lib/motion";
import { hasCompletedOnboarding } from "@/lib/resume/base-resume";
import { recordAutoSpacingPreference } from "@/lib/resume/spacing-preference";
import type { MasterBankItem, ResumeTemplateId } from "@/types/resume";

const TAILOR_STEPS = [
  "Detecting company name, role title, and key requirements...",
  "Matching your strongest projects and experience...",
  "Fitting cleanly onto 1 A4 page and saving...",
] as const;

function TemplateMiniWireframe({ columns }: { columns: number }) {
  if (columns === 2) {
    return (
      <div className="flex h-12 w-10 shrink-0 gap-1 rounded-md border border-border bg-surface p-1 shadow-2xs dark:bg-[#0B0B0F]">
        <div className="flex w-3.5 flex-col gap-1 border-r border-border/70 pr-1">
          <div className="h-2 w-full rounded-xs bg-accent/35 dark:bg-purple-400/35" />
          <div className="h-1 w-full rounded-xs bg-border dark:bg-white/15" />
          <div className="h-1 w-4/5 rounded-xs bg-border dark:bg-white/15" />
          <div className="h-1 w-full rounded-xs bg-border dark:bg-white/15" />
        </div>
        <div className="flex flex-1 flex-col gap-1">
          <div className="h-1.5 w-3/4 rounded-xs bg-ink/70" />
          <div className="h-1 w-full rounded-xs bg-border dark:bg-white/15" />
          <div className="h-1 w-5/6 rounded-xs bg-border dark:bg-white/15" />
          <div className="h-1 w-full rounded-xs bg-border dark:bg-white/15" />
          <div className="h-1 w-4/6 rounded-xs bg-border dark:bg-white/15" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-12 w-10 shrink-0 flex-col gap-1 rounded-md border border-border bg-surface p-1.5 shadow-2xs dark:bg-[#0B0B0F]">
      <div className="mx-auto h-1.5 w-3/4 rounded-xs bg-ink/70" />
      <div className="h-px w-full bg-border" />
      <div className="h-1 w-full rounded-xs bg-border dark:bg-white/15" />
      <div className="h-1 w-5/6 rounded-xs bg-border dark:bg-white/15" />
      <div className="h-1 w-full rounded-xs bg-border dark:bg-white/15" />
      <div className="h-1 w-3/4 rounded-xs bg-border dark:bg-white/15" />
    </div>
  );
}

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
    const currentUser = user;
    let active = true;

    async function loadProfile() {
      try {
        const res = await fetchMasterBank((msg) =>
          showToast({ type: "error", message: msg })
        );
        if (!active) return;

        const isDone = hasCompletedOnboarding(res.profile, res.items);
        const skipped =
          typeof window !== "undefined" &&
          window.sessionStorage.getItem(
            `rb_onboarding_skipped_${currentUser.uid}`
          ) === "1";

        if (!isDone && !skipped) {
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
    }, 1500);
    return () => window.clearInterval(timer);
  }, [submitting]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (bankItems.length === 0) {
      showToast({
        type: "error",
        message:
          "Add at least one career entry on your Profile before creating a tailored resume.",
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

      recordAutoSpacingPreference(res.resume.id);

      showToast({
        type: "success",
        message: `Tailored resume ready via ${res.provider_used}. Opening Studio...`,
      });
      router.push(`/resumes/${res.resume.id}`);
    } catch {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Create Tailored Resume"
      subtitle="Paste a complete job listing below. AI detects the company and role and formats your permanent Profile into a grounded 1-page A4 resume."
    >
      {loadingProfile ? (
        <div className="mx-auto h-96 max-w-3xl animate-pulse rounded-3xl border border-border bg-surface/80" />
      ) : (
        <motion.form
          onSubmit={handleSubmit}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={EDITORIAL_TRANSITION}
          className="mx-auto max-w-3xl space-y-6 rounded-3xl border border-border bg-surface p-6 shadow-[0_14px_40px_-14px_rgba(20,20,19,0.08)] dark:shadow-[0_18px_48px_-14px_rgba(0,0,0,0.65)] sm:p-7"
        >
          {bankItems.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
              <span>
                Your Profile has no experience, project, or skill entries yet.
                Add at least one entry first so AI can tailor truthfully.
              </span>
              <Link
                href="/profile"
                className="rounded-xl bg-amber-900 px-3.5 py-1.5 font-semibold text-white transition hover:bg-amber-950 dark:bg-amber-500/30 dark:text-amber-100"
              >
                Open Profile
              </Link>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/90 bg-canvas/75 px-4 py-3 text-xs text-ink-muted dark:bg-[#0B0B0F]">
              <span className="inline-flex items-center gap-2">
                <Lock className="h-3.5 w-3.5 shrink-0 text-accent dark:text-purple-300" />
                <span>
                  Tailoring reads{" "}
                  <strong className="text-ink">
                    {bankItems.length} item(s)
                  </strong>{" "}
                  from your permanent{" "}
                  <Link
                    href="/profile"
                    className="font-semibold text-accent underline underline-offset-2 dark:text-purple-300"
                  >
                    Profile
                  </Link>{" "}
                  without modifying it — and uses{" "}
                  <strong className="text-ink">Auto Fit</strong> to fit cleanly
                  on 1 A4 page.
                </span>
              </span>
            </div>
          )}

          {/* Single Clean Job Paste Box */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <label
                htmlFor="tailor-jd"
                className="text-xs font-semibold text-ink"
              >
                Job Listing / Description *
              </label>
              <span className="text-xs tabular-nums text-ink-muted">
                {jobDescription.trim().length} / 40 min chars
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
              placeholder="Paste the entire job post here — role title, company description, responsibilities, tech stack, and qualifications all together..."
              className="w-full rounded-2xl border border-border bg-canvas/35 px-4 py-3.5 text-sm leading-relaxed text-ink placeholder:text-ink-muted/60 transition focus:border-accent focus:bg-surface focus:outline-none focus:ring-4 focus:ring-accent/15 disabled:bg-canvas dark:border-white/10 dark:bg-[#0B0B0F] dark:focus:border-purple-400 dark:focus:bg-[#0B0B0F]"
            />
          </div>

          {/* Visual Template Selector Cards */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                <LayoutTemplate className="h-3.5 w-3.5 text-accent dark:text-purple-300" />
                Choose Resume Layout
              </span>
              <Link
                href="/preview"
                target="_blank"
                className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline dark:text-purple-300"
              >
                Preview Templates
                <ExternalLink className="h-3 w-3" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {TEMPLATE_REGISTRY.map((tpl) => {
                const selected = templateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    disabled={submitting}
                    onClick={() => setTemplateId(tpl.id)}
                    className={`relative flex items-start gap-3.5 rounded-2xl border p-4 text-left transition-colors ${
                      selected
                        ? "border-accent bg-accent-soft/30 dark:border-purple-400/50 dark:bg-purple-500/15"
                        : "border-border bg-canvas/45 hover:border-accent/40 hover:bg-canvas dark:bg-[#0B0B0F]/70 dark:hover:border-purple-400/40"
                    }`}
                  >
                    {selected ? (
                      <motion.span
                        layoutId="tailor-template-ring"
                        transition={SNAPPY_SPRING}
                        className="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-accent dark:ring-purple-400"
                      />
                    ) : null}

                    <TemplateMiniWireframe columns={tpl.columns} />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-ink">
                          {tpl.name}
                        </span>
                        <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-ink-muted ring-1 ring-border dark:bg-elevated">
                          {tpl.columns} col
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                        {tpl.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Kinetic Generation Progress */}
          <AnimatePresence>
            {submitting ? (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={EDITORIAL_TRANSITION}
                className="overflow-hidden"
              >
                <div className="space-y-2.5 rounded-2xl border border-accent/30 bg-accent-soft/45 p-4 dark:border-purple-400/30 dark:bg-purple-500/15">
                  {TAILOR_STEPS.map((stepText, idx) => {
                    const done = idx < progressStep;
                    const active = idx === progressStep;
                    return (
                      <div
                        key={stepText}
                        className="flex items-center gap-2.5 text-xs font-medium"
                      >
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        ) : active ? (
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-accent dark:text-purple-300" />
                        ) : (
                          <span className="h-2 w-2 rounded-full bg-border dark:bg-white/20" />
                        )}
                        <span
                          className={
                            active ? "font-semibold text-ink" : "text-ink-muted"
                          }
                        >
                          {stepText}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>

          <div className="flex items-center justify-between gap-3 border-t border-border/80 pt-4">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted transition hover:text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Resumes
            </Link>

            <motion.button
              type="submit"
              disabled={submitting || bankItems.length === 0}
              whileHover={submitting || bankItems.length === 0 ? undefined : { y: -1 }}
              whileTap={submitting || bankItems.length === 0 ? undefined : { scale: 0.99 }}
              transition={SNAPPY_SPRING}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-accent/20 transition hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {submitting
                ? "Generating Tailored Resume..."
                : "Generate Tailored Resume"}
            </motion.button>
          </div>
        </motion.form>
      )}
    </AppShell>
  );
}
