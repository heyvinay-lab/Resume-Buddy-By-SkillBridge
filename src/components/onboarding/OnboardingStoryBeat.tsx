"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  FileText,
  FolderGit2,
  GraduationCap,
  Link2,
  Lock,
  QrCode,
  Sparkles,
  Wrench,
} from "lucide-react";
import { AnimatedNumber } from "@/components/ui/MotionPrimitives";
import { EDITORIAL_TRANSITION, SNAPPY_SPRING } from "@/lib/motion";

const STORY_CHAPTERS = [
  {
    id: "profile",
    mobileLabel: "Profile Vault",
    shortLabel: "Permanent Profile",
    badge: "01 · Permanent Vault",
    title: "Enter your real history once — it stays untouched forever.",
  },
  {
    id: "tailor",
    mobileLabel: "AI Tailoring",
    shortLabel: "1-Paste AI Tailoring",
    badge: "02 · Grounded AI Match",
    title: "Truthful AI rewrites grounded strictly in your real experience.",
  },
  {
    id: "export",
    mobileLabel: "PDF & Link",
    shortLabel: "8 Templates & Link",
    badge: "03 · Studio A4 & Live Link",
    title: "Auto-fit 1-page PDFs plus a shareable link you control.",
  },
] as const;

interface OnboardingStoryBeatProps {
  firstName: string;
  avatarUrl?: string | null;
  onContinue: () => void;
}

export function OnboardingStoryBeat({
  firstName,
  avatarUrl,
  onContinue,
}: OnboardingStoryBeatProps) {
  const prefersReduced = useReducedMotion();
  const [chapter, setChapter] = useState(0);
  const [paused, setPaused] = useState(false);
  const [avatarBroken, setAvatarBroken] = useState(false);

  useEffect(() => {
    if (paused || prefersReduced) return;
    const timer = window.setInterval(() => {
      setChapter((prev) => (prev + 1) % STORY_CHAPTERS.length);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [paused, prefersReduced]);

  const initialChar = firstName ? firstName.charAt(0).toUpperCase() : "R";

  return (
    <motion.section
      key="onboarding-beat-1"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={EDITORIAL_TRANSITION}
      aria-labelledby="onboarding-story-heading"
      className="mx-auto max-w-3xl space-y-6 py-2 sm:py-6"
    >
      {/* Greeting + Editorial Headline */}
      <div className="space-y-3 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent-soft/80 py-1 pr-3 pl-1.5 text-xs font-semibold text-accent shadow-2xs dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-200">
          {avatarUrl && !avatarBroken ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt=""
              width={22}
              height={22}
              onError={() => setAvatarBroken(true)}
              className="h-5.5 w-5.5 rounded-full object-cover ring-1 ring-accent/30"
            />
          ) : (
            <span
              aria-hidden="true"
              className="inline-flex h-5.5 w-5.5 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-ink"
            >
              {initialChar}
            </span>
          )}
          <span>{firstName ? `Welcome, ${firstName}` : "Welcome to your Studio"}</span>
        </div>

        <h1
          id="onboarding-story-heading"
          className="font-display text-3xl leading-[1.12] font-bold tracking-tight text-ink sm:text-4xl"
        >
          Build your profile once.{" "}
          <span className="text-accent dark:text-[#34D399]">
            Tailor and share resumes anywhere.
          </span>
        </h1>
      </div>

      {/* Unified Animated Story Stage */}
      <div
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onPointerDown={() => setPaused(true)}
        onFocusCapture={() => setPaused(true)}
        onBlurCapture={() => setPaused(false)}
        className="overflow-hidden rounded-3xl border border-border/90 bg-surface p-4 shadow-[0_18px_48px_-16px_rgba(20,20,19,0.1)] sm:p-6 dark:border-white/[0.09] dark:shadow-[0_24px_56px_-16px_rgba(0,0,0,0.72)]"
      >
        {/* 3 Clickable Chapter Pills */}
        <div
          role="tablist"
          aria-label="Resume Buddy features"
          className="relative grid grid-cols-3 gap-1 rounded-2xl border border-border/80 bg-canvas/85 p-1 dark:border-white/[0.08] dark:bg-[#0B0B0F]"
        >
          {STORY_CHAPTERS.map((item, idx) => {
            const active = chapter === idx;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setChapter(idx);
                  setPaused(true);
                }}
                className={`relative isolate min-h-10 rounded-xl px-2 py-1.5 text-[11px] leading-tight transition-colors sm:px-3 sm:text-xs ${
                  active
                    ? "font-semibold text-accent dark:text-emerald-200"
                    : "font-medium text-ink-muted hover:text-ink"
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="onboarding-story-pill"
                    transition={SNAPPY_SPRING}
                    className="absolute inset-0 -z-10 rounded-xl bg-surface shadow-xs ring-1 ring-accent/25 dark:bg-elevated dark:ring-emerald-400/30"
                  />
                ) : null}
                <span className="sm:hidden">{item.mobileLabel}</span>
                <span className="hidden sm:inline">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Visual Micro-Scene Stage */}
        <div className="studio-desk-bg relative mt-4 flex min-h-[248px] flex-col justify-between rounded-2xl border border-border/80 p-4 sm:min-h-[264px] sm:p-6 dark:border-white/[0.08]">
          <AnimatePresence mode="wait" initial={false}>
            {chapter === 0 ? (
              <motion.div
                key="chapter-profile"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={EDITORIAL_TRANSITION}
                className="flex flex-1 flex-col justify-center gap-4"
              >
                <div className="mx-auto w-full max-w-md rounded-2xl border border-border bg-surface p-4 shadow-sm dark:border-white/[0.1]">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
                      <Lock aria-hidden="true" className="h-3.5 w-3.5 text-accent dark:text-emerald-300" />
                      Career Profile Vault
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-200">
                      <CheckCircle2 aria-hidden="true" className="h-3 w-3" />
                      Locked &amp; Safe
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { icon: Briefcase, label: "Experience", sub: "Roles & metrics" },
                      { icon: FolderGit2, label: "Projects", sub: "Shipped builds" },
                      { icon: GraduationCap, label: "Education", sub: "Degrees & GPA" },
                      { icon: Wrench, label: "Skills & Certs", sub: "12 sections total" },
                    ].map(({ icon: Icon, label, sub }, cardIdx) => (
                      <motion.div
                        key={label}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ ...SNAPPY_SPRING, delay: cardIdx * 0.06 }}
                        className="flex items-center gap-2 rounded-xl border border-border/80 bg-canvas/75 px-2.5 py-2 dark:border-white/[0.08] dark:bg-[#0B0B0F]"
                      >
                        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent dark:bg-emerald-500/20 dark:text-emerald-300">
                          <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-ink">{label}</p>
                          <p className="truncate text-[10px] text-ink-muted">{sub}</p>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </motion.div>
            ) : chapter === 1 ? (
              <motion.div
                key="chapter-tailor"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={EDITORIAL_TRANSITION}
                className="flex flex-1 flex-col justify-center"
              >
                <div className="mx-auto grid w-full max-w-lg items-center gap-3 sm:grid-cols-[1fr_auto_1.2fr]">
                  <div className="rounded-2xl border border-border bg-surface p-3 shadow-2xs dark:border-white/[0.08]">
                    <p className="text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
                      Job Listing
                    </p>
                    <p className="mt-1 text-xs font-bold text-ink">Full-Stack Engineer</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {["Next.js", "TypeScript", "API"].map((k) => (
                        <span
                          key={k}
                          className="rounded-md bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent dark:bg-emerald-500/20 dark:text-emerald-200"
                        >
                          {k}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-center">
                    <motion.div
                      animate={prefersReduced ? undefined : { scale: [1, 1.08, 1] }}
                      transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-ink shadow-md shadow-primary/30"
                    >
                      <Sparkles aria-hidden="true" className="h-4 w-4" />
                    </motion.div>
                  </div>

                  <div className="relative overflow-hidden rounded-2xl border border-accent/35 bg-surface p-3.5 shadow-sm dark:border-emerald-400/35">
                    {!prefersReduced ? (
                      <motion.div
                        aria-hidden="true"
                        initial={{ x: "-100%" }}
                        animate={{ x: "180%" }}
                        transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 1.2 }}
                        className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-transparent via-accent/15 to-transparent"
                      />
                    ) : null}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-ink">Tailored Bullet</span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200">
                        ATS <span className="text-ink-muted line-through">72%</span>{" "}
                        <AnimatedNumber from={72} value={92} suffix="%" />
                      </span>
                    </div>
                    <p className="mt-2 rounded-lg border border-accent/20 bg-accent-soft/50 px-2.5 py-1.5 text-[11px] leading-relaxed text-ink dark:border-emerald-400/25 dark:bg-emerald-500/15">
                      Built Next.js &amp; TypeScript workspace APIs cutting latency across core routes.
                    </p>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="chapter-export"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={EDITORIAL_TRANSITION}
                className="flex flex-1 flex-col justify-center"
              >
                <div className="mx-auto flex w-full max-w-md flex-col items-center justify-center gap-4 sm:flex-row">
                  {/* Strict white miniature A4 sheet */}
                  <motion.div
                    initial={{ rotate: -1, scale: 0.96 }}
                    animate={{ rotate: 0, scale: 1 }}
                    transition={SNAPPY_SPRING}
                    className="w-36 shrink-0 rounded-lg border border-slate-200 bg-white p-3 text-[#111827] shadow-md"
                  >
                    <div className="flex items-start justify-between gap-1 border-b border-slate-200 pb-2">
                      <div className="space-y-1">
                        <div className="h-2 w-16 rounded-full bg-slate-800" />
                        <div className="h-1.5 w-11 rounded-full bg-emerald-500" />
                      </div>
                      <QrCode aria-hidden="true" className="h-5 w-5 text-slate-700" />
                    </div>
                    <div className="mt-2 grid grid-cols-[1.3fr_0.9fr] gap-2">
                      <div className="space-y-1.5">
                        <div className="h-1.5 w-full rounded-full bg-slate-200" />
                        <div className="h-1.5 w-5/6 rounded-full bg-slate-200" />
                        <div className="h-1.5 w-full rounded-full bg-slate-200" />
                        <div className="h-1.5 w-4/5 rounded-full bg-slate-200" />
                      </div>
                      <div className="space-y-1.5">
                        <div className="h-2 w-full rounded bg-emerald-100" />
                        <div className="h-2 w-4/5 rounded bg-slate-100" />
                        <div className="h-2 w-full rounded bg-slate-100" />
                      </div>
                    </div>
                  </motion.div>

                  <div className="space-y-2 text-center sm:text-left">
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-ink shadow-2xs dark:border-white/10">
                      <Link2 aria-hidden="true" className="h-3.5 w-3.5 text-accent dark:text-emerald-300" />
                      <span className="font-mono text-[11px]">/r/your-name</span>
                    </div>
                    <div className="flex flex-wrap justify-center gap-1.5 sm:justify-start">
                      {["8 A4 Templates", "Selectable PDF", "Live QR"].map((chip) => (
                        <span
                          key={chip}
                          className="inline-flex items-center gap-1 rounded-full border border-border/80 bg-surface/90 px-2.5 py-0.5 text-[11px] font-medium text-ink-muted dark:border-white/10"
                        >
                          <FileText aria-hidden="true" className="h-3 w-3 text-accent dark:text-emerald-300" />
                          {chip}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Caption bar */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3 dark:border-white/[0.08]">
            <div className="space-y-0.5">
              <p className="text-[11px] font-bold tracking-wider text-accent uppercase dark:text-emerald-300">
                {STORY_CHAPTERS[chapter].badge}
              </p>
              <p className="text-sm font-semibold text-ink">
                {STORY_CHAPTERS[chapter].title}
              </p>
            </div>
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {STORY_CHAPTERS.map((item, idx) => (
                <span
                  key={item.id}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    chapter === idx
                      ? "w-6 bg-primary"
                      : "w-1.5 bg-border dark:bg-white/20"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Primary Beat 1 CTA */}
      <div className="flex flex-col items-center gap-2 pt-1">
        <motion.button
          type="button"
          onClick={onContinue}
          whileHover={{ y: -1.5 }}
          whileTap={{ scale: 0.985 }}
          transition={SNAPPY_SPRING}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-3 text-sm font-semibold text-primary-ink shadow-md shadow-primary/25 transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 sm:w-auto sm:min-w-[260px]"
        >
          <span>Build My Profile (30 sec)</span>
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </motion.button>
      </div>
    </motion.section>
  );
}
