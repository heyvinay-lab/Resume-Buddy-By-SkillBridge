"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Briefcase,
  Database,
  FileText,
  Loader2,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { AppShell } from "@/components/layout/AppShell";
import { useToast } from "@/components/ui/ToastProvider";
import {
  deleteResumeById,
  fetchApplications,
  fetchMasterBank,
  fetchResumes,
} from "@/lib/api/client";
import type {
  ApplicationWithResume,
  MasterBankItem,
  Profile,
  TailoredResume,
} from "@/types/resume";

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [bankItems, setBankItems] = useState<MasterBankItem[]>([]);
  const [resumes, setResumes] = useState<TailoredResume[]>([]);
  const [applications, setApplications] = useState<ApplicationWithResume[]>([]);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;

    async function loadDashboard() {
      try {
        const [bankRes, resumesRes, appsRes] = await Promise.all([
          fetchMasterBank((msg) => showToast({ type: "error", message: msg })),
          fetchResumes((msg) => showToast({ type: "error", message: msg })),
          fetchApplications("All", (msg) =>
            showToast({ type: "error", message: msg })
          ),
        ]);
        if (!active) return;
        setProfile(bankRes.profile);
        setBankItems(bankRes.items);
        setResumes(resumesRes.resumes);
        setApplications(appsRes.applications);
      } catch {
        // Error toast already shown by apiFetch
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, [authLoading, user, showToast]);

  const handleDeleteResume = async (id: string) => {
    try {
      await deleteResumeById(id, (msg) =>
        showToast({ type: "error", message: msg })
      );
      setResumes((prev) => prev.filter((item) => item.id !== id));
      showToast({ type: "info", message: "Tailored resume deleted." });
    } catch {
      // Handled via toast
    }
  };

  return (
    <AppShell
      title={
        profile?.full_name
          ? `Welcome back, ${profile.full_name.split(" ")[0]}`
          : "Workspace Dashboard"
      }
      subtitle="Overview of your permanent Master Bank, tailored A4 resumes, and tracked applications."
      actions={
        <Link
          href="/tailor"
          className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white transition hover:bg-purple-700"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Tailor New Resume
        </Link>
      }
    >
      {loading ? (
        <div className="flex h-56 items-center justify-center rounded-2xl border border-border bg-surface">
          <Loader2 className="h-5 w-5 animate-spin text-accent" />
        </div>
      ) : (
        <div className="space-y-8">
          {/* Summary Metrics */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Link
              href="/master-bank"
              className="group rounded-2xl border border-border bg-surface p-5 transition hover:border-accent/40"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs uppercase tracking-wider text-ink-muted">
                  Master Bank
                </span>
                <Database className="h-4 w-4 text-accent" />
              </div>
              <p className="mt-2 font-display text-3xl font-bold text-ink">
                {bankItems.length}
              </p>
              <p className="mt-1 flex items-center gap-1 text-xs text-ink-muted group-hover:text-accent">
                Permanent career items <ArrowRight className="h-3 w-3" />
              </p>
            </Link>

            <Link
              href="/tailor"
              className="group rounded-2xl border border-border bg-surface p-5 transition hover:border-accent/40"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs uppercase tracking-wider text-ink-muted">
                  Tailored Resumes
                </span>
                <FileText className="h-4 w-4 text-accent" />
              </div>
              <p className="mt-2 font-display text-3xl font-bold text-ink">
                {resumes.length}
              </p>
              <p className="mt-1 flex items-center gap-1 text-xs text-ink-muted group-hover:text-accent">
                Create tailored snapshot <ArrowRight className="h-3 w-3" />
              </p>
            </Link>

            <Link
              href="/applications"
              className="group rounded-2xl border border-border bg-surface p-5 transition hover:border-accent/40"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs uppercase tracking-wider text-ink-muted">
                  Applications
                </span>
                <Briefcase className="h-4 w-4 text-accent" />
              </div>
              <p className="mt-2 font-display text-3xl font-bold text-ink">
                {applications.length}
              </p>
              <p className="mt-1 flex items-center gap-1 text-xs text-ink-muted group-hover:text-accent">
                Open tracker & vault <ArrowRight className="h-3 w-3" />
              </p>
            </Link>
          </div>

          {/* Quick Onboarding Prompt when Master Bank is Empty */}
          {bankItems.length === 0 ? (
            <div className="rounded-2xl border border-accent/30 bg-accent-soft/40 p-6">
              <h2 className="font-display text-lg font-bold text-ink">
                Step 1: Populate your Master Bank
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-ink-muted">
                Add your education, projects, experience, and skills once (or
                auto-fill from a text-selectable PDF). Your Master Bank stays
                permanent and powers every tailored resume.
              </p>
              <Link
                href="/master-bank"
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-purple-700"
              >
                Open Master Bank
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : null}

          {/* Recent Tailored Resumes */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-ink">
                Recent Tailored Resumes
              </h2>
              <Link
                href="/tailor"
                className="font-mono text-xs font-semibold text-accent hover:underline"
              >
                + New Tailoring Run
              </Link>
            </div>

            {resumes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center">
                <p className="text-sm font-medium text-ink">
                  No tailored resumes yet.
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Paste a Job Description in Tailor Resume to generate your first
                  1-page A4 draft.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border rounded-2xl border border-border bg-surface">
                {resumes.map((resume) => {
                  const pendingCount = resume.diff_items.filter(
                    (d) => d.status === "pending"
                  ).length;
                  return (
                    <div
                      key={resume.id}
                      className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 space-y-1">
                        <Link
                          href={`/resumes/${resume.id}`}
                          className="block truncate font-display text-sm font-bold text-ink hover:text-accent"
                        >
                          {resume.title}
                        </Link>
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-ink-muted">
                          <span>{resume.template_id}</span>
                          <span>•</span>
                          <span>{resume.spacing_mode}</span>
                          {resume.ats_score_before !== null &&
                          resume.ats_score_after !== null ? (
                            <>
                              <span>•</span>
                              <span className="font-semibold text-emerald-700">
                                ATS {resume.ats_score_before}% →{" "}
                                {resume.ats_score_after}%
                              </span>
                            </>
                          ) : null}
                          {pendingCount > 0 ? (
                            <>
                              <span>•</span>
                              <span className="text-amber-700">
                                {pendingCount} pending diff(s)
                              </span>
                            </>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <Link
                          href={`/resumes/${resume.id}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent"
                        >
                          Open Studio
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDeleteResume(resume.id)}
                          aria-label={`Delete ${resume.title}`}
                          className="rounded-lg border border-border p-1.5 text-ink-muted transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}
