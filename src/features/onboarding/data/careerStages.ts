/**
 * Career stage and goal options used to adapt V1 onboarding guidance
 * cleanly without restricting user choices.
 */

export type CareerStageId =
  | "school_student"
  | "college_student"
  | "recent_graduate"
  | "working_professional"
  | "freelancer"
  | "career_switcher";

export type OnboardingGoalId =
  | "internship"
  | "first_job"
  | "job_switch"
  | "college_application"
  | "scholarship";

export interface CareerStageOption {
  id: CareerStageId;
  label: string;
  shortLabel: string;
  description: string;
  suggestedGoals: OnboardingGoalId[];
}

export interface OnboardingGoalOption {
  id: OnboardingGoalId;
  label: string;
}

export const CAREER_STAGES: readonly CareerStageOption[] = [
  {
    id: "school_student",
    label: "School Student (High School / Class XI–XII)",
    shortLabel: "School Student",
    description: "Focus on coursework, school projects, clubs, and awards.",
    suggestedGoals: ["college_application", "scholarship", "internship"],
  },
  {
    id: "college_student",
    label: "College / University Student",
    shortLabel: "College Student",
    description: "Emphasizes degree, academic projects, coursework, and first internships.",
    suggestedGoals: ["internship", "first_job", "scholarship"],
  },
  {
    id: "recent_graduate",
    label: "Recent Graduate",
    shortLabel: "Recent Graduate",
    description: "Highlights degree, capstone projects, internships, and entry-level readiness.",
    suggestedGoals: ["first_job", "internship"],
  },
  {
    id: "working_professional",
    label: "Working Professional",
    shortLabel: "Working Professional",
    description: "Prioritizes work experience, technical ownership, and measurable impact.",
    suggestedGoals: ["job_switch"],
  },
  {
    id: "freelancer",
    label: "Freelancer / Independent",
    shortLabel: "Freelancer",
    description: "Highlights shipped client projects, outcomes, and core capabilities first.",
    suggestedGoals: ["job_switch", "first_job"],
  },
  {
    id: "career_switcher",
    label: "Career Switcher",
    shortLabel: "Career Switcher",
    description: "Connects transferable skills and new projects toward a new field.",
    suggestedGoals: ["job_switch", "first_job"],
  },
];

export const ONBOARDING_GOALS: readonly OnboardingGoalOption[] = [
  { id: "internship", label: "Applying for an internship" },
  { id: "first_job", label: "Looking for my first full-time job" },
  { id: "job_switch", label: "Switching roles or companies" },
  { id: "college_application", label: "College or university application" },
  { id: "scholarship", label: "Scholarship or fellowship" },
];

export function getCareerStageOption(stageId: CareerStageId | null): CareerStageOption | null {
  if (!stageId) return null;
  return CAREER_STAGES.find((stage) => stage.id === stageId) ?? null;
}

export function getGoalLabel(goalId: OnboardingGoalId | null): string {
  if (!goalId) return "";
  return ONBOARDING_GOALS.find((g) => g.id === goalId)?.label ?? "";
}
