"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  Loader2,
  Printer,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import { AuthCard } from "@/components/auth/AuthCard";
import { useAuth } from "@/components/auth/AuthProvider";
import { ThemeSwitcher } from "@/components/theme/ThemeSwitcher";
import {
  AnimatedNumber,
  BrandMark,
} from "@/components/ui/MotionPrimitives";
import { fetchMasterBank } from "@/lib/api/client";
import {
  EDITORIAL_TRANSITION,
  SNAPPY_SPRING,
  staggerContainer,
  staggerItem,
} from "@/lib/motion";
import { hasCompletedOnboarding } from "@/lib/resume/base-resume";

const TRUST_CHIPS = [
  { label: "No invented claims", icon: ShieldCheck },
  { label: "Clean 1-page A4 PDF", icon: Printer },
  { label: "Permanent profile", icon: FileCheck2 },
] as const;

const MINI_WORKFLOW = [
  {
    num: "1",
    title: "Save Profile Once",
    detail: "Auto-fill from PDF, Word DOCX, or pasted notes.",
  },
  {
    num: "2",
    title: "Paste Any Job Listing",
    detail: "AI aligns bullets without inventing experience.",
  },
  {
    num: "3",
    title: "Edit Live & Export PDF",
    detail: "Accept diffs side-by-side with your A4 sheet.",
  },
] as const;

export function LandingView() {
  const router = useRouter();
  const { user, loading, isGuest } = useAuth();
  const [routingAfterAuth, setRoutingAfterAuth] = useState(false);

  const handleAuthSuccess = async () => {
    setRoutingAfterAuth(true);
    try {
      const bank = await fetchMasterBank();
      if (hasCompletedOnboarding(bank.profile, bank.items)) {
        router.push("/dashboard");
      } else {
        router.push("/onboarding");
      }
    } catch {
      router.push("/dashboard");
    } finally {
      setRoutingAfterAuth(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-x-clip bg-canvas text-ink">
      {/* Subtle ambient #7f13ec radial aura behind hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 h-[520px] w-[860px] -translate-x-1/2 rounded-full opacity-55 blur-3xl"
        style={{
          background:
            "radial-gradient(circle at 42% 38%, rgba(127, 19, 236, 0.14), rgba(243, 232, 255, 0.35) 45%, transparent 75%)",
        }}
      />

      <header className="sticky top-0 z-40 h-16 border-b border-border/80 bg-surface/85 backdrop-blur-md dark:border-white/[0.08] dark:bg-[#14141B]/85">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark size={30} />
            <div className="flex items-baseline gap-2">
              <span className="whitespace-nowrap font-display text-lg font-bold tracking-tight text-ink">
                Resume Buddy
              </span>
              <span className="hidden text-xs font-medium text-ink-muted sm:inline">
                by SkillBridge
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <ThemeSwitcher layoutId="landing-theme-pill" />
            <Link
              href="/preview"
              className="whitespace-nowrap rounded-xl border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink transition hover:border-accent/45 hover:text-accent dark:hover:border-purple-400/45 dark:hover:text-purple-300 sm:px-3"
            >
              <span className="sm:hidden">Templates</span>
              <span className="hidden sm:inline">Preview Templates</span>
            </Link>
            <span className="hidden rounded-full border border-accent/25 bg-accent-soft px-3 py-1 text-xs font-medium text-accent dark:border-purple-400/25 dark:text-purple-300 sm:inline-flex">
              Free Forever
            </span>
            {user ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-3.5 py-2 text-xs font-semibold text-canvas transition hover:opacity-90"
              >
                My Resumes
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : null}
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left: Hero Headline, Trust Chips & Animated Tailoring Showcase */}
          <motion.section
            variants={staggerContainer(0.07)}
            initial="hidden"
            animate="visible"
            className="space-y-7 lg:col-span-7"
          >
            <motion.div variants={staggerItem} className="space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent-soft/80 px-3.5 py-1 text-xs font-semibold text-accent dark:border-purple-400/25 dark:text-purple-300">
                <Sparkles className="h-3.5 w-3.5" />
                Truthful AI Resume Studio
              </div>

              <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight text-ink sm:text-5xl">
                One permanent profile.{" "}
                <span className="text-accent dark:text-purple-400">
                  Tailored 1-page resumes
                </span>{" "}
                in seconds.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-ink-muted">
                Keep your authentic projects, experience, and skills intact on
                one permanent profile. Paste any job listing to generate a
                grounded, ATS-aligned resume and export a crisp selectable-text
                A4 PDF.
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                {TRUST_CHIPS.map((chip) => {
                  const Icon = chip.icon;
                  return (
                    <span
                      key={chip.label}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface/90 px-3 py-1 text-xs font-medium text-ink shadow-2xs"
                    >
                      <Icon className="h-3.5 w-3.5 text-accent dark:text-purple-300" />
                      {chip.label}
                    </span>
                  );
                })}
              </div>
            </motion.div>

            {/* Animated Product Showcase Card */}
            <motion.div
              variants={staggerItem}
              className="relative overflow-hidden rounded-3xl border border-border bg-surface p-5 shadow-[0_14px_40px_-14px_rgba(20,20,19,0.08)] dark:shadow-[0_18px_48px_-14px_rgba(0,0,0,0.65)] sm:p-6"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-3.5">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-2 w-2 rounded-full bg-accent dark:bg-purple-400" />
                  <span className="text-xs font-semibold text-ink">
                    Live Tailoring Preview
                  </span>
                </div>
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <span>ATS Match:</span>
                  <span className="text-ink-muted line-through">72%</span>
                  <ArrowRight className="h-3 w-3 text-emerald-700 dark:text-emerald-300" />
                  <span className="tabular-nums text-emerald-800 dark:text-emerald-300">
                    <AnimatedNumber from={72} value={91} suffix="%" />
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-12">
                {/* Left Mini Card: Target Job Posting */}
                <div className="relative overflow-hidden rounded-2xl border border-border bg-canvas/85 p-3.5 sm:col-span-5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Pasted Job Listing
                  </p>
                  <p className="mt-1 font-display text-sm font-bold text-ink">
                    Software Engineer
                  </p>
                  <p className="text-xs text-ink-muted">
                    TypeScript · React · PostgreSQL
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {["Next.js", "REST APIs", "CI/CD", "Testing"].map((kw) => (
                      <span
                        key={kw}
                        className="rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-ink"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>

                  {/* Animated AI Scanning Beam */}
                  <motion.div
                    aria-hidden="true"
                    animate={{ y: ["-12%", "112%", "-12%"] }}
                    transition={{
                      duration: 3.6,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                    className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-transparent via-accent/15 to-transparent"
                  />
                </div>

                {/* Right Mini Card: Grounded A4 Sheet Preview */}
                <div className="rounded-2xl border border-accent/25 bg-gradient-to-br from-surface to-accent-soft/25 p-3.5 dark:border-purple-400/25 dark:to-purple-500/10 sm:col-span-7">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-display text-xs font-bold text-ink">
                        Tailored 1-Page A4 Resume
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        Every edit highlighted before saving
                      </p>
                    </div>
                    <span className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      A4 Ready
                    </span>
                  </div>

                  <div className="mt-3 space-y-2 rounded-xl border border-border/80 bg-surface p-3 text-[11px]">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-ink">
                        Highlighted Bullet Rewrite
                      </span>
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:border dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300">
                        Verified
                      </span>
                    </div>
                    <p className="leading-relaxed text-ink-muted">
                      Built production Next.js &amp; PostgreSQL APIs with
                      automated Playwright verification and zero invented claims.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* 3-Step Micro Summary */}
            <motion.div
              variants={staggerItem}
              className="grid grid-cols-1 gap-3 sm:grid-cols-3"
            >
              {MINI_WORKFLOW.map((step) => (
                <div
                  key={step.num}
                  className="rounded-2xl border border-border/90 bg-surface/85 p-3.5 shadow-2xs"
                >
                  <div className="mb-1.5 flex items-center gap-2">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-accent-soft text-[11px] font-bold text-accent dark:text-purple-300">
                      {step.num}
                    </span>
                    <h2 className="font-display text-xs font-bold text-ink">
                      {step.title}
                    </h2>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    {step.detail}
                  </p>
                </div>
              ))}
            </motion.div>
          </motion.section>

          {/* Right: Auth / Quick Jump Panel */}
          <motion.aside
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...EDITORIAL_TRANSITION, delay: 0.12 }}
            className="lg:sticky lg:top-24 lg:col-span-5"
          >
            {loading || routingAfterAuth ? (
              <div className="flex h-72 flex-col items-center justify-center gap-2.5 rounded-3xl border border-border bg-surface p-6 shadow-sm">
                <Loader2 className="h-5 w-5 animate-spin text-accent" />
                {routingAfterAuth ? (
                  <p className="text-xs font-medium text-ink-muted">
                    Checking your workspace...
                  </p>
                ) : null}
              </div>
            ) : user ? (
              <div className="space-y-5 rounded-3xl border border-border bg-surface p-6 shadow-[0_16px_48px_-12px_rgba(20,20,19,0.08)] dark:shadow-[0_20px_54px_-12px_rgba(0,0,0,0.7)] sm:p-7">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      Session Active
                    </p>
                    <h2 className="font-display text-xl font-bold text-ink">
                      {isGuest
                        ? "Continuing as Guest"
                        : user.displayName || user.email || "Welcome back"}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                      Jump directly into your resumes or update your permanent
                      profile.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  <motion.div whileHover={{ y: -1 }} transition={SNAPPY_SPRING}>
                    <Link
                      href="/dashboard"
                      className="inline-flex w-full items-center justify-between rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white shadow-sm shadow-accent/20 transition hover:bg-purple-700"
                    >
                      <span>Open My Resumes</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </motion.div>
                  <Link
                    href="/tailor"
                    className="inline-flex items-center justify-between rounded-xl border border-border bg-canvas px-4 py-2.5 text-sm font-semibold text-ink transition hover:border-accent/40 hover:bg-surface dark:bg-elevated dark:hover:border-purple-400/45"
                  >
                    <span>+ Create Tailored Resume</span>
                    <Sparkles className="h-4 w-4 text-accent dark:text-purple-300" />
                  </Link>
                  <Link
                    href="/profile"
                    className="inline-flex items-center justify-between rounded-xl border border-border bg-canvas px-4 py-2.5 text-sm font-semibold text-ink transition hover:border-accent/40 hover:bg-surface dark:bg-elevated dark:hover:border-purple-400/45"
                  >
                    <span>Manage Profile</span>
                    <UserRound className="h-4 w-4 text-ink-muted" />
                  </Link>
                </div>
              </div>
            ) : (
              <AuthCard onSuccess={handleAuthSuccess} />
            )}
          </motion.aside>
        </div>
      </main>
    </div>
  );
}
