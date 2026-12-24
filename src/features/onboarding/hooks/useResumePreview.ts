"use client";

import { useDeferredValue, useMemo } from "react";
import type { OnboardingDraftState } from "../schemas/onboardingSchema";
import { draftToResumeContent } from "../services/onboardingMapper";

/**
 * Computes live A4 resume content strictly from local client draft state
 * (zero network requests) using `useDeferredValue` so typing stays responsive.
 */
export function useResumePreview(draft: OnboardingDraftState) {
  const deferredDraft = useDeferredValue(draft);

  const previewContent = useMemo(
    () => draftToResumeContent(deferredDraft),
    [deferredDraft]
  );

  const isPreviewPending = deferredDraft !== draft;

  return {
    previewContent,
    isPreviewPending,
  };
}
