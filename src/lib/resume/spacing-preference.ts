import { resolveActiveTemplateId } from "@/components/templates/registry";
import {
  DEFAULT_RESUME_LAYOUT,
  fitModeFromSpacing,
  resetFormattingLayout,
} from "@/lib/resume/document";
import type {
  ResumeLayout,
  ResumeTemplateId,
  SpacingMode,
  TailoredResume,
  TailoredResumeContent,
} from "@/types/resume";

const AUTO_KEY_PREFIX = "rb_auto_spacing_";
const MANUAL_KEY_PREFIX = "rb_manual_spacing_";

function isManualMode(raw: string | null): raw is Exclude<SpacingMode, "auto"> {
  return raw === "compact" || raw === "standard" || raw === "relaxed";
}

/**
 * Resolves the effective spacing mode using embedded JSONB `layout.fit_mode`
 * when Postgres fell back to `"standard"` on pre-migration `002` schemas.
 */
export function resolveEffectiveSpacingMode(
  spacingMode: SpacingMode,
  layout?: ResumeLayout
): SpacingMode {
  if (spacingMode === "standard") {
    if (layout?.fit_mode === "manual") return "standard";
    if (layout?.fit_mode === "compact") return "compact";
    return "auto";
  }
  return spacingMode;
}

export function buildSpacingModePatch(
  draft: Pick<TailoredResume, "id" | "tailored_content">,
  mode: SpacingMode
): Pick<TailoredResume, "spacing_mode" | "tailored_content"> {
  recordManualSpacingPreference(draft.id, mode);
  const currentLayout = draft.tailored_content.layout ?? DEFAULT_RESUME_LAYOUT;
  return {
    spacing_mode: mode,
    tailored_content: {
      ...draft.tailored_content,
      layout: {
        ...currentLayout,
        fit_mode: fitModeFromSpacing(mode),
      },
    },
  };
}

export function buildResetFormattingPatch(
  draft: Pick<TailoredResume, "id" | "tailored_content">
): Pick<TailoredResume, "spacing_mode" | "tailored_content"> {
  recordAutoSpacingPreference(draft.id);
  return {
    spacing_mode: "auto",
    tailored_content: {
      ...draft.tailored_content,
      layout: resetFormattingLayout(draft.tailored_content.layout),
    },
  };
}

export function buildLayoutCustomizationPatch(
  draft: Pick<TailoredResume, "id" | "spacing_mode" | "tailored_content">,
  patch: Partial<ResumeLayout>,
  promoteToManual = false
): Partial<Pick<TailoredResume, "spacing_mode" | "tailored_content">> {
  const currentLayout = draft.tailored_content.layout ?? DEFAULT_RESUME_LAYOUT;
  const shouldPromote =
    promoteToManual &&
    draft.spacing_mode !== "standard" &&
    draft.spacing_mode !== "relaxed";
  if (shouldPromote) {
    recordManualSpacingPreference(draft.id, "standard");
  }
  return {
    ...(shouldPromote ? { spacing_mode: "standard" as SpacingMode } : {}),
    tailored_content: {
      ...draft.tailored_content,
      layout: {
        ...currentLayout,
        ...patch,
        ...(promoteToManual ? { fit_mode: "manual" as const } : {}),
      },
    },
  };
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
export function resolveEffectiveSpacing<
  T extends {
    id: string;
    template_id: ResumeTemplateId;
    spacing_mode: SpacingMode;
    tailored_content?: TailoredResumeContent;
  },
>(resume: T): T {
  const normalizedTemplate = resolveActiveTemplateId(resume.template_id);
  const withTemplate: T =
    resume.template_id === normalizedTemplate
      ? resume
      : { ...resume, template_id: normalizedTemplate };

  const fitMode = withTemplate.tailored_content?.layout?.fit_mode;
  if (withTemplate.spacing_mode === "standard" && fitMode) {
    if (fitMode === "smart") {
      if (typeof window !== "undefined") {
        try {
          window.localStorage.removeItem(`${AUTO_KEY_PREFIX}${withTemplate.id}`);
          window.localStorage.removeItem(`${MANUAL_KEY_PREFIX}${withTemplate.id}`);
        } catch {
          // Ignore storage failures
        }
      }
      return { ...withTemplate, spacing_mode: "auto" };
    }
    if (fitMode === "compact") return { ...withTemplate, spacing_mode: "compact" };
    if (fitMode === "manual") return withTemplate;
  }

  if (withTemplate.spacing_mode === "auto") {
    return withTemplate;
  }

  if (typeof window !== "undefined") {
    try {
      const manual = window.localStorage.getItem(
        `${MANUAL_KEY_PREFIX}${withTemplate.id}`
      );
      if (isManualMode(manual)) {
        return withTemplate.spacing_mode === manual
          ? withTemplate
          : { ...withTemplate, spacing_mode: manual };
      }

      if (window.localStorage.getItem(`${AUTO_KEY_PREFIX}${withTemplate.id}`) === "1") {
        return { ...withTemplate, spacing_mode: "auto" };
      }
    } catch {
      // Ignore storage failures
    }
  }

  if (withTemplate.spacing_mode === "standard") {
    return { ...withTemplate, spacing_mode: "auto" };
  }

  return withTemplate;
}
