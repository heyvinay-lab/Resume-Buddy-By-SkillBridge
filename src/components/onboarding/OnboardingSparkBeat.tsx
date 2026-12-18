"use client";

import { useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Plus,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import {
  countNonWhitespaceChars,
  MIN_PASTE_NON_WS_CHARS,
  ResumeSourceInput,
  type ResumeInputTab,
} from "@/components/resume/ResumeSourceInput";
import { EXTRACTION_STAGES } from "@/components/onboarding/onboarding-types";
import { EDITORIAL_TRANSITION, SNAPPY_SPRING } from "@/lib/motion";

const ROLE_STARTER_CHIPS = [
  "Software Engineer",
  "Product Manager",
  "Data Analyst",
  "Full-Stack Developer",
  "UX Designer",
] as const;

export interface SparkQuickStartPayload {
  fullName: string;
  headline: string;
  entryKind: "experience" | "education";
  organization: string;
  titleOrDegree: string;
  skills: string[];
}

interface OnboardingSparkBeatProps {
  initialFullName: string;
  resumeMode: ResumeInputTab;
  onResumeModeChange: (mode: ResumeInputTab) => void;
  rawResumeText: string;
  onRawResumeTextChange: (text: string) => void;
  selectedFile: File | null;
  onSelectFile: (file: File | null) => void;
  extracting: boolean;
  extractStage: number;
  error422: string | null;
  onClearError422: () => void;
  onExtractResume: () => void;
  onCompleteSpark: (payload: SparkQuickStartPayload) => void;
  onBack: () => void;
}

const fieldInputClass =
  "w-full rounded-xl border border-border bg-canvas/55 px-3.5 py-2.5 text-base text-ink placeholder:text-ink-muted/60 transition focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20 sm:text-sm dark:border-white/10 dark:bg-[#0B0B0F] dark:focus:border-emerald-400 dark:focus:bg-[#0B0B0F]";

export function OnboardingSparkBeat({
  initialFullName,
  resumeMode,
  onResumeModeChange,
  rawResumeText,
  onRawResumeTextChange,
  selectedFile,
  onSelectFile,
  extracting,
  extractStage,
  error422,
  onClearError422,
  onExtractResume,
  onCompleteSpark,
  onBack,
}: OnboardingSparkBeatProps) {
  const [sparkOpen, setSparkOpen] = useState(false);
  const [fullName, setFullName] = useState(initialFullName);
  const [headline, setHeadline] = useState("");
  const [entryKind, setEntryKind] = useState<"experience" | "education">("experience");
  const [organization, setOrganization] = useState("");
  const [titleOrDegree, setTitleOrDegree] = useState("");
  const [skillInput, setSkillInput] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [sparkError, setSparkError] = useState("");

  const autoFillReady =
    resumeMode === "file"
      ? selectedFile !== null
      : countNonWhitespaceChars(rawResumeText) >= MIN_PASTE_NON_WS_CHARS;

  const addSkillChip = () => {
    const cleaned = skillInput
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !skills.includes(s));
    if (cleaned.length === 0) return;
    setSkills((prev) => [...prev, ...cleaned].slice(0, 16));
    setSkillInput("");
    setSparkError("");
  };

  const handleSkillKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addSkillChip();
    }
  };

  const handleSparkSubmit = () => {
    if (!fullName.trim()) {
      setSparkError("Enter your name so we can title your live resume.");
      return;
    }
    const pendingSkill = skillInput.trim();
    const finalSkills =
      pendingSkill && !skills.includes(pendingSkill)
        ? [...skills, pendingSkill]
        : skills;

    if (
      !headline.trim() &&
      !organization.trim() &&
      !titleOrDegree.trim() &&
      finalSkills.length === 0
    ) {
      setSparkError("Add a target role, your current role or school, or a skill.");
      return;
    }
    setSparkError("");
    onCompleteSpark({
      fullName: fullName.trim(),
      headline: headline.trim(),
      entryKind,
      organization: organization.trim(),
      titleOrDegree: titleOrDegree.trim(),
      skills: finalSkills,
    });
  };

  return (
    <motion.section
      key="onboarding-beat-2"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={EDITORIAL_TRANSITION}
      aria-labelledby="onboarding-spark-heading"
      className="mx-auto max-w-2xl space-y-5 py-2 sm:py-5"
    >
      <div className="space-y-2 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent-soft px-3 py-1 text-xs font-semibold text-accent dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-200">
          <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
          2 · Your Profile Spark
        </span>
        <h1
          id="onboarding-spark-heading"
          className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl"
        >
          How would you like to start?
        </h1>
        <p className="mx-auto max-w-lg text-sm leading-relaxed text-ink-muted">
          Drop your existing resume or LinkedIn text for instant setup — or fill 4 quick prompts in 20 seconds.
        </p>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {extracting ? (
          <motion.div
            key="spark-extracting"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={EDITORIAL_TRANSITION}
            className="space-y-6 rounded-3xl border border-accent/25 bg-surface p-7 text-center shadow-[0_16px_48px_-14px_rgba(52,211,153,0.16)] sm:p-9"
          >
            <div className="relative mx-auto flex h-14 w-14 items-center justify-center">
              <span
                aria-hidden="true"
                className="rb-logo-halo pointer-events-none absolute -inset-2 rounded-full bg-emerald-400/14 dark:bg-emerald-400/12"
              />
              <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-accent/25 bg-accent-soft dark:border-emerald-400/20 dark:bg-emerald-500/15">
                <Logo size={28} motion="loading" />
              </div>
            </div>

            <div className="space-y-1.5">
              <h2 className="font-display text-lg font-bold text-ink">
                Building your Resume Studio
              </h2>
              <AnimatePresence mode="wait">
                <motion.p
                  key={extractStage}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={EDITORIAL_TRANSITION}
                  className="text-sm font-medium text-accent dark:text-emerald-300"
                >
                  {EXTRACTION_STAGES[extractStage]}
                </motion.p>
              </AnimatePresence>
            </div>

            <div className="mx-auto max-w-xs space-y-2 text-left">
              {EXTRACTION_STAGES.map((label, idx) => (
                <div
                  key={label}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs transition-colors ${
                    idx <= extractStage
                      ? "bg-accent-soft/65 font-semibold text-ink dark:bg-emerald-500/15"
                      : "text-ink-muted"
                  }`}
                >
                  <CheckCircle2
                    className={`h-4 w-4 shrink-0 ${
                      idx <= extractStage
                        ? "text-accent dark:text-emerald-300"
                        : "text-border dark:text-white/20"
                    }`}
                  />
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </motion.div>
        ) : !sparkOpen ? (
          <motion.div
            key="spark-import-card"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={EDITORIAL_TRANSITION}
            className="space-y-5 rounded-3xl border border-border bg-surface p-5 shadow-[0_16px_44px_-14px_rgba(20,20,19,0.08)] sm:p-7 dark:border-white/[0.08]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-ink">
                Instant Resume Import
              </span>
              <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent dark:bg-emerald-500/20 dark:text-emerald-200">
                Fastest · Recommended
              </span>
            </div>

            <ResumeSourceInput
              mode={resumeMode}
              onModeChange={onResumeModeChange}
              rawText={rawResumeText}
              onRawTextChange={onRawResumeTextChange}
              selectedFile={selectedFile}
              onFileSelect={onSelectFile}
              disabled={extracting}
              error422={error422}
              onClearError422={onClearError422}
              fileFirst
              fileTabLabel="Upload .pdf / .docx"
              pasteTabLabel="Paste Resume / LinkedIn Text"
              recommendedPasteBadge={false}
              rows={7}
              layoutIdPrefix="onboarding-import"
              pasteLabel="Paste your resume, LinkedIn text, or career highlights"
            />

            <div className="flex flex-col-reverse items-stretch justify-between gap-3 border-t border-border/80 pt-4 sm:flex-row sm:items-center dark:border-white/[0.08]">
              <button
                type="button"
                onClick={onBack}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-accent/40 hover:text-accent dark:border-white/10 dark:bg-elevated"
              >
                <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>

              <motion.button
                type="button"
                onClick={onExtractResume}
                disabled={!autoFillReady || extracting}
                whileHover={!autoFillReady || extracting ? undefined : { y: -1 }}
                whileTap={!autoFillReady || extracting ? undefined : { scale: 0.99 }}
                transition={SNAPPY_SPRING}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-ink shadow-sm shadow-primary/25 transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Wand2 aria-hidden="true" className="h-4 w-4" />
                <span>Bring My Profile to Life</span>
              </motion.button>
            </div>

            <div className="border-t border-border/60 pt-3 text-center dark:border-white/[0.06]">
              <button
                type="button"
                onClick={() => setSparkOpen(true)}
                className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-ink-muted underline-offset-4 transition hover:text-accent hover:underline dark:hover:text-emerald-300"
              >
                <span>No resume handy? Start fresh in 20 sec</span>
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="spark-quickstart-card"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={EDITORIAL_TRANSITION}
            className="space-y-5 rounded-3xl border border-border bg-surface p-5 shadow-[0_16px_44px_-14px_rgba(20,20,19,0.08)] sm:p-7 dark:border-white/[0.08]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-ink">
                  20-Second Quick Spark
                </h2>
                <p className="text-xs text-ink-muted">
                  Just four essentials to generate your live A4 Base Resume.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSparkOpen(false)}
                className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-border bg-canvas px-2.5 py-1 text-xs font-semibold text-ink-muted transition hover:text-ink dark:border-white/10"
              >
                <ArrowLeft aria-hidden="true" className="h-3 w-3" />
                <span>Import PDF instead</span>
              </button>
            </div>

            {/* 4-Field Spark Inputs */}
            <div className="space-y-4">
              {/* 1. Full Name */}
              <div>
                <label
                  htmlFor="spark-full-name"
                  className="mb-1.5 block text-xs font-semibold text-ink-muted"
                >
                  1. Full Name *
                </label>
                <input
                  id="spark-full-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    setSparkError("");
                  }}
                  placeholder="Your full name"
                  className={fieldInputClass}
                />
              </div>

              {/* 2. Headline / Target Role + starter chips */}
              <div className="space-y-2">
                <label
                  htmlFor="spark-headline"
                  className="block text-xs font-semibold text-ink-muted"
                >
                  2. Headline / Target Role
                </label>
                <input
                  id="spark-headline"
                  type="text"
                  value={headline}
                  onChange={(e) => {
                    setHeadline(e.target.value);
                    setSparkError("");
                  }}
                  placeholder="e.g., Full-Stack Software Engineer"
                  className={fieldInputClass}
                />
                <div className="flex flex-wrap gap-1.5">
                  {ROLE_STARTER_CHIPS.map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => {
                        setHeadline(role);
                        setSparkError("");
                      }}
                      className={`min-h-8 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                        headline === role
                          ? "border-accent bg-accent-soft text-accent dark:border-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-200"
                          : "border-border bg-canvas text-ink-muted hover:border-accent/40 hover:text-ink dark:border-white/10"
                      }`}
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. Current Education or Latest Role */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink-muted">
                    3. Current Education or Latest Role
                  </span>
                  <div
                    role="group"
                    aria-label="Entry type"
                    className="inline-flex rounded-xl border border-border bg-canvas p-0.5 dark:border-white/[0.08]"
                  >
                    {(
                      [
                        ["experience", "Latest Role"],
                        ["education", "Education"],
                      ] as const
                    ).map(([kindKey, label]) => (
                      <button
                        key={kindKey}
                        type="button"
                        aria-pressed={entryKind === kindKey}
                        onClick={() => setEntryKind(kindKey)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                          entryKind === kindKey
                            ? "bg-surface text-accent shadow-2xs dark:bg-elevated dark:text-emerald-300"
                            : "text-ink-muted hover:text-ink"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <input
                    aria-label={
                      entryKind === "education"
                        ? "University or Institution"
                        : "Company or Organization"
                    }
                    type="text"
                    value={organization}
                    onChange={(e) => {
                      setOrganization(e.target.value);
                      setSparkError("");
                    }}
                    placeholder={
                      entryKind === "education"
                        ? "Institution (e.g., BBIT)"
                        : "Company (e.g., SkillBridge)"
                    }
                    className={fieldInputClass}
                  />
                  <input
                    aria-label={
                      entryKind === "education"
                        ? "Degree or Program"
                        : "Role Title"
                    }
                    type="text"
                    value={titleOrDegree}
                    onChange={(e) => {
                      setTitleOrDegree(e.target.value);
                      setSparkError("");
                    }}
                    placeholder={
                      entryKind === "education"
                        ? "Degree (e.g., B.Tech CSE)"
                        : "Role (e.g., Frontend Intern)"
                    }
                    className={fieldInputClass}
                  />
                </div>
              </div>

              {/* 4. Top Skills Chip Input */}
              <div className="space-y-2">
                <label
                  htmlFor="spark-skills"
                  className="block text-xs font-semibold text-ink-muted"
                >
                  4. Top Skills
                </label>
                <div className="flex gap-2">
                  <input
                    id="spark-skills"
                    type="text"
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value)}
                    onKeyDown={handleSkillKeyDown}
                    placeholder="Type a skill & press Enter (e.g., React, SQL)"
                    className={fieldInputClass}
                  />
                  <button
                    type="button"
                    onClick={addSkillChip}
                    className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-ink transition hover:border-accent/45 hover:text-accent dark:border-white/10 dark:bg-elevated"
                  >
                    <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </button>
                </div>

                {skills.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {skills.map((skill) => (
                      <span
                        key={skill}
                        className="inline-flex items-center gap-1 rounded-full border border-accent/25 bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent dark:border-emerald-400/25 dark:bg-emerald-500/20 dark:text-emerald-200"
                      >
                        <span>{skill}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${skill}`}
                          onClick={() =>
                            setSkills((prev) => prev.filter((item) => item !== skill))
                          }
                          className="rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/15"
                        >
                          <X aria-hidden="true" className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>

            {sparkError ? (
              <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-300">
                {sparkError}
              </p>
            ) : null}

            <p className="text-xs text-ink-muted">
              You can add projects, certifications, volunteering, and publications anytime in your Profile.
            </p>

            <div className="flex flex-col-reverse items-stretch justify-between gap-3 border-t border-border/80 pt-4 sm:flex-row sm:items-center dark:border-white/[0.08]">
              <button
                type="button"
                onClick={onBack}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-accent/40 hover:text-accent dark:border-white/10 dark:bg-elevated"
              >
                <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>

              <motion.button
                type="button"
                onClick={handleSparkSubmit}
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.99 }}
                transition={SNAPPY_SPRING}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-ink shadow-sm shadow-primary/25 transition-colors hover:bg-primary-hover"
              >
                <span>See My Live Resume</span>
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}
