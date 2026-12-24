/**
 * Pure validation helpers for V1 Guided Onboarding.
 * Enforces realistic year bounds, non-converting grading scale checks,
 * contact link validation, and truthful review readiness checks.
 */

import {
  validateDateRange,
  validateEmailField,
  validatePhoneField,
  validateUrlField,
} from "@/components/profile/profile-sections";
import { hasCompletedOnboarding } from "@/lib/resume/base-resume";
import type {
  DraftEducationItem,
  DraftExperienceItem,
  DraftProjectItem,
  GradingScale,
  OnboardingDraftState,
} from "../schemas/onboardingSchema";
import { draftToMasterBankItems } from "./onboardingMapper";

export interface EntryValidationResult {
  isValid: boolean;
  errors: Record<string, string>;
}

export interface OnboardingReadinessSuggestion {
  id: string;
  severity: "action" | "tip";
  section: "about" | "education" | "skills" | "projects-experience" | "additional";
  message: string;
}

export interface OnboardingReadinessReport {
  canSubmit: boolean;
  blockingReasons: string[];
  suggestions: OnboardingReadinessSuggestion[];
  counts: {
    education: number;
    skills: number;
    projects: number;
    experiences: number;
    certifications: number;
    achievements: number;
    languages: number;
    hasSummary: boolean;
  };
}

export function formatSectionCount(
  count: number,
  singular: string,
  plural: string
): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function extractLeadingNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(/%$/i, "").split("/")[0]?.trim() ?? "";
  if (!cleaned) return null;
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function parseYearToken(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const match = /\b(19\d{2}|20\d{2})\b/.exec(trimmed);
  if (!match) return null;
  return Number(match[1]);
}

export function validateGradeForScale(
  scale: GradingScale,
  value: string
): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (scale === "grade") return null;

  const num = extractLeadingNumber(trimmed);
  if (num === null) {
    return "Enter a numeric score (e.g., 8.4 for CGPA or 82 for Percentage).";
  }

  if (num < 0) {
    return "Score cannot be negative.";
  }
  if (scale === "cgpa_10" && num > 10) {
    return "On a 10-point CGPA scale, the score cannot exceed 10.";
  }
  if (scale === "gpa_4" && num > 4) {
    return "On a 4-point GPA scale, the score cannot exceed 4.0.";
  }
  if (scale === "percentage" && num > 100) {
    return "Percentage must be between 0 and 100.";
  }
  return null;
}

export function validateEducationEntry(
  entry: DraftEducationItem
): EntryValidationResult {
  const errors: Record<string, string> = {};
  const hasAnyContent = Boolean(
    entry.degree.trim() ||
      entry.institution.trim() ||
      entry.startYear.trim() ||
      entry.endYear.trim() ||
      entry.gradeValue.trim()
  );

  if (hasAnyContent && !entry.degree.trim() && !entry.institution.trim()) {
    errors.degree = "Add your degree, class, or institution name.";
  }

  const currentYear = new Date().getFullYear();
  const maxAllowedYear = currentYear + 8;

  const startY = entry.startYear.trim() ? parseYearToken(entry.startYear) : null;
  const endY = entry.endYear.trim() ? parseYearToken(entry.endYear) : null;

  if (entry.startYear.trim() && (startY === null || startY < 1950 || startY > maxAllowedYear)) {
    errors.startYear = `Enter a valid year between 1950 and ${maxAllowedYear}.`;
  }

  if (entry.endYear.trim()) {
    if (endY === null || endY < 1950 || endY > maxAllowedYear) {
      errors.endYear = `Enter a valid year between 1950 and ${maxAllowedYear}.`;
    } else if (!entry.isCurrent && endY > currentYear + 1) {
      errors.endYear = "Turn on 'Currently studying' for a future expected graduation year.";
    }
  }

  if (startY !== null && endY !== null && endY < startY) {
    errors.endYear = "End year cannot be earlier than start year.";
  }

  const gradeError = validateGradeForScale(entry.gradeScale, entry.gradeValue);
  if (gradeError) {
    errors.gradeValue = gradeError;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateProjectEntry(entry: DraftProjectItem): EntryValidationResult {
  const errors: Record<string, string> = {};
  const rangeError = validateDateRange(entry.startDate, entry.endDate, entry.isCurrent);
  if (rangeError) errors.endDate = rangeError;

  const liveError = validateUrlField(entry.liveUrl);
  if (liveError) errors.liveUrl = liveError;

  const githubError = validateUrlField(entry.githubUrl);
  if (githubError) errors.githubUrl = githubError;

  return { isValid: Object.keys(errors).length === 0, errors };
}

export function validateExperienceEntry(
  entry: DraftExperienceItem
): EntryValidationResult {
  const errors: Record<string, string> = {};
  const rangeError = validateDateRange(entry.startDate, entry.endDate, entry.isCurrent);
  if (rangeError) errors.endDate = rangeError;
  return { isValid: Object.keys(errors).length === 0, errors };
}

export function validateContactFields(
  personal: OnboardingDraftState["personalInformation"]
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!personal.full_name.trim()) {
    errors.full_name = "Full name is required on your resume.";
  }
  const emailErr = validateEmailField(personal.email);
  if (emailErr) errors.email = emailErr;

  const phoneErr = validatePhoneField(personal.phone);
  if (phoneErr) errors.phone = phoneErr;

  const linkedinErr = validateUrlField(personal.linkedin_url);
  if (linkedinErr) errors.linkedin_url = linkedinErr;

  const githubErr = validateUrlField(personal.github_url);
  if (githubErr) errors.github_url = githubErr;

  const portfolioErr = validateUrlField(personal.portfolio_url);
  if (portfolioErr) errors.portfolio_url = portfolioErr;

  return errors;
}

export function validateOnboardingReadiness(
  draft: OnboardingDraftState
): OnboardingReadinessReport {
  const blockingReasons: string[] = [];
  const suggestions: OnboardingReadinessSuggestion[] = [];

  const contactErrors = validateContactFields(draft.personalInformation);
  for (const message of Object.values(contactErrors)) {
    blockingReasons.push(message);
  }

  for (const edu of draft.education) {
    const res = validateEducationEntry(edu);
    if (!res.isValid) {
      blockingReasons.push(Object.values(res.errors)[0] ?? "Fix education details.");
      break;
    }
  }

  const mappedItems = draftToMasterBankItems(draft);
  const readyByContent = hasCompletedOnboarding(
    { summary: draft.personalInformation.summary },
    mappedItems
  );
  if (!readyByContent) {
    blockingReasons.push(
      "Add at least one section (education, skill, project, experience, or a short summary) to create your resume."
    );
  }

  const activeEducation = draft.education.filter(
    (e) => e.degree.trim() || e.institution.trim()
  );
  const activeProjects = draft.projects.filter((p) => p.title.trim());
  const activeExperiences = draft.experiences.filter(
    (e) => e.role.trim() || e.organization.trim()
  );
  const activeSkills = draft.skills.filter((s) => s.name.trim());
  const activeCerts = draft.additionalItems.filter(
    (a) => a.item_type === "certification" && a.title.trim()
  );
  const activeAchievements = draft.additionalItems.filter(
    (a) => a.item_type === "achievement" && a.title.trim()
  );
  const hasSummary = draft.personalInformation.summary.trim().length > 0;

  if (!draft.personalInformation.email.trim()) {
    suggestions.push({
      id: "missing-email",
      severity: "action",
      section: "about",
      message: "Add a contact email so recruiters or admissions teams can reply.",
    });
  }

  if (activeEducation.length === 0) {
    suggestions.push({
      id: "missing-education",
      severity: "tip",
      section: "education",
      message: "Adding your current degree, diploma, or school builds context cleanly.",
    });
  }

  if (activeSkills.length < 3) {
    suggestions.push({
      id: "few-skills",
      severity: "tip",
      section: "skills",
      message: "Add 3+ skills you have actually practiced so employers can scan your fit quickly.",
    });
  }

  if (activeProjects.length === 0 && activeExperiences.length === 0) {
    suggestions.push({
      id: "add-project",
      severity: "tip",
      section: "projects-experience",
      message:
        "Even without work experience, adding 1 academic or personal project makes your resume stand out.",
    });
  } else {
    const projectWithoutDetails = activeProjects.find(
      (p) =>
        p.bullets.every((b) => !b.trim()) &&
        !p.builtPrompt.trim() &&
        !p.contributionPrompt.trim()
    );
    if (projectWithoutDetails) {
      suggestions.push({
        id: "project-needs-details",
        severity: "tip",
        section: "projects-experience",
        message: `Add 1–2 concrete sentences to "${projectWithoutDetails.title}" describing what you built.`,
      });
    }
  }

  if (!hasSummary && draft.targetRole.trim()) {
    suggestions.push({
      id: "summary-for-role",
      severity: "tip",
      section: "additional",
      message: `Optionally add a 2-sentence summary connecting your background to ${draft.targetRole.trim()}.`,
    });
  }

  return {
    canSubmit: blockingReasons.length === 0,
    blockingReasons,
    suggestions,
    counts: {
      education: activeEducation.length,
      skills: activeSkills.length,
      projects: activeProjects.length,
      experiences: activeExperiences.length,
      certifications: activeCerts.length,
      achievements: activeAchievements.length,
      languages: draft.personalInformation.languages.filter((l) => l.name.trim()).length,
      hasSummary,
    },
  };
}

export interface OnboardingChecklistRow {
  id: "about" | "education" | "skills" | "projects" | "experience" | "additional";
  section: OnboardingReadinessSuggestion["section"];
  label: string;
  statusLabel: string;
  hasData: boolean;
}

export function buildOnboardingChecklist(
  draft: OnboardingDraftState,
  report: OnboardingReadinessReport
): OnboardingChecklistRow[] {
  const additionalCount =
    report.counts.certifications +
    report.counts.achievements +
    report.counts.languages +
    (report.counts.hasSummary ? 1 : 0) +
    draft.additionalItems.filter(
      (a) =>
        (a.item_type === "volunteer" || a.item_type === "publication") &&
        a.title.trim().length > 0
    ).length;

  return [
    {
      id: "about",
      section: "about",
      label: "Personal information",
      statusLabel: draft.personalInformation.full_name.trim() ? "Added" : "Required",
      hasData: Boolean(draft.personalInformation.full_name.trim()),
    },
    {
      id: "education",
      section: "education",
      label: "Education",
      statusLabel:
        report.counts.education > 0
          ? formatSectionCount(report.counts.education, "entry", "entries")
          : "Optional",
      hasData: report.counts.education > 0,
    },
    {
      id: "skills",
      section: "skills",
      label: "Skills",
      statusLabel:
        report.counts.skills > 0 ? `${report.counts.skills} added` : "Optional",
      hasData: report.counts.skills > 0,
    },
    {
      id: "projects",
      section: "projects-experience",
      label: "Projects",
      statusLabel:
        report.counts.projects > 0 ? `${report.counts.projects} added` : "Optional",
      hasData: report.counts.projects > 0,
    },
    {
      id: "experience",
      section: "projects-experience",
      label: "Experience",
      statusLabel:
        report.counts.experiences > 0 ? `${report.counts.experiences} added` : "Optional",
      hasData: report.counts.experiences > 0,
    },
    {
      id: "additional",
      section: "additional",
      label: "Additional details",
      statusLabel: additionalCount > 0 ? `${additionalCount} added` : "Optional",
      hasData: additionalCount > 0,
    },
  ];
}
