"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Database,
  FileText,
  Loader2,
  Sparkles,
} from "lucide-react";
import { AuthCard } from "@/components/auth/AuthCard";
import { useAuth } from "@/components/auth/AuthProvider";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Master Career Bank",
    detail:
      "Store verified roles, projects, education, skills, and certifications once — or auto-fill from a text-selectable PDF.",
    icon: Database,
  },
  {
    step: "02",
    title: "Grounded JD Tailoring",
    detail:
      "Gemini Flash selects only relevant 1-page items and generates keyword-aligned bullet diffs without fabricating facts.",
    icon: Sparkles,
  },
  {
    step: "03",
    title: "Diff Studio & A4 Print PDF",
    detail:
      "Accept, reject, or edit every rewrite beside your live Portfolio v1 A4 preview and export crisp selectable-text PDFs.",
    icon: FileText,
  },
  {
    step: "04",
    title: "Application & Interview Vault",
    detail:
      "Track pipeline stages and open the exact tailored resume paired with the original Job Description before interviews.",
    icon: Briefcase,
  },
] as const;

export function LandingView() {
  const router = useRouter();
  const { user, loading, isGuest } = useAuth();

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-border bg-surface/85 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-baseline gap-2.5">
            <span className="whitespace-nowrap font-display text-lg font-bold tracking-tight text-ink">
              Resume Buddy
            </span>
            <span className="hidden font-mono text-xs text-ink-muted sm:inline">
              by SkillBridge
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/preview"
              className="whitespace-nowrap rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent"
            >
              Preview Templates
            </Link>
            <span className="hidden rounded-full border border-accent/30 bg-accent-soft px-3 py-1 font-mono text-[11px] font-medium text-accent sm:inline-flex">
              $0/month architecture
            </span>
            {user ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-stone-800"
              >
                Open Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-16">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left: Editorial Value Proposition & Workflow */}
          <section className="space-y-8 lg:col-span-7">
            <div className="space-y-4">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-accent">
                Zero-Hallucination Resume Studio
              </p>
              <h1 className="font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">
                Tailor every application from one permanent career bank.
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-ink-muted">
                Keep your authentic experience untouched in your Master Bank,
                tailor 1-page A4 resumes to any Job Description with explicit
                before/after diffs, and track every interview in one place.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {WORKFLOW_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="rounded-2xl border border-border bg-surface p-4 shadow-2xs"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-mono text-[11px] font-semibold text-accent">
                        STEP {item.step}
                      </span>
                      <Icon className="h-4 w-4 text-ink-muted" />
                    </div>
                    <h2 className="font-display text-sm font-bold text-ink">
                      {item.title}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                      {item.detail}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Right: Auth / Quick Jump Panel */}
          <aside className="lg:col-span-5">
            {loading ? (
              <div className="flex h-64 items-center justify-center rounded-2xl border border-border bg-surface p-6">
                <Loader2 className="h-5 w-5 animate-spin text-accent" />
              </div>
            ) : user ? (
              <div className="space-y-5 rounded-2xl border border-border bg-surface p-6 shadow-sm">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  <div>
                    <p className="font-mono text-[11px] uppercase tracking-wider text-emerald-700">
                      Session Active
                    </p>
                    <h2 className="font-display text-xl font-bold text-ink">
                      {isGuest
                        ? "Continuing as Guest"
                        : user.displayName || user.email || "Welcome back"}
                    </h2>
                    <p className="mt-1 text-xs text-ink-muted">
                      Jump directly into your workspace or start tailoring a new
                      job description.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  <Link
                    href="/dashboard"
                    className="inline-flex items-center justify-between rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white transition hover:bg-purple-700"
                  >
                    <span>Go to Dashboard</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/master-bank"
                    className="inline-flex items-center justify-between rounded-xl border border-border bg-canvas px-4 py-2.5 text-sm font-semibold text-ink transition hover:border-accent/40"
                  >
                    <span>Manage Master Bank</span>
                    <Database className="h-4 w-4 text-ink-muted" />
                  </Link>
                  <Link
                    href="/tailor"
                    className="inline-flex items-center justify-between rounded-xl border border-border bg-canvas px-4 py-2.5 text-sm font-semibold text-ink transition hover:border-accent/40"
                  >
                    <span>Tailor a Resume</span>
                    <Sparkles className="h-4 w-4 text-accent" />
                  </Link>
                  <Link
                    href="/applications"
                    className="inline-flex items-center justify-between rounded-xl border border-border bg-canvas px-4 py-2.5 text-sm font-semibold text-ink transition hover:border-accent/40"
                  >
                    <span>Application Tracker</span>
                    <Briefcase className="h-4 w-4 text-ink-muted" />
                  </Link>
                </div>
              </div>
            ) : (
              <AuthCard onSuccess={() => router.push("/dashboard")} />
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}
