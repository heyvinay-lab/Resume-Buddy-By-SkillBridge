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
  Pause,
  Play,
  QrCode,
  Sparkles,
  Wrench,
} from "lucide-react";
import { EDITORIAL_TRANSITION } from "@/lib/motion";

const STORY_CHAPTERS = [
  {
    id: "profile",
    label: "Career Profile",
    title: "Save your details once and reuse them across resumes.",
  },
  {
    id: "tailor",
    label: "AI Resume Tailoring",
    title: "Clear writing suggestions built from your own facts.",
  },
  {
    id: "export",
    label: "Export & Share",
    title: "Download clean text-selectable PDFs or private share links.",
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
    }, 4000);
    return () => window.clearInterval(timer);
  }, [paused, prefersReduced]);

  const initialChar = firstName ? firstName.charAt(0).toUpperCase() : "R";

  return (
    <motion.section
      key="onboarding-stage-welcome"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={EDITORIAL_TRANSITION}
      aria-labelledby="onboarding-story-heading"
      className="mx-auto flex w-full max-w-3xl flex-col gap-4 py-1 sm:gap-5 sm:py-2"
    >
      {/* Greeting + Concise Editorial Headline */}
      <div className="order-1 space-y-2.5 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent-soft/80 py-1 pr-3 pl-1.5 text-xs font-semibold text-accent shadow-2xs dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-200">
          {avatarUrl && !avatarBroken ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt=""
              width={20}
              height={20}
              onError={() => setAvatarBroken(true)}
              className="h-5 w-5 rounded-full object-cover ring-1 ring-accent/30"
            />
          ) : (
            <span
              aria-hidden="true"
              className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-ink"
            >
              {initialChar}
            </span>
          )}
          <span>{firstName ? `Welcome, ${firstName}` : "Welcome to Resume Buddy"}</span>
        </div>

        <h1
          id="onboarding-story-heading"
          className="font-display text-[28px] leading-[1.14] font-bold tracking-tight text-ink sm:text-[34px]"
        >
          Your career, one profile.{" "}
          <span className="text-accent dark:text-[#34D399]">
            Every resume, tailored.
          </span>
        </h1>
        <p className="mx-auto max-w-lg text-[15px] text-ink-muted">
          Start from scratch or import your existing resume.
        </p>
      </div>

      {/* Primary CTA: appears right above optional preview on narrow mobile so action is immediate; below preview card on desktop (visible above fold >= 720px height) */}
      <div className="order-2 flex justify-center sm:order-3">
        <button
          type="button"
          onClick={onContinue}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-3 text-[15px] font-semibold text-primary-ink shadow-sm shadow-primary/25 transition-[background-color,transform] duration-120 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 active:scale-[0.985] sm:w-auto sm:min-w-[240px]"
        >
          <span>Get Started</span>
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>

      {/* Compact Product Demonstration Card */}
      <div
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        className="order-3 overflow-hidden rounded-[20px] border border-border/90 bg-surface p-3.5 shadow-xs sm:order-2 sm:p-5 dark:border-white/[0.09] dark:bg-elevated"
      >
        <div className="flex items-center gap-2">
          <div
            role="tablist"
            aria-label="Resume Buddy capabilities"
            className="relative grid flex-1 grid-cols-3 gap-1 rounded-xl border border-border/80 bg-canvas/85 p-1 dark:border-white/[0.08] dark:bg-[#0B0B0F]"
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
                  className={`relative min-h-9 rounded-lg px-2 py-1 text-[11px] leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 sm:px-3 sm:text-xs ${
                    active
                      ? "bg-surface font-semibold text-accent shadow-2xs ring-1 ring-accent/25 dark:bg-elevated dark:text-emerald-200 dark:ring-emerald-400/30"
                      : "font-medium text-ink-muted hover:text-ink"
                  }`}
                >
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Resume automatic preview" : "Pause automatic preview"}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-canvas/85 text-ink-muted transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:border-white/[0.08] dark:bg-[#0B0B0F]"
          >
            {paused ? (
              <Play aria-hidden="true" className="h-3.5 w-3.5" />
            ) : (
              <Pause aria-hidden="true" className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {/* Visual Micro-Scene Stage (reduced height so desktop >= 720px keeps CTA above fold) */}
        <div className="studio-desk-bg relative mt-3 flex min-h-[156px] flex-col justify-between rounded-2xl border border-border/80 p-3.5 sm:min-h-[168px] sm:p-4 dark:border-white/[0.08]">
          <AnimatePresence mode="wait" initial={false}>
            {chapter === 0 ? (
              <motion.div
                key="chapter-profile"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={EDITORIAL_TRANSITION}
                className="flex flex-1 flex-col justify-center"
              >
                <div className="mx-auto w-full max-w-md rounded-xl border border-border bg-surface p-3 shadow-2xs dark:border-white/[0.1] dark:bg-elevated">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                      <Lock aria-hidden="true" className="h-3.5 w-3.5 text-accent dark:text-emerald-300" />
                      Example Profile
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-accent dark:text-emerald-300">
                      <CheckCircle2 aria-hidden="true" className="h-3 w-3" />
                      Reusable
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { icon: GraduationCap, label: "Education" },
                      { icon: FolderGit2, label: "Projects" },
                      { icon: Wrench, label: "Skills" },
                      { icon: Briefcase, label: "Experience" },
                    ].map(({ icon: Icon, label }) => (
                      <div
                        key={label}
                        className="flex items-center gap-2 rounded-lg border border-border/80 bg-canvas/75 px-2.5 py-1.5 dark:border-white/[0.08] dark:bg-[#0B0B0F]"
                      >
                        <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-accent dark:text-emerald-300" />
                        <span className="truncate text-xs font-medium text-ink">{label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            ) : chapter === 1 ? (
              <motion.div
                key="chapter-tailor"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={EDITORIAL_TRANSITION}
                className="flex flex-1 flex-col justify-center"
              >
                <div className="mx-auto grid w-full max-w-lg items-center gap-2.5 sm:grid-cols-[1fr_auto_1.15fr]">
                  <div className="rounded-xl border border-border bg-surface p-2.5 dark:border-white/[0.08] dark:bg-elevated">
                    <p className="text-[10px] font-semibold text-ink-muted uppercase">Your notes</p>
                    <p className="mt-1 text-xs text-ink">
                      Built a class timetable tracker in React.
                    </p>
                  </div>
                  <div className="flex justify-center">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-ink">
                      <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <div className="rounded-xl border border-accent/35 bg-surface p-2.5 dark:border-emerald-400/35 dark:bg-elevated">
                    <p className="text-[10px] font-semibold text-accent uppercase dark:text-emerald-300">
                      Sample suggestion
                    </p>
                    <p className="mt-1 text-xs text-ink">
                      Built a responsive React schedule tracker for weekly class timings.
                    </p>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="chapter-export"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={EDITORIAL_TRANSITION}
                className="flex flex-1 items-center justify-center gap-4"
              >
                <div className="w-28 shrink-0 rounded-lg border border-slate-200 bg-white p-2.5 text-[#111827] shadow-sm">
                  <div className="flex items-start justify-between gap-1 border-b border-slate-200 pb-1.5">
                    <div className="space-y-1">
                      <div className="h-1.5 w-12 rounded-full bg-slate-800" />
                      <div className="h-1 w-8 rounded-full bg-emerald-500" />
                    </div>
                    <QrCode aria-hidden="true" className="h-4 w-4 text-slate-700" />
                  </div>
                  <div className="mt-1.5 space-y-1">
                    <div className="h-1.5 w-full rounded-full bg-slate-200" />
                    <div className="h-1.5 w-4/5 rounded-full bg-slate-200" />
                  </div>
                </div>
                <div className="space-y-1.5 text-left">
                  <p className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-ink dark:border-white/10">
                    <Link2 aria-hidden="true" className="h-3 w-3 text-accent dark:text-emerald-300" />
                    <span>Private by default</span>
                  </p>
                  <p className="flex items-center gap-1 text-xs text-ink-muted">
                    <FileText aria-hidden="true" className="h-3.5 w-3.5 text-accent dark:text-emerald-300" />
                    <span>Selectable A4 PDF &amp; Word</span>
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Concise Caption Footer */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5 dark:border-white/[0.08]">
            <p className="text-xs font-medium text-ink">
              {STORY_CHAPTERS[chapter].title}{" "}
              <span className="font-normal text-ink-muted">· Example view</span>
            </p>
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {STORY_CHAPTERS.map((item, idx) => (
                <span
                  key={item.id}
                  className={`h-1.5 rounded-full transition-[width,background-color] duration-180 ease-[var(--ease-out)] ${
                    chapter === idx ? "w-5 bg-primary" : "w-1.5 bg-border dark:bg-white/20"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
