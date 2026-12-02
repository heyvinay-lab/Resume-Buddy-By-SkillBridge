"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  FileUp,
  Loader2,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { AppShell } from "@/components/layout/AppShell";
import {
  countNonWhitespaceChars,
  MIN_PASTE_NON_WS_CHARS,
  ResumeSourceInput,
  type ResumeInputTab,
} from "@/components/resume/ResumeSourceInput";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ApiClientError,
  fetchMasterBank,
  ingestResume,
  tailorResume,
} from "@/lib/api/client";
import {
  dispatchMasterBankUpdated,
  mergeUniqueMasterBankItems,
  subscribeMasterBankUpdated,
} from "@/lib/master-bank/events";
import type { MasterBankItem, SpacingMode } from "@/types/resume";

const TAILOR_ONLY_STEPS = [
  "Analyzing Job Description keywords and requirements...",
  "Selecting highest-impact 1-page items from your Master Bank...",
  "Verifying zero hallucinations and computing ATS match score...",
] as const;

const ONE_SHOT_STEPS = [
  "Parsing your resume and saving items to your permanent Master Bank...",
  "Analyzing Job Description keywords and requirements...",
  "Selecting grounded 1-page items and computing ATS match score...",
] as const;

export default function TailorPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [loadingBank, setLoadingBank] = useState(true);
  const [bankItems, setBankItems] = useState<MasterBankItem[]>([]);

  // Inline Quick Resume Import state
  const [importPanelOpen, setImportPanelOpen] = useState(false);
  const [resumeMode, setResumeMode] = useState<ResumeInputTab>("paste");
  const [rawResumeText, setRawResumeText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error422, setError422] = useState<string | null>(null);
  const [savingImportOnly, setSavingImportOnly] = useState(false);

  // Target Job Details state
  const [companyName, setCompanyName] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [spacingMode, setSpacingMode] = useState<SpacingMode>("standard");
  const [jobDescription, setJobDescription] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [isOneShotRun, setIsOneShotRun] = useState(false);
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
    return subscribeMasterBankUpdated((detail) => {
      if (detail.items) {
        const nextItems = detail.items;
        setBankItems((prev) => mergeUniqueMasterBankItems(prev, nextItems));
      }
    });
  }, []);

  useEffect(() => {
    if (!submitting) return;
    const steps = isOneShotRun ? ONE_SHOT_STEPS : TAILOR_ONLY_STEPS;
    const timer = window.setInterval(() => {
      setProgressStep((prev) =>
        prev < steps.length - 1 ? prev + 1 : prev
      );
    }, 1800);
    return () => window.clearInterval(timer);
  }, [submitting, isOneShotRun]);

  const hasPendingResumeInput =
    resumeMode === "file"
      ? selectedFile !== null
      : rawResumeText.trim().length > 0;

  const isEmptyBank = !loadingBank && bankItems.length === 0;
  const showImportInputs = isEmptyBank || importPanelOpen;

  const validatePendingResume = (): boolean => {
    if (resumeMode === "file") {
      if (!selectedFile) {
        showToast({
          type: "error",
          message: "Select a .pdf or .docx resume file, or switch to Paste Text.",
        });
        return false;
      }
      return true;
    }

    if (countNonWhitespaceChars(rawResumeText) < MIN_PASTE_NON_WS_CHARS) {
      showToast({
        type: "error",
        message: `Paste at least ${MIN_PASTE_NON_WS_CHARS} characters of resume text so AI can extract your career items.`,
      });
      return false;
    }
    return true;
  };

  const runQuickImport = async (): Promise<MasterBankItem[] | null> => {
    setError422(null);
    const res = await ingestResume(
      resumeMode === "file" && selectedFile
        ? { file: selectedFile, autoSave: true }
        : { rawText: rawResumeText, autoSave: true }
    );

    const savedItems = res.saved_items ?? [];
    if (res.profile) {
      dispatchMasterBankUpdated({ profile: res.profile, items: savedItems });
    }

    if (savedItems.length > 0) {
      setBankItems((prev) => mergeUniqueMasterBankItems(prev, savedItems));
      // Reset pending source so subsequent retry never inserts duplicate Master Bank rows
      setRawResumeText("");
      setSelectedFile(null);
      setImportPanelOpen(false);
    }

    return savedItems;
  };

  const handleSaveImportOnly = async () => {
    if (!validatePendingResume()) return;
    setSavingImportOnly(true);
    try {
      const saved = await runQuickImport();
      if (!saved || saved.length === 0) {
        showToast({
          type: "error",
          message:
            "AI saved your profile details, but could not find structured career items. Try pasting more details.",
        });
        return;
      }
      showToast({
        type: "success",
        message: `Saved ${saved.length} career item(s) to your Master Bank.`,
      });
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 422) {
        setError422(err.message);
      } else {
        showToast({
          type: "error",
          message:
            err instanceof Error ? err.message : "Could not import resume.",
        });
      }
    } finally {
      setSavingImportOnly(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (bankItems.length === 0 && !hasPendingResumeInput) {
      showToast({
        type: "error",
        message:
          "Paste your resume or upload a .pdf / .docx file above before tailoring.",
      });
      return;
    }

    if (hasPendingResumeInput && !validatePendingResume()) {
      return;
    }

    if (jobDescription.trim().length < 40) {
      showToast({
        type: "error",
        message: "Paste at least 40 characters of the Job Description.",
      });
      return;
    }

    setError422(null);
    setProgressStep(0);
    setIsOneShotRun(hasPendingResumeInput);
    setSubmitting(true);

    try {
      let availableCount = bankItems.length;

      if (hasPendingResumeInput) {
        try {
          const saved = await runQuickImport();
          const importedCount = saved?.length ?? 0;
          availableCount += importedCount;
          if (availableCount === 0) {
            showToast({
              type: "error",
              message:
                "Could not extract career entries from this resume. Paste more detail or add items in Master Bank.",
            });
            setSubmitting(false);
            return;
          }
          setProgressStep(1);
        } catch (err) {
          if (err instanceof ApiClientError && err.status === 422) {
            setError422(err.message);
          } else {
            showToast({
              type: "error",
              message:
                err instanceof Error ? err.message : "Could not parse resume.",
            });
          }
          setSubmitting(false);
          return;
        }
      }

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
        message: `Tailored draft created via ${res.provider_used}. Opening Studio...`,
      });
      router.push(`/resumes/${res.resume.id}`);
    } catch {
      setSubmitting(false);
    }
  };

  const activeSteps = isOneShotRun ? ONE_SHOT_STEPS : TAILOR_ONLY_STEPS;
  const submitDisabled =
    submitting ||
    savingImportOnly ||
    loadingBank ||
    (bankItems.length === 0 && !hasPendingResumeInput);

  return (
    <AppShell
      title="Tailor Resume to Job Description"
      subtitle="Generate a grounded 1-page A4 resume tailored to a target role — or paste your resume + JD in one shot."
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form Column */}
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-2xl border border-border bg-surface p-6 shadow-2xs lg:col-span-8"
        >
          {/* Inline Quick Resume Import Section */}
          {loadingBank ? null : isEmptyBank ? (
            <div className="space-y-4 rounded-2xl border border-accent/30 bg-accent-soft/25 p-5">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-accent">
                    One-Shot Ready • Step 1
                  </span>
                  <h2 className="font-display text-base font-bold text-ink">
                    Quick Resume Import (Paste or Upload)
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Fill this once alongside the Job Description below, then
                    click <strong className="text-ink">Import &amp; Tailor Resume</strong>{" "}
                    for instant 1-click results.
                  </p>
                </div>
              </div>

              <ResumeSourceInput
                mode={resumeMode}
                onModeChange={setResumeMode}
                rawText={rawResumeText}
                onRawTextChange={setRawResumeText}
                selectedFile={selectedFile}
                onFileSelect={setSelectedFile}
                disabled={submitting || savingImportOnly}
                error422={error422}
                onClearError422={() => setError422(null)}
                rows={6}
              />

              {hasPendingResumeInput ? (
                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-[11px] text-ink-muted">
                    Ready — fill the target job below for 1-click import &amp;
                    tailor, or save your bank now:
                  </span>
                  <button
                    type="button"
                    disabled={submitting || savingImportOnly}
                    onClick={handleSaveImportOnly}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-accent/40 bg-surface px-3 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent-soft disabled:opacity-50"
                  >
                    {savingImportOnly ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <FileUp className="h-3.5 w-3.5" />
                    )}
                    Save to Master Bank Only
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-canvas/60">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <div className="flex items-center gap-2 text-xs">
                  <Database className="h-3.5 w-3.5 text-accent" />
                  <span className="font-semibold text-ink">
                    {bankItems.length} Master Bank item(s) active
                  </span>
                  {hasPendingResumeInput ? (
                    <span className="rounded-full bg-accent-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-accent">
                      + New resume queued
                    </span>
                  ) : null}
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setImportPanelOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent disabled:opacity-50"
                >
                  <FileUp className="h-3.5 w-3.5 text-accent" />
                  <span>Update / Import Resume</span>
                  {showImportInputs ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>

              {showImportInputs ? (
                <div className="space-y-3 border-t border-border bg-surface p-4">
                  <ResumeSourceInput
                    mode={resumeMode}
                    onModeChange={setResumeMode}
                    rawText={rawResumeText}
                    onRawTextChange={setRawResumeText}
                    selectedFile={selectedFile}
                    onFileSelect={setSelectedFile}
                    disabled={submitting || savingImportOnly}
                    error422={error422}
                    onClearError422={() => setError422(null)}
                    recommendedPasteBadge={false}
                    rows={6}
                  />
                  {hasPendingResumeInput ? (
                    <div className="flex items-center justify-end">
                      <button
                        type="button"
                        disabled={submitting || savingImportOnly}
                        onClick={handleSaveImportOnly}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-accent/40 bg-accent-soft/50 px-3 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent-soft disabled:opacity-50"
                      >
                        {savingImportOnly ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <FileUp className="h-3.5 w-3.5" />
                        )}
                        Import into Master Bank Now
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          )}

          {/* Target Company & Role */}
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
              rows={9}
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
              {activeSteps.map((stepText, idx) => {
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

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={submitDisabled}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {submitting
                ? isOneShotRun
                  ? "Importing & Tailoring..."
                  : "Tailoring Resume..."
                : hasPendingResumeInput
                  ? "Import & Tailor Resume"
                  : "Tailor Resume & Open Studio"}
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
              <div className="space-y-3">
                <div className="rounded-xl border border-accent/30 bg-accent-soft/40 p-3.5 text-xs text-ink">
                  <p className="font-semibold text-ink">
                    One-Shot Mode Active
                  </p>
                  <p className="mt-1 leading-relaxed text-ink-muted">
                    No Master Bank items saved yet? Simply paste your resume or
                    drop a <span className="font-mono text-ink">.pdf</span> /{" "}
                    <span className="font-mono text-ink">.docx</span> file on the
                    left alongside the Job Description. AI will save your Master
                    Bank and tailor your resume in a single click.
                  </p>
                </div>
                <Link
                  href="/master-bank"
                  className="inline-flex text-xs font-semibold text-accent hover:underline"
                >
                  Or manage Master Bank manually →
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
