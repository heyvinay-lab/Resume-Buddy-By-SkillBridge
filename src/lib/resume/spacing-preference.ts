import type { SpacingMode, TailoredResume } from "@/types/resume";

const AUTO_KEY_PREFIX = "rb_auto_spacing_";
const MANUAL_KEY_PREFIX = "rb_manual_spacing_";

function isManualMode(raw: string | null): raw is Exclude<SpacingMode, "auto"> {
  return raw === "compact" || raw === "standard" || raw === "relaxed";
}

/**
 * Marks Auto Fit as the user's intended mode for a resume when the database
 * constraint still falls back to `"standard"` prior to applying migration `002`.
 */
export function recordAutoSpacingPreference(resumeId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${AUTO_KEY_PREFIX}${resumeId}`, "1");
    window.localStorage.removeItem(`${MANUAL_KEY_PREFIX}${resumeId}`);
  } catch {
    // Ignore storage failures
  }
}

/**
 * Records an explicit Studio density choice (`compact`, `standard`, `relaxed`,
 * or `auto`) so Dashboard thumbnails and Studio always stay in sync.
 */
export function recordManualSpacingPreference(
  resumeId: string,
  spacingMode: SpacingMode
): void {
  if (typeof window === "undefined") return;
  if (spacingMode === "auto") {
    recordAutoSpacingPreference(resumeId);
    return;
  }
  try {
    window.localStorage.removeItem(`${AUTO_KEY_PREFIX}${resumeId}`);
    window.localStorage.setItem(`${MANUAL_KEY_PREFIX}${resumeId}`, spacingMode);
  } catch {
    // Ignore storage failures
  }
}

/**
 * Resolves the effective spacing mode for both Studio and Dashboard thumbnails:
 * - Honors explicit `"auto"`, `"compact"`, or `"relaxed"` DB values.
 * - Honors an explicit manual `"standard"` override recorded in Studio.
 * - Treats pre-migration DB `"standard"` fallback rows with no manual override
 *   as `"auto"` so shorter resumes fill the A4 sheet consistently everywhere.
 */
export function resolveEffectiveSpacing(resume: TailoredResume): TailoredResume {
  if (resume.revision !== undefined) return resume;
  if (resume.spacing_mode === "auto") {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(`${AUTO_KEY_PREFIX}${resume.id}`);
        window.localStorage.removeItem(`${MANUAL_KEY_PREFIX}${resume.id}`);
      } catch {
        // Ignore storage failures
      }
    }
    return resume;
  }

  if (typeof window !== "undefined") {
    try {
      const manual = window.localStorage.getItem(
        `${MANUAL_KEY_PREFIX}${resume.id}`
      );
      if (isManualMode(manual)) {
        return resume.spacing_mode === manual
          ? resume
          : { ...resume, spacing_mode: manual };
      }

      if (window.localStorage.getItem(`${AUTO_KEY_PREFIX}${resume.id}`) === "1") {
        return { ...resume, spacing_mode: "auto" };
      }
    } catch {
      // Ignore storage failures
    }
  }

  if (resume.spacing_mode === "standard") {
    return { ...resume, spacing_mode: "auto" };
  }

  return resume;
}
