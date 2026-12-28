"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Check,
  Loader2,
  LockKeyhole,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { actionClass } from "@/components/home/MarketingChrome";
import { AppShell } from "@/components/layout/AppShell";
import { useOptionalQueryClient } from "@/components/providers/QueryProvider";
import { JobFitReview } from "@/components/resumes/JobFitReview";
import { inputClass } from "@/components/resumes/ResumeFields";
import {
  DEFAULT_RESUME_TEMPLATE_ID,
  resolveActiveTemplateId,
} from "@/components/templates/registry";
import { BeforeAfterComparison } from "@/features/tailoring/components/BeforeAfterComparison";
import { FollowUpQuestionStep } from "@/features/tailoring/components/FollowUpQuestionStep";
import { JobEligibilityPanel } from "@/features/tailoring/components/JobEligibilityPanel";
import type {
  FollowUpAnswer,
  TailoringChange,
  TailoringResponseBundle,
} from "@/features/tailoring/schemas";
import type { JobFit } from "@/lib/ai/job-fit";
import {
  analyzeTailoringFit,
  fetchMasterBank,
  fetchResumeSummaries,
  reviewJobFit,
  tailorResume,
  type AnalyzeTailorApiResponse,
} from "@/lib/api/client";
import { syncCreatedResumeCache } from "@/lib/query/cache-sync";
import { queryKeys } from "@/lib/query/query-keys";
import { safeRandomUuid } from "@/lib/uuid";
import type {
  ResumeListItem,
  ResumeTemplateId,
  SpacingMode,
  TailoredResumeContent,
} from "@/types/resume";

type TailorStep = "input" | "analysis" | "questions" | "compare";

interface LocalTailorSession {
  uid: string;
  description: string;
  roleTitle: string;
  companyName: string;
  source: string;
  spacingMode: SpacingMode;
  preserveFormatting: boolean;
  answers: FollowUpAnswer[];
  saveToCareerProfile: boolean;
}

const STEPS: ReadonlyArray<{ id: TailorStep; label: string }> = [
  { id: "input", label: "Job Description" },
  { id: "analysis", label: "Job Analysis" },
  { id: "questions", label: "Missing Details" },
  { id: "compare", label: "Compare & Save" },
];

function storageKeyForUser(uid: string): string {
  return `rb-tailor-session:${uid}`;
}

function readLocalTailorSession(uid: string): Partial<LocalTailorSession> | null {
  if (!uid || typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(storageKeyForUser(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalTailorSession>;
    return parsed.uid === uid ? parsed : null;
  } catch {
    return null;
  }
}

export function TailorWorkspace({
  initialTemplate = DEFAULT_RESUME_TEMPLATE_ID,
}: {
  initialTemplate?: ResumeTemplateId;
}) {
  const { user } = useAuth();
  const uid = user?.uid ?? "";
  const resolvedTemplate = resolveActiveTemplateId(initialTemplate);

  return (
    <TailorWorkspaceInner
      key={uid || "anon"}
      uid={uid}
      resolvedTemplate={resolvedTemplate}
    />
  );
}

function TailorWorkspaceInner({
  uid,
  resolvedTemplate,
}: {
  uid: string;
  resolvedTemplate: ResumeTemplateId;
}) {
  const router = useRouter();
  const queryClient = useOptionalQueryClient();
  const [savedSession] = useState<Partial<LocalTailorSession> | null>(() =>
    readLocalTailorSession(uid)
  );

  const [step, setStep] = useState<TailorStep>("input");
  const [description, setDescription] = useState(() =>
    typeof savedSession?.description === "string" ? savedSession.description : ""
  );
  const [roleTitle, setRoleTitle] = useState(() =>
    typeof savedSession?.roleTitle === "string" ? savedSession.roleTitle : ""
  );
  const [companyName, setCompanyName] = useState(() =>
    typeof savedSession?.companyName === "string" ? savedSession.companyName : ""
  );
  const [source, setSource] = useState(() =>
    typeof savedSession?.source === "string" ? savedSession.source : ""
  );
  const [spacingMode, setSpacingMode] = useState<SpacingMode>(
    () => savedSession?.spacingMode ?? "auto"
  );
  const [preserveFormatting, setPreserveFormatting] = useState(() =>
    typeof savedSession?.preserveFormatting === "boolean"
      ? savedSession.preserveFormatting
      : false
  );

  const [analysisResult, setAnalysisResult] =
    useState<AnalyzeTailorApiResponse | null>(null);
  const [jobFitState, setJobFitState] = useState<{
    stamp: string;
    result: JobFit;
  } | null>(null);
  const [jobFitBusy, setJobFitBusy] = useState(false);
  const [jobFitError, setJobFitError] = useState("");
  const [answers, setAnswers] = useState<FollowUpAnswer[]>(() =>
    Array.isArray(savedSession?.answers) ? savedSession.answers : []
  );
  const [saveToCareerProfile, setSaveToCareerProfile] = useState(() =>
    typeof savedSession?.saveToCareerProfile === "boolean"
      ? savedSession.saveToCareerProfile
      : false
  );
  const [generationBundle, setGenerationBundle] =
    useState<TailoringResponseBundle | null>(null);
  const [changes, setChanges] = useState<TailoringChange[]>([]);
  const [undoStack, setUndoStack] = useState<TailoringChange[][]>([]);

  const [busyMode, setBusyMode] = useState<
    "idle" | "analyzing" | "generating" | "saving"
  >("idle");
  const [loadingStageText, setLoadingStageText] = useState("");
  const [regeneratingSection, setRegeneratingSection] = useState<string | null>(
    null
  );
  const [submitError, setSubmitError] = useState("");

  // Stale async response protection (Section 29 TEST 19)
  const requestSeqRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const jobFitSeqRef = useRef(0);
  const jobFitAbortRef = useRef<AbortController | null>(null);
  const saveClientRequestIdRef = useRef<string | null>(null);

  // Persist user-scoped draft state locally without hitting server on every keystroke
  useEffect(() => {
    if (!uid || typeof window === "undefined") return;
    try {
      const payload: LocalTailorSession = {
        uid,
        description,
        roleTitle,
        companyName,
        source,
        spacingMode,
        preserveFormatting,
        answers,
        saveToCareerProfile,
      };
      window.sessionStorage.setItem(storageKeyForUser(uid), JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    uid,
    description,
    roleTitle,
    companyName,
    source,
    spacingMode,
    preserveFormatting,
    answers,
    saveToCareerProfile,
  ]);

  const cancelJobFitRequest = () => {
    jobFitSeqRef.current += 1;
    jobFitAbortRef.current?.abort();
    jobFitAbortRef.current = null;
    setJobFitBusy(false);
  };

  const cancelInFlightRequests = () => {
    requestSeqRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    cancelJobFitRequest();
  };

  useEffect(() => () => {
    requestSeqRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    jobFitSeqRef.current += 1;
    jobFitAbortRef.current?.abort();
    jobFitAbortRef.current = null;
  }, []);

  const bankQuery = useQuery({
    queryKey: uid ? queryKeys.careerProfile(uid) : ["user", "__none__", "career-profile"],
    queryFn: ({ signal }) => fetchMasterBank(undefined, signal),
    enabled: Boolean(uid),
    staleTime: 5 * 60_000,
  });

  const resumesQuery = useQuery({
    queryKey: uid ? queryKeys.resumes(uid) : ["user", "__none__", "resumes"],
    queryFn: ({ signal }) => fetchResumeSummaries(undefined, signal),
    enabled: Boolean(uid),
    staleTime: 60_000,
  });

  const resumes: ResumeListItem[] | null = resumesQuery.data?.resumes ?? null;
  const selectedResumeMeta = resumes?.find((item) => item.id === source) ?? null;
  const jobFitStamp = `${source}|${selectedResumeMeta?.revision ?? ""}|${selectedResumeMeta?.updated_at ?? ""}|${description}`;
  const activeJobFit =
    jobFitState && jobFitState.stamp === jobFitStamp ? jobFitState.result : null;
  const profileReady = Boolean(
    bankQuery.data &&
      (bankQuery.data.items.length > 0 || Boolean(bankQuery.data.profile.summary?.trim()))
  );
  const error =
    submitError ||
    (bankQuery.error instanceof Error
      ? bankQuery.error.message
      : resumesQuery.error instanceof Error
        ? resumesQuery.error.message
        : "");

  const handleJobDescriptionEdit = (nextJd: string) => {
    if (busyMode === "analyzing" || busyMode === "generating") {
      cancelInFlightRequests();
      setBusyMode("idle");
      setLoadingStageText("");
    }
    setDescription(nextJd);
    // Invalidate stale analysis/preview/job-fit if user modifies JD after analyzing
    cancelJobFitRequest();
    setJobFitState(null);
    setJobFitError("");
    if (analysisResult || generationBundle) {
      setAnalysisResult(null);
      setGenerationBundle(null);
      setChanges([]);
      setUndoStack([]);
      saveClientRequestIdRef.current = null;
      if (step !== "input") setStep("input");
    }
  };

  async function runJobFitReview() {
    if (jobFitBusy || description.trim().length < 40) return;
    cancelJobFitRequest();
    const mySeq = jobFitSeqRef.current;
    const requestedStamp = jobFitStamp;
    const controller = new AbortController();
    jobFitAbortRef.current = controller;

    setJobFitBusy(true);
    setJobFitError("");
    try {
      const result = await reviewJobFit(
        {
          job_description: description,
          source_resume_id: source || undefined,
        },
        controller.signal
      );
      if (jobFitSeqRef.current !== mySeq) return;
      setJobFitState({ stamp: requestedStamp, result });
    } catch (err) {
      if ((err as Error)?.name === "AbortError" || jobFitSeqRef.current !== mySeq) {
        return;
      }
      setJobFitError(
        err instanceof Error
          ? err.message
          : "Project fit review is temporarily unavailable. Your resume has not been changed."
      );
    } finally {
      if (jobFitSeqRef.current === mySeq) {
        setJobFitBusy(false);
      }
    }
  }

  async function runAnalyzeStep(event?: FormEvent) {
    event?.preventDefault();
    cancelInFlightRequests();
    const mySeq = requestSeqRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setBusyMode("analyzing");
    setSubmitError("");
    setLoadingStageText("Understanding the job and matching your experience…");

    try {
      const result = await analyzeTailoringFit(
        {
          job_description: description,
          role_title: roleTitle.trim() || undefined,
          company_name: companyName.trim() || undefined,
          source_resume_id: source || undefined,
          use_ai: false,
          follow_up_answers: answers,
        },
        controller.signal
      );

      if (requestSeqRef.current !== mySeq) return;
      setAnalysisResult(result);
      setStep("analysis");
    } catch (err) {
      if ((err as Error)?.name === "AbortError" || requestSeqRef.current !== mySeq) {
        return;
      }
      setSubmitError(
        err instanceof Error
          ? err.message
          : "We couldn't analyze this job description. Your resume has not been changed."
      );
    } finally {
      if (requestSeqRef.current === mySeq) {
        setBusyMode("idle");
        setLoadingStageText("");
      }
    }
  }

  async function runGeneratePreview(options?: {
    regenerateSection?: string;
    acknowledgedMismatch?: boolean;
  }) {
    cancelInFlightRequests();
    const mySeq = requestSeqRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const section = options?.regenerateSection;
    if (section) {
      setRegeneratingSection(section);
    }
    setBusyMode("generating");
    setSubmitError("");
    setLoadingStageText(
      section
        ? `Regenerating ${section} section and verifying facts…`
        : "Preparing relevant changes and checking accuracy…"
    );

    const confirmedAdditions = answers
      .filter((a) => a.status === "answered" && a.yesNo === true && a.followUpDetails)
      .map((a) => {
        const org = a.followUpDetails?.organization?.trim();
        const dur = a.followUpDetails?.duration?.trim();
        const resp = a.followUpDetails?.responsibilities?.trim();
        const metrics = a.followUpDetails?.metrics?.trim();
        return {
          item_type: "experience" as const,
          title: org ? `Experience — ${org}` : "User-confirmed experience",
          subtitle: org ?? null,
          start_date: dur ?? null,
          end_date: null,
          bullets: [resp, metrics].filter((x): x is string => Boolean(x)),
          tags: [] as string[],
        };
      })
      .filter((entry) => entry.bullets.length > 0 || Boolean(entry.subtitle));

    try {
      const result = await tailorResume(
        {
          job_description: description,
          role_title: roleTitle.trim() || undefined,
          company_name: companyName.trim() || undefined,
          source_resume_id: source || undefined,
          template_id: resolvedTemplate,
          spacing_mode: spacingMode,
          preserve_formatting: preserveFormatting,
          follow_up_answers: answers,
          confirmed_profile_additions: confirmedAdditions,
          save_confirmed_to_profile: saveToCareerProfile,
          acknowledged_mismatch: options?.acknowledgedMismatch ?? true,
          regenerate_section: section,
          persist: false,
        },
        undefined,
        controller.signal
      );

      if (requestSeqRef.current !== mySeq) return;
      if (!result.tailoring) {
        throw new Error("Tailoring response was incomplete. Your draft is safe.");
      }

      saveClientRequestIdRef.current = safeRandomUuid();
      setGenerationBundle(result.tailoring);
      setChanges(result.tailoring.changes);
      setUndoStack([]);
      setStep("compare");
    } catch (err) {
      if ((err as Error)?.name === "AbortError" || requestSeqRef.current !== mySeq) {
        return;
      }
      setSubmitError(
        err instanceof Error
          ? err.message
          : "The AI service is temporarily unavailable. Your draft is safe."
      );
    } finally {
      if (requestSeqRef.current === mySeq) {
        setBusyMode("idle");
        setRegeneratingSection(null);
        setLoadingStageText("");
      }
    }
  }

  async function handleSaveApprovedResume(approvedContent: TailoredResumeContent) {
    if (busyMode === "saving") return;
    setBusyMode("saving");
    setSubmitError("");
    setLoadingStageText("Saving independent tailored resume…");
    saveClientRequestIdRef.current ??= safeRandomUuid();

    try {
      const result = await tailorResume({
        job_description: description,
        role_title: roleTitle.trim() || undefined,
        company_name: companyName.trim() || undefined,
        source_resume_id: source || undefined,
        template_id: resolvedTemplate,
        spacing_mode: spacingMode,
        preserve_formatting: preserveFormatting,
        follow_up_answers: answers,
        persist: true,
        client_request_id: saveClientRequestIdRef.current,
        approved_content: approvedContent,
        approved_changes: changes,
      });

      if (!result.resume) {
        throw new Error("Your resume was generated but could not be saved. Retry saving.");
      }

      syncCreatedResumeCache(queryClient, uid, result.resume);
      if (uid && typeof window !== "undefined") {
        window.sessionStorage.removeItem(storageKeyForUser(uid));
      }
      router.push(`/resumes/${result.resume.id}`);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Your resume was generated but could not be saved. Retry saving."
      );
    } finally {
      setBusyMode("idle");
      setLoadingStageText("");
    }
  }

  const handleResetAll = () => {
    cancelInFlightRequests();
    setBusyMode("idle");
    setStep("input");
    setAnalysisResult(null);
    setJobFitState(null);
    setJobFitError("");
    setGenerationBundle(null);
    setChanges([]);
    setUndoStack([]);
    setAnswers([]);
    setSaveToCareerProfile(false);
    setSubmitError("");
    saveClientRequestIdRef.current = null;
    if (uid && typeof window !== "undefined") {
      window.sessionStorage.removeItem(storageKeyForUser(uid));
    }
  };

  const busy = busyMode !== "idle";
  const hasFollowUps = (analysisResult?.followUpQuestions.length ?? 0) > 0;
  const visibleSteps = hasFollowUps
    ? STEPS
    : STEPS.filter((s) => s.id !== "questions");

  return (
    <AppShell
      title="Tailor for a job"
      subtitle="Evidence-based job matching, compatibility checks, and before-and-after review."
      maxWidth={step === "compare" ? "7xl" : "6xl"}
      breadcrumbs={[
        { label: "My Resumes", href: "/dashboard" },
        { label: "Tailor for a job" },
      ]}
    >
      {/* Compact Stepper */}
      <nav
        aria-label="Tailoring workflow steps"
        className="mx-auto mb-6 flex max-w-4xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-surface px-4 py-2.5 shadow-2xs dark:border-white/[0.08] dark:bg-[#14141B]"
      >
        <ol className="flex flex-wrap items-center gap-2 sm:gap-3">
          {visibleSteps.map((item, idx) => {
            const active = step === item.id;
            const currentIdx = visibleSteps.findIndex((s) => s.id === step);
            const completed = idx < currentIdx;
            const clickable =
              !busy &&
              ((item.id === "input") ||
                (item.id === "analysis" && Boolean(analysisResult)) ||
                (item.id === "questions" && Boolean(analysisResult) && hasFollowUps) ||
                (item.id === "compare" && Boolean(generationBundle)));

            return (
              <li key={item.id} className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!clickable}
                  onClick={() => clickable && setStep(item.id)}
                  className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? "bg-[#34D399]/20 text-accent ring-1 ring-[#34D399]/40 dark:text-emerald-300"
                      : completed
                        ? "text-emerald-700 hover:bg-canvas dark:text-emerald-300"
                        : "text-ink-muted disabled:opacity-55"
                  }`}
                >
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                      completed
                        ? "bg-emerald-600 text-white"
                        : active
                          ? "bg-[#34D399] text-[#052e16]"
                          : "bg-border text-ink-muted dark:bg-white/10"
                    }`}
                  >
                    {completed ? <Check className="h-2.5 w-2.5" /> : idx + 1}
                  </span>
                  <span>{item.label}</span>
                </button>
              </li>
            );
          })}
        </ol>

        {step !== "input" ? (
          <button
            type="button"
            disabled={busy}
            onClick={handleResetAll}
            className="inline-flex min-h-8 items-center gap-1 rounded-xl border border-border px-2.5 text-[11px] font-semibold text-ink-muted hover:text-ink dark:border-white/10"
          >
            <RotateCcw aria-hidden="true" className="h-3 w-3" />
            <span>Start over</span>
          </button>
        ) : null}
      </nav>

      {/* Honest Stage Loader Notice */}
      {busy && loadingStageText ? (
        <div
          role="status"
          aria-live="polite"
          className="mx-auto mb-5 flex max-w-3xl items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-xs font-medium text-emerald-950 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200"
        >
          <Loader2 aria-hidden="true" className="h-4 w-4 shrink-0 animate-spin" />
          <span>{loadingStageText}</span>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="mx-auto mb-5 max-w-3xl rounded-2xl border border-rose-300 bg-rose-50/90 px-4 py-3 text-sm text-rose-900 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200"
        >
          {error}
        </div>
      ) : null}

      {/* STEP 1 — Job Description Input */}
      {step === "input" ? (
        <form
          onSubmit={runAnalyzeStep}
          className="workspace-enter mx-auto grid max-w-3xl gap-5 rounded-3xl border border-border bg-surface p-5 shadow-[0_14px_40px_-14px_rgba(20,20,19,0.12)] dark:border-white/[0.08] dark:bg-[#14141B] dark:shadow-[0_18px_48px_-14px_rgba(0,0,0,0.65)] sm:p-7"
        >
          <div className="grid gap-3 rounded-2xl border border-border bg-canvas/65 p-4 dark:border-white/[0.08] dark:bg-[#0B0B0F]/60">
            <p className="flex items-center gap-2 text-xs text-ink-muted">
              <LockKeyhole
                aria-hidden="true"
                className="size-3.5 shrink-0 text-accent dark:text-emerald-300"
              />
              Tailoring creates a separate snapshot. Your base resume and Career Profile remain untouched.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5 text-xs font-semibold sm:col-span-2">
                Use career information from
                <select
                  disabled={busy || !resumes}
                  className={inputClass}
                  value={source}
                  onChange={(event) => {
                    cancelJobFitRequest();
                    setSource(event.target.value);
                    setAnalysisResult(null);
                    setJobFitState(null);
                    setJobFitError("");
                    setGenerationBundle(null);
                  }}
                >
                  <option value="">
                    Permanent Career Profile
                    {resumes && !profileReady ? " (add entries first)" : ""}
                  </option>
                  {resumes?.map((item) => (
                    <option value={item.id} key={item.id}>
                      {item.title} (+ Career Profile verification)
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1.5 text-xs font-semibold">
                Target role (optional)
                <input
                  type="text"
                  disabled={busy}
                  maxLength={160}
                  placeholder="Detected automatically from job description"
                  className={inputClass}
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                />
              </label>
              <label className="grid gap-1.5 text-xs font-semibold">
                Company name (optional)
                <input
                  type="text"
                  disabled={busy}
                  maxLength={160}
                  placeholder="Optional employer name"
                  className={inputClass}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                />
              </label>
            </div>
          </div>

          {!profileReady && !source && resumes ? (
            <p className="text-sm text-ink-muted">
              Select a saved resume,{" "}
              <Link className="underline" href="/profile">
                add career entries
              </Link>
              , or{" "}
              <Link className="underline" href="/create?mode=import">
                import a resume
              </Link>
              .
            </p>
          ) : null}

          <label className="grid gap-1.5 text-xs font-semibold">
            Job description
            <textarea
              disabled={busy}
              className={`${inputClass} rounded-2xl p-3.5 leading-relaxed`}
              rows={10}
              required
              minLength={40}
              maxLength={20_000}
              placeholder="Paste any job listing, WhatsApp forward, or LinkedIn description. Contact numbers and duplicate fluff are stripped automatically."
              value={description}
              onChange={(event) => handleJobDescriptionEdit(event.target.value)}
            />
          </label>
          <div className="-mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={preserveFormatting}
                disabled={busy}
                onChange={(e) => {
                  setPreserveFormatting(e.target.checked);
                  if (!e.target.checked) setSpacingMode("auto");
                }}
                className="h-3.5 w-3.5 accent-[#34D399]"
              />
              <span>Preserve source spacing/layout</span>
            </label>
            <span className="tabular-nums">
              {description.length.toLocaleString()} / 20,000 characters
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              className={`${actionClass} inline-flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-55`}
              disabled={
                busy ||
                !resumes ||
                (!source && !profileReady) ||
                description.trim().length < 40
              }
            >
              <Sparkles aria-hidden="true" className="h-4 w-4" />
              <span>
                {busyMode === "analyzing"
                  ? "Analyzing job fit…"
                  : "Analyze job fit & requirements"}
              </span>
            </button>
          </div>
        </form>
      ) : null}

      {/* STEP 2 — Job Analysis, Eligibility & Compatibility Warning */}
      {step === "analysis" && analysisResult ? (
        <div className="mx-auto max-w-4xl space-y-5">
          <JobEligibilityPanel
            jobAnalysis={analysisResult.jobAnalysis}
            eligibility={analysisResult.eligibility}
            compatibilityWarning={analysisResult.compatibilityWarning}
            experienceReport={analysisResult.experienceReport}
            evidenceMatches={analysisResult.evidenceMatches}
            hasFollowUps={hasFollowUps}
            onAddExperienceClick={() => setStep("questions")}
            onContinueTransferable={() => {
              if (hasFollowUps && answers.length === 0 && analysisResult.strategy !== "direct") {
                setStep("questions");
              } else {
                void runGeneratePreview({ acknowledgedMismatch: true });
              }
            }}
            onCancel={handleResetAll}
          />

          <section
            aria-labelledby="project-fit-review-heading"
            className="space-y-4 rounded-3xl border border-border bg-surface p-5 shadow-2xs dark:border-white/[0.08] dark:bg-[#14141B]"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1">
                <h3
                  id="project-fit-review-heading"
                  className="font-display text-base font-bold text-ink"
                >
                  Project evidence &amp; learning resources (optional AI review)
                </h3>
                <p className="text-xs leading-relaxed text-ink-muted">
                  Checks role criteria against visible project and work bullets, explains gaps, and suggests official study links. Uses 1 AI request, makes no changes to your resume, and is separate from ATS parsing compatibility.
                </p>
              </div>
              <button
                type="button"
                disabled={busy || jobFitBusy || description.trim().length < 40}
                onClick={() => void runJobFitReview()}
                className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border border-border bg-canvas px-4 text-xs font-semibold text-ink transition hover:border-[#34D399] disabled:cursor-not-allowed disabled:opacity-55 dark:border-white/10 dark:bg-[#0B0B0F]"
              >
                {jobFitBusy ? (
                  <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-300" />
                )}
                <span>
                  {jobFitBusy
                    ? "Reviewing projects & skills…"
                    : activeJobFit
                      ? "Refresh project fit review"
                      : "Review projects & learning links"}
                </span>
              </button>
            </div>
            {jobFitError ? (
              <p
                role="alert"
                className="rounded-2xl border border-amber-300 bg-amber-50/90 px-4 py-3 text-xs text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-200"
              >
                {jobFitError}
              </p>
            ) : null}
            {activeJobFit ? <JobFitReview fit={activeJobFit} /> : null}
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 dark:border-white/[0.08] dark:bg-[#14141B]">
            <button
              type="button"
              disabled={busy}
              onClick={() => setStep("input")}
              className="inline-flex min-h-10 items-center rounded-xl border border-border px-4 text-xs font-semibold text-ink-muted hover:text-ink dark:border-white/10"
            >
              Edit job description
            </button>

            <div className="flex flex-wrap gap-2">
              {hasFollowUps ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setStep("questions")}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-canvas px-4 text-xs font-semibold text-ink hover:border-accent dark:border-white/10"
                >
                  <span>Answer clarifying questions ({analysisResult.followUpQuestions.length})</span>
                </button>
              ) : null}
              <button
                type="button"
                disabled={busy}
                onClick={() => void runGeneratePreview({ acknowledgedMismatch: true })}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#34D399] px-5 text-xs font-semibold text-[#052e16] shadow-xs transition hover:bg-[#10b981] disabled:opacity-55"
              >
                <span>
                  {busyMode === "generating"
                    ? "Generating tailored preview…"
                    : analysisResult.strategy === "mismatch"
                      ? "Generate transferable-skills resume"
                      : "Generate tailored resume"}
                </span>
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* STEP 3 — Conditional Missing Details */}
      {step === "questions" && analysisResult ? (
        <FollowUpQuestionStep
          questions={analysisResult.followUpQuestions}
          answers={answers}
          onAnswersChange={setAnswers}
          saveToCareerProfile={saveToCareerProfile}
          onSaveToCareerProfileChange={setSaveToCareerProfile}
          onBack={() => setStep("analysis")}
          onGenerate={() => void runGeneratePreview({ acknowledgedMismatch: true })}
          busy={busy}
        />
      ) : null}

      {/* STEP 4 & 5 — Side-by-Side Before & After Comparison & Independent Save */}
      {step === "compare" && generationBundle ? (
        <BeforeAfterComparison
          bundle={generationBundle}
          templateId={resolvedTemplate}
          spacingMode={spacingMode}
          changes={changes}
          onChangesUpdate={(next, prevSnapshot) => {
            if (prevSnapshot) {
              setUndoStack((stack) => [...stack.slice(-19), prevSnapshot]);
            }
            setChanges(next);
          }}
          canUndo={undoStack.length > 0}
          onUndoLastChange={() => {
            const last = undoStack[undoStack.length - 1];
            if (!last) return;
            setUndoStack((stack) => stack.slice(0, -1));
            setChanges(last);
          }}
          onRegenerateSection={(section) =>
            void runGeneratePreview({
              regenerateSection: section,
              acknowledgedMismatch: true,
            })
          }
          regeneratingSection={regeneratingSection}
          onSaveTailoredResume={(content) => void handleSaveApprovedResume(content)}
          saving={busyMode === "saving"}
          onContinueOriginal={() =>
            void handleSaveApprovedResume(generationBundle.originalContent)
          }
          onTryAgain={() => void runGeneratePreview({ acknowledgedMismatch: true })}
          onEditQuestions={() => setStep(hasFollowUps ? "questions" : "input")}
        />
      ) : null}
    </AppShell>
  );
}
