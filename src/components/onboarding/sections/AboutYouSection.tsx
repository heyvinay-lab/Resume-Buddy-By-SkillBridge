"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { searchCareerRoles } from "@/features/onboarding/data/careerRoles";
import {
  CAREER_STAGES,
  ONBOARDING_GOALS,
  type CareerStageId,
  type OnboardingGoalId,
} from "@/features/onboarding/data/careerStages";
import type { OnboardingDraftState } from "@/features/onboarding/schemas/onboardingSchema";
import { validateContactFields } from "@/features/onboarding/services/onboardingValidation";

interface AboutYouSectionProps {
  draft: OnboardingDraftState;
  autofilledFromAccount?: boolean;
  onPatchPersonal: (patch: Partial<OnboardingDraftState["personalInformation"]>) => void;
  onPatchDraft: (patch: Partial<OnboardingDraftState>) => void;
}

const INPUT_CLASS =
  "min-h-[46px] sm:min-h-[48px] w-full rounded-[12px] border border-border bg-canvas px-3.5 py-2.5 text-base sm:text-[15px] text-ink placeholder:text-ink-muted/65 transition focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:border-white/[0.12] dark:bg-[#0B0B0F]";

export function AboutYouSection({
  draft,
  autofilledFromAccount = false,
  onPatchPersonal,
  onPatchDraft,
}: AboutYouSectionProps) {
  const [roleFocused, setRoleFocused] = useState(false);

  const contactErrors = useMemo(
    () => validateContactFields(draft.personalInformation),
    [draft.personalInformation]
  );

  const roleSuggestions = useMemo(
    () => searchCareerRoles(draft.targetRole, 6),
    [draft.targetRole]
  );

  const p = draft.personalInformation;

  return (
    <div className="space-y-5">
      {/* Core Contact Fields (2-column desktop, single-column mobile) */}
      <div className="grid gap-3.5 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="onb-full-name" className="block text-[13px] font-semibold text-ink">
            Full name <span className="text-red-600 dark:text-red-400">*</span>
          </label>
          <input
            id="onb-full-name"
            type="text"
            autoComplete="name"
            placeholder="e.g., Aarav Sharma"
            value={p.full_name}
            aria-invalid={Boolean(contactErrors.full_name)}
            aria-describedby={contactErrors.full_name ? "onb-full-name-error" : undefined}
            onChange={(e) => onPatchPersonal({ full_name: e.target.value })}
            className={INPUT_CLASS}
          />
          {contactErrors.full_name ? (
            <p id="onb-full-name-error" role="alert" className="text-xs text-red-600 dark:text-red-400">
              {contactErrors.full_name}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="onb-email" className="block text-[13px] font-semibold text-ink">
            Email address
          </label>
          <input
            id="onb-email"
            type="email"
            autoComplete="email"
            placeholder="e.g., aarav@example.com"
            value={p.email}
            aria-invalid={Boolean(contactErrors.email)}
            aria-describedby={contactErrors.email ? "onb-email-error" : undefined}
            onChange={(e) => onPatchPersonal({ email: e.target.value })}
            className={INPUT_CLASS}
          />
          {contactErrors.email ? (
            <p id="onb-email-error" role="alert" className="text-xs text-red-600 dark:text-red-400">
              {contactErrors.email}
            </p>
          ) : autofilledFromAccount ? (
            <p className="text-[11px] text-ink-muted">
              Changes only your resume contact info.
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="onb-phone" className="block text-[13px] font-semibold text-ink">
            Phone number <span className="font-normal text-ink-muted">(optional)</span>
          </label>
          <input
            id="onb-phone"
            type="tel"
            autoComplete="tel"
            placeholder="e.g., +91 98765 43210"
            value={p.phone}
            aria-invalid={Boolean(contactErrors.phone)}
            aria-describedby={contactErrors.phone ? "onb-phone-error" : undefined}
            onChange={(e) => onPatchPersonal({ phone: e.target.value })}
            className={INPUT_CLASS}
          />
          {contactErrors.phone ? (
            <p id="onb-phone-error" role="alert" className="text-xs text-red-600 dark:text-red-400">
              {contactErrors.phone}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="onb-location" className="block text-[13px] font-semibold text-ink">
            Location <span className="font-normal text-ink-muted">(optional)</span>
          </label>
          <input
            id="onb-location"
            type="text"
            autoComplete="address-level2"
            placeholder="e.g., Bengaluru, India"
            value={p.location}
            onChange={(e) => onPatchPersonal({ location: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      {/* Career Stage (compact selection chips) */}
      <fieldset className="space-y-2">
        <legend className="text-[13px] font-semibold text-ink">Career stage</legend>
        <div className="flex flex-wrap gap-2">
          {CAREER_STAGES.map((stage) => {
            const active = draft.careerStage === stage.id;
            return (
              <button
                key={stage.id}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  onPatchDraft({ careerStage: stage.id as CareerStageId })
                }
                className={`inline-flex min-h-11 items-center rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
                  active
                    ? "border-accent bg-accent-soft text-accent dark:border-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-200"
                    : "border-border bg-canvas/70 text-ink hover:border-accent/45 dark:border-white/[0.12] dark:bg-[#0B0B0F]"
                }`}
              >
                {stage.shortLabel}
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* Searchable Target Role */}
      <div className="space-y-2">
        <label htmlFor="onb-target-role" className="block text-[13px] font-semibold text-ink">
          Target role <span className="font-normal text-ink-muted">(optional)</span>
        </label>
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
          />
          <input
            id="onb-target-role"
            type="text"
            placeholder="Search or type a role (e.g., Frontend Developer)"
            value={draft.targetRole}
            onFocus={() => setRoleFocused(true)}
            onBlur={() => setTimeout(() => setRoleFocused(false), 160)}
            onChange={(e) => onPatchDraft({ targetRole: e.target.value })}
            className={`${INPUT_CLASS} pl-10`}
          />
        </div>

        {(roleFocused || !draft.targetRole.trim()) && roleSuggestions.length > 0 ? (
          <div className="flex flex-wrap gap-1.5 pt-0.5" role="listbox" aria-label="Suggested roles">
            {roleSuggestions.map((role) => (
              <button
                key={role.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onPatchDraft({ targetRole: role.title })}
                className="inline-flex min-h-9 items-center rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-ink transition hover:border-accent/45 hover:text-accent dark:border-white/[0.12] dark:bg-elevated dark:hover:text-emerald-300"
              >
                {role.title}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Professional Goal */}
      <fieldset className="space-y-2">
        <legend className="text-[13px] font-semibold text-ink">
          Professional goal <span className="font-normal text-ink-muted">(optional)</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {ONBOARDING_GOALS.map((goal) => {
            const active = draft.goal === goal.id;
            return (
              <button
                key={goal.id}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  onPatchDraft({
                    goal: active ? null : (goal.id as OnboardingGoalId),
                  })
                }
                className={`inline-flex min-h-11 items-center rounded-full border px-3.5 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
                  active
                    ? "border-accent bg-accent-soft text-accent dark:border-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-200"
                    : "border-border bg-surface text-ink-muted hover:text-ink dark:border-white/[0.12] dark:bg-elevated"
                }`}
              >
                {goal.label}
              </button>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}
