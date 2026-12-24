/**
 * Canonical Zod schemas and TypeScript contracts for V1 Intelligent Resume Onboarding.
 */

import { z } from "zod";
import { normalizeImportedUrl } from "@/lib/resume/links";
import { DEFAULT_TEMPLATE_ID, type LanguageEntry, type ResumeTemplateId } from "@/types/resume";
import type { CareerStageId, OnboardingGoalId } from "../data/careerStages";
import type { GuidedSectionId } from "../data/sectionRules";
import type { SkillCategoryId } from "../data/skills";

export type OnboardingStage = "welcome" | "details" | "review";
export type CreationMethod = null | "manual" | "upload" | "paste" | "profile";
export type GradingScale = "cgpa_10" | "gpa_4" | "percentage" | "grade";
export type ExperienceTrackOption =
  | "projects"
  | "internships"
  | "jobs"
  | "freelance"
  | "volunteering"
  | "no_experience";

export interface DraftEducationItem {
  id: string;
  degree: string;
  institution: string;
  location: string;
  startYear: string;
  endYear: string;
  isCurrent: boolean;
  gradeScale: GradingScale;
  gradeValue: string;
  coursework: string;
}

export interface DraftSkillItem {
  id: string;
  name: string;
  category: SkillCategoryId;
  customCategoryLabel?: string;
}

export interface DraftProjectItem {
  id: string;
  title: string;
  subtitle: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  techStack: string;
  builtPrompt: string;
  contributionPrompt: string;
  resultPrompt: string;
  liveUrl: string;
  githubUrl: string;
  bullets: string[];
}

export interface DraftExperienceItem {
  id: string;
  role: string;
  organization: string;
  location: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  employmentType: "internship" | "part_time" | "full_time" | "freelance" | "volunteer";
  bullets: string[];
}

export interface DraftAdditionalItem {
  id: string;
  item_type: "certification" | "achievement" | "volunteer" | "publication";
  title: string;
  subtitle: string;
  yearOrDate: string;
  url: string;
  bullets: string[];
}

export interface DraftSocialLink {
  id: string;
  label: string;
  url: string;
}

export interface BeginnerAssistanceState {
  enjoyedSubjectOrTopic: string;
  proudTaskOrEvent: string;
  strengthsToHighlight: string;
}

export interface OnboardingDraftState {
  draftId: string;
  uid: string;
  schemaVersion: 1;
  revision: number;
  updatedAt: string;
  lastSyncedAt: string | null;
  currentStage: OnboardingStage;
  highestStageReached: OnboardingStage;
  currentSection: GuidedSectionId;
  creationMethod: CreationMethod;
  templateId: ResumeTemplateId;
  careerStage: CareerStageId | null;
  targetRole: string;
  goal: OnboardingGoalId | null;
  experienceSelections: ExperienceTrackOption[];
  beginnerAssistance: BeginnerAssistanceState;
  personalInformation: {
    full_name: string;
    email: string;
    phone: string;
    location: string;
    linkedin_url: string;
    github_url: string;
    portfolio_url: string;
    social_links: DraftSocialLink[];
    summary: string;
    languages: LanguageEntry[];
  };
  education: DraftEducationItem[];
  skills: DraftSkillItem[];
  projects: DraftProjectItem[];
  experiences: DraftExperienceItem[];
  additionalItems: DraftAdditionalItem[];
  syncToCareerProfile: boolean;
  resumeTitle: string;
}

export const OnboardingAISuggestionModeSchema = z.enum([
  "improve_writing",
  "suggest_summary",
  "project_bullets",
]);

export type OnboardingAISuggestionMode = z.infer<typeof OnboardingAISuggestionModeSchema>;

export const OnboardingWritingObjectiveSchema = z.enum([
  "improve_clarity",
  "make_concise",
  "fix_grammar",
  "stronger_verbs",
  "make_professional",
]);

export type OnboardingWritingObjective = z.infer<typeof OnboardingWritingObjectiveSchema>;

export interface OnboardingAISuggestionReviewItem {
  requestId: string;
  mode: OnboardingAISuggestionMode;
  objective?: OnboardingWritingObjective;
  targetKey: string;
  targetLabel: string;
  originalText: string;
  suggestedText?: string;
  suggestedBullets?: string[];
  rationale: string;
  unchanged?: boolean;
}

export function createDraftUuid(): string {
  if (typeof globalThis !== "undefined" && typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function createEmptyOnboardingDraft(uid: string): OnboardingDraftState {
  const now = new Date().toISOString();
  return {
    draftId: createDraftUuid(),
    uid,
    schemaVersion: 1,
    revision: 0,
    updatedAt: now,
    lastSyncedAt: null,
    currentStage: "welcome",
    highestStageReached: "welcome",
    currentSection: "about",
    creationMethod: null,
    templateId: DEFAULT_TEMPLATE_ID,
    careerStage: null,
    targetRole: "",
    goal: null,
    experienceSelections: [],
    beginnerAssistance: {
      enjoyedSubjectOrTopic: "",
      proudTaskOrEvent: "",
      strengthsToHighlight: "",
    },
    personalInformation: {
      full_name: "",
      email: "",
      phone: "",
      location: "",
      linkedin_url: "",
      github_url: "",
      portfolio_url: "",
      social_links: [],
      summary: "",
      languages: [],
    },
    education: [],
    skills: [],
    projects: [],
    experiences: [],
    additionalItems: [],
    syncToCareerProfile: true,
    resumeTitle: "",
  };
}

export function normalizeDraftUrl(raw: string): string {
  return normalizeImportedUrl(raw) ?? raw.trim();
}
