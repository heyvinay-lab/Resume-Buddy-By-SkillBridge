import type { PostgrestError } from "@supabase/supabase-js";
import { DEFAULT_RESUME_LAYOUT, fitModeFromSpacing } from "@/lib/resume/document";
import type { SpacingMode, TailoredResumeContent } from "@/types/resume";

/**
 * Stamps `tailored_content.layout.fit_mode` inside JSONB so Smart Auto Fit and
 * Compact Fit survive DB column fallback cleanly on pre-migration schemas.
 */
export function syncContentFitMode(
  content: TailoredResumeContent,
  spacingMode: SpacingMode
): TailoredResumeContent {
  const nextFitMode = fitModeFromSpacing(spacingMode);
  const currentLayout = content.layout ?? DEFAULT_RESUME_LAYOUT;
  if (currentLayout.fit_mode === nextFitMode) return content;
  return {
    ...content,
    layout: {
      ...currentLayout,
      fit_mode: nextFitMode,
    },
  };
}

function isSpacingCheckViolation(error: PostgrestError | null): boolean {
  if (!error) return false;
  if (error.code === "23514" && /spacing_mode/i.test(error.message)) {
    return true;
  }
  return (
    /tailored_resumes_spacing_mode_check/i.test(error.message) ||
    (/check constraint/i.test(error.message) &&
      /spacing_mode/i.test(error.message))
  );
}

/**
 * Executes a Supabase mutation using the requested `spacingMode`, and falls
 * back to `"standard"` when `"auto"` is rejected because `002_auto_spacing_mode.sql`
 * has not been applied on the database yet.
 */
export async function withSpacingModeFallback<T>(
  requestedMode: SpacingMode | undefined,
  mutate: (
    effectiveMode: SpacingMode | undefined
  ) => Promise<{ data: T | null; error: PostgrestError | null }>
): Promise<{ data: T | null; error: PostgrestError | null; fellBack: boolean }> {
  const firstAttempt = await mutate(requestedMode);
  if (
    firstAttempt.error &&
    requestedMode === "auto" &&
    isSpacingCheckViolation(firstAttempt.error)
  ) {
    const fallbackAttempt = await mutate("standard");
    return {
      ...fallbackAttempt,
      fellBack: !fallbackAttempt.error,
    };
  }
  return {
    ...firstAttempt,
    fellBack: false,
  };
}
