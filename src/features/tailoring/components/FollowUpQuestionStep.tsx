"use client";

import { CheckCircle2, HelpCircle, LockKeyhole, Sparkles } from "lucide-react";
import type {
  FollowUpAnswer,
  FollowUpQuestion,
} from "@/features/tailoring/schemas";
import { inputClass } from "@/components/resumes/ResumeFields";

interface FollowUpQuestionStepProps {
  questions: FollowUpQuestion[];
  answers: FollowUpAnswer[];
  onAnswersChange: (next: FollowUpAnswer[]) => void;
  saveToCareerProfile: boolean;
  onSaveToCareerProfileChange: (next: boolean) => void;
  onGenerate: () => void;
  onBack: () => void;
  busy: boolean;
}

export function FollowUpQuestionStep({
  questions,
  answers,
  onAnswersChange,
  saveToCareerProfile,
  onSaveToCareerProfileChange,
  onGenerate,
  onBack,
  busy,
}: FollowUpQuestionStepProps) {
  const getAnswer = (q: FollowUpQuestion): FollowUpAnswer =>
    answers.find((a) => a.questionId === q.id) ?? {
      questionId: q.id,
      requirementId: q.requirementId,
      prompt: q.prompt,
      status: "skipped",
    };

  const upsertAnswer = (q: FollowUpQuestion, patch: Partial<FollowUpAnswer>) => {
    const existing = answers.find((a) => a.questionId === q.id);
    const merged: FollowUpAnswer = {
      questionId: q.id,
      requirementId: q.requirementId,
      prompt: q.prompt,
      status: existing?.status ?? "answered",
      ...existing,
      ...patch,
    };
    const next = existing
      ? answers.map((a) => (a.questionId === q.id ? merged : a))
      : [...answers, merged];
    onAnswersChange(next);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="rounded-3xl border border-border bg-surface p-5 shadow-2xs sm:p-6 dark:border-white/[0.08] dark:bg-[#14141B]">
        <div className="flex items-start gap-3">
          <HelpCircle
            aria-hidden="true"
            className="mt-0.5 h-5 w-5 shrink-0 text-accent dark:text-emerald-300"
          />
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-ink">
              Clarify missing or unverified requirements
            </h2>
            <p className="text-sm text-ink-muted">
              Only confirm facts that are genuinely true for your history. Skip any item you do not have — Resume Buddy will never invent metrics or unverified roles.
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-4">
          {questions.map((q) => {
            const ans = getAnswer(q);
            const answeredYes = ans.status === "answered" && ans.yesNo === true;
            const answeredNo = ans.status === "answered" && ans.yesNo === false;

            return (
              <div
                key={q.id}
                className="space-y-3 rounded-2xl border border-border/80 bg-canvas/55 p-4 dark:border-white/[0.08] dark:bg-[#0B0B0F]/65"
              >
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-ink">{q.prompt}</p>
                  {q.hint ? (
                    <p className="text-xs text-ink-muted">{q.hint}</p>
                  ) : null}
                </div>

                {q.inputType === "yes_no" ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      aria-pressed={answeredYes}
                      onClick={() =>
                        upsertAnswer(q, { status: "answered", yesNo: true })
                      }
                      className={`inline-flex min-h-10 items-center rounded-xl border px-3.5 text-xs font-semibold transition ${
                        answeredYes
                          ? "border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200"
                          : "border-border bg-surface text-ink hover:border-accent/50 dark:border-white/10"
                      }`}
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      aria-pressed={answeredNo}
                      onClick={() =>
                        upsertAnswer(q, {
                          status: "answered",
                          yesNo: false,
                          followUpDetails: undefined,
                        })
                      }
                      className={`inline-flex min-h-10 items-center rounded-xl border px-3.5 text-xs font-semibold transition ${
                        answeredNo
                          ? "border-rose-400 bg-rose-50 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200"
                          : "border-border bg-surface text-ink hover:border-rose-300 dark:border-white/10"
                      }`}
                    >
                      No
                    </button>
                    {q.allowSkip ? (
                      <button
                        type="button"
                        disabled={busy}
                        aria-pressed={ans.status === "skipped"}
                        onClick={() =>
                          upsertAnswer(q, {
                            status: "skipped",
                            yesNo: undefined,
                            followUpDetails: undefined,
                          })
                        }
                        className={`inline-flex min-h-10 items-center rounded-xl border px-3 text-xs font-semibold transition ${
                          ans.status === "skipped"
                            ? "border-accent bg-accent-soft text-accent dark:border-emerald-400/40 dark:text-emerald-300"
                            : "border-border bg-surface text-ink-muted hover:text-ink dark:border-white/10"
                        }`}
                      >
                        Skip
                      </button>
                    ) : null}
                    {q.allowNotApplicable ? (
                      <button
                        type="button"
                        disabled={busy}
                        aria-pressed={ans.status === "not_applicable"}
                        onClick={() =>
                          upsertAnswer(q, {
                            status: "not_applicable",
                            yesNo: undefined,
                            followUpDetails: undefined,
                          })
                        }
                        className={`inline-flex min-h-10 items-center rounded-xl border px-3 text-xs font-semibold transition ${
                          ans.status === "not_applicable"
                            ? "border-accent bg-accent-soft text-accent dark:border-emerald-400/40 dark:text-emerald-300"
                            : "border-border bg-surface text-ink-muted hover:text-ink dark:border-white/10"
                        }`}
                      >
                        Not applicable
                      </button>
                    ) : null}
                  </div>
                ) : q.inputType === "single_select" && q.options ? (
                  <div className="flex flex-wrap gap-2">
                    {q.options.map((option) => {
                      const active =
                        ans.status === "answered" && ans.textValue === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          disabled={busy}
                          aria-pressed={active}
                          onClick={() =>
                            upsertAnswer(q, { status: "answered", textValue: option })
                          }
                          className={`inline-flex min-h-10 items-center rounded-xl border px-3 text-xs font-semibold transition ${
                            active
                              ? "border-accent bg-accent-soft text-accent dark:border-emerald-400/45 dark:text-emerald-300"
                              : "border-border bg-surface text-ink-muted hover:text-ink dark:border-white/10"
                          }`}
                        >
                          {option}
                        </button>
                      );
                    })}
                    {q.allowSkip ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          upsertAnswer(q, { status: "skipped", textValue: undefined })
                        }
                        className="inline-flex min-h-10 items-center rounded-xl border border-border px-3 text-xs font-semibold text-ink-muted hover:text-ink dark:border-white/10"
                      >
                        Skip
                      </button>
                    ) : null}
                  </div>
                ) : q.inputType === "multi_select" && q.options ? (
                  <div className="flex flex-wrap gap-2">
                    {q.options.map((option) => {
                      const selected = ans.selectedOptions ?? [];
                      const active = selected.includes(option);
                      return (
                        <button
                          key={option}
                          type="button"
                          disabled={busy}
                          aria-pressed={active}
                          onClick={() => {
                            const nextOpts = active
                              ? selected.filter((o) => o !== option)
                              : [...selected, option];
                            upsertAnswer(q, {
                              status: nextOpts.length > 0 ? "answered" : "skipped",
                              selectedOptions: nextOpts,
                            });
                          }}
                          className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                            active
                              ? "border-accent bg-accent-soft text-accent dark:border-emerald-400/45 dark:text-emerald-300"
                              : "border-border bg-surface text-ink-muted hover:text-ink dark:border-white/10"
                          }`}
                        >
                          {active ? (
                            <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                          ) : null}
                          <span>{option}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                {/* Conditional Follow-ups revealed ONLY if Yes is selected */}
                {answeredYes && q.followUpsWhenYes && q.followUpsWhenYes.length > 0 ? (
                  <div className="grid gap-3 rounded-xl border border-emerald-200/80 bg-surface p-3.5 sm:grid-cols-2 dark:border-emerald-500/25 dark:bg-[#14141B]">
                    {q.followUpsWhenYes.map((sub) => (
                      <label key={sub.id} className="grid gap-1 text-xs font-medium text-ink-muted">
                        <span>{sub.prompt}</span>
                        <input
                          type="text"
                          disabled={busy}
                          maxLength={320}
                          className={inputClass}
                          value={ans.followUpDetails?.[sub.fieldKey] ?? ""}
                          onChange={(e) =>
                            upsertAnswer(q, {
                              status: "answered",
                              yesNo: true,
                              followUpDetails: {
                                ...(ans.followUpDetails ?? {}),
                                [sub.fieldKey]: e.target.value,
                              },
                            })
                          }
                        />
                      </label>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Unchecked-by-default Career Profile Consent Control */}
        <div className="mt-5 rounded-2xl border border-border bg-canvas/65 p-3.5 dark:border-white/[0.08] dark:bg-[#0B0B0F]/60">
          <label className="flex cursor-pointer items-start gap-2.5 text-xs">
            <input
              type="checkbox"
              checked={saveToCareerProfile}
              disabled={busy}
              onChange={(e) => onSaveToCareerProfileChange(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-border accent-[#34D399]"
            />
            <span className="space-y-0.5">
              <span className="flex items-center gap-1.5 font-semibold text-ink">
                <LockKeyhole aria-hidden="true" className="h-3.5 w-3.5 text-accent dark:text-emerald-300" />
                Save confirmed information to my Career Profile
              </span>
              <span className="block text-ink-muted">
                Unchecked by default. Your permanent Career Profile stays untouched unless you explicitly opt in.
              </span>
            </span>
          </label>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={onBack}
            className="inline-flex min-h-11 items-center rounded-xl border border-border bg-surface px-4 text-xs font-semibold text-ink transition hover:border-accent/40 dark:border-white/10 dark:bg-[#1A1A24]"
          >
            Back to analysis
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onGenerate}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#34D399] px-5 text-xs font-semibold text-[#052e16] shadow-xs transition hover:bg-[#10b981] disabled:cursor-not-allowed disabled:opacity-55"
          >
            <Sparkles aria-hidden="true" className="h-4 w-4" />
            <span>{busy ? "Generating tailored preview..." : "Generate tailored resume"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
