"use client";

import { useMemo } from "react";
import { getAdaptiveSectionOrder, type GuidedSectionId } from "../data/sectionRules";
import type { OnboardingDraftState } from "../schemas/onboardingSchema";
import { validateOnboardingReadiness } from "../services/onboardingValidation";

export function useOnboardingProgress(draft: OnboardingDraftState) {
  const sections = useMemo(
    () => getAdaptiveSectionOrder(draft.careerStage),
    [draft.careerStage]
  );

  const readiness = useMemo(() => validateOnboardingReadiness(draft), [draft]);

  const completedSectionIds = useMemo(() => {
    const done = new Set<GuidedSectionId>();
    if (draft.personalInformation.full_name.trim()) done.add("about");
    if (readiness.counts.education > 0) done.add("education");
    if (readiness.counts.skills > 0) done.add("skills");
    if (
      readiness.counts.projects > 0 ||
      readiness.counts.experiences > 0 ||
      draft.experienceSelections.includes("no_experience")
    ) {
      done.add("projects-experience");
    }
    if (
      readiness.counts.certifications > 0 ||
      readiness.counts.achievements > 0 ||
      readiness.counts.languages > 0 ||
      readiness.counts.hasSummary
    ) {
      done.add("additional");
    }
    return done;
  }, [draft, readiness.counts]);

  const currentSectionIndex = useMemo(() => {
    const idx = sections.findIndex((s) => s.id === draft.currentSection);
    return idx >= 0 ? idx : 0;
  }, [sections, draft.currentSection]);

  const currentSectionMeta = sections[currentSectionIndex] ?? sections[0];
  const prevSection = currentSectionIndex > 0 ? sections[currentSectionIndex - 1] : null;
  const nextSection =
    currentSectionIndex < sections.length - 1 ? sections[currentSectionIndex + 1] : null;

  return {
    sections,
    currentSectionIndex,
    currentSectionMeta,
    prevSection,
    nextSection,
    completedSectionIds,
    readiness,
  };
}
