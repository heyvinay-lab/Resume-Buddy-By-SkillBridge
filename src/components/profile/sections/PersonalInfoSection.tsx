"use client";

import { RotateCcw, Save } from "lucide-react";
import { ProfileSectionHeader } from "../ProfileSectionHeader";
import { validatePhoneField, type ProfileDraft } from "../profile-sections";

interface PersonalInfoSectionProps {
  draft: ProfileDraft;
  onChange: (updater: (prev: ProfileDraft) => ProfileDraft) => void;
  emailError: string | null;
  phoneError?: string | null;
  isDirty: boolean;
  isSaving: boolean;
  onSaveNow: () => void;
  onReset: () => void;
}

const inputBaseClass =
  "h-11 w-full rounded-[10px] border border-border bg-surface px-3.5 text-[15px] text-ink placeholder:text-ink-muted/60 transition focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/20 dark:border-white/[0.1] dark:bg-[#0B0B0F] dark:focus-visible:border-emerald-400";

const labelBaseClass = "mb-1.5 block text-sm font-medium text-ink";

export function PersonalInfoSection({
  draft,
  onChange,
  emailError,
  phoneError,
  isDirty,
  isSaving,
  onSaveNow,
  onReset,
}: PersonalInfoSectionProps) {
  const resolvedPhoneError =
    phoneError !== undefined ? phoneError : validatePhoneField(draft.phone);
  return (
    <section
      aria-labelledby="section-personal-heading"
      className="rounded-2xl border border-border/80 bg-surface p-5 shadow-2xs sm:p-6 dark:border-white/[0.08]"
    >
      <ProfileSectionHeader
        headingId="section-personal-heading"
        title="Personal Information"
      />

      <div className="grid max-w-3xl grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
        <div>
          <label htmlFor="profile-full-name" className={labelBaseClass}>
            Full Name
          </label>
          <input
            id="profile-full-name"
            name="full_name"
            type="text"
            autoComplete="name"
            maxLength={160}
            value={draft.full_name}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, full_name: e.target.value }))
            }
            placeholder="Alex Morgan"
            className={inputBaseClass}
          />
        </div>

        <div>
          <label htmlFor="profile-location" className={labelBaseClass}>
            Location
          </label>
          <input
            id="profile-location"
            name="location"
            type="text"
            autoComplete="address-level2"
            maxLength={160}
            value={draft.location}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, location: e.target.value }))
            }
            placeholder="City, Country"
            className={inputBaseClass}
          />
        </div>

        <div>
          <label htmlFor="profile-email" className={labelBaseClass}>
            Email Address
          </label>
          <input
            id="profile-email"
            name="email"
            type="email"
            autoComplete="email"
            spellCheck={false}
            maxLength={200}
            value={draft.email}
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? "profile-email-error" : undefined}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, email: e.target.value }))
            }
            placeholder="you@example.com"
            className={`${inputBaseClass} ${
              emailError
                ? "border-rose-400 focus-visible:border-rose-500 focus-visible:ring-rose-500/20"
                : ""
            }`}
          />
          {emailError ? (
            <p
              id="profile-email-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              {emailError}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="profile-phone" className={labelBaseClass}>
            Phone Number
          </label>
          <input
            id="profile-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={40}
            value={draft.phone}
            aria-invalid={Boolean(resolvedPhoneError)}
            aria-describedby={resolvedPhoneError ? "profile-phone-error" : undefined}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, phone: e.target.value }))
            }
            placeholder="+1 202-555-0142"
            className={`${inputBaseClass} ${
              resolvedPhoneError ? "border-rose-400 focus-visible:border-rose-500" : ""
            }`}
          />
          {resolvedPhoneError ? (
            <p
              id="profile-phone-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              {resolvedPhoneError}
            </p>
          ) : null}
        </div>
      </div>

      {isDirty ? (
        <div className="mt-5 flex max-w-3xl flex-wrap items-center justify-end gap-2.5 border-t border-border/80 pt-4 dark:border-white/[0.08]">
          <button
            type="button"
            disabled={isSaving}
            onClick={onReset}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-ink-muted transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:border-white/[0.1]"
          >
            <RotateCcw aria-hidden="true" className="size-3.5" />
            <span>Revert</span>
          </button>
          <button
            type="button"
            disabled={isSaving || Boolean(emailError) || Boolean(resolvedPhoneError)}
            onClick={onSaveNow}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-ink transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-55"
          >
            <Save aria-hidden="true" className="size-3.5" />
            <span>{isSaving ? "Saving…" : "Save Details"}</span>
          </button>
        </div>
      ) : null}
    </section>
  );
}
