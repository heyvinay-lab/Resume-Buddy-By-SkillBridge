/**
 * Deterministic section guidance and ordering rules for Guided Onboarding.
 * Adapts emphasis by career stage without hiding or discarding any user data.
 */

import type { CareerStageId } from "./careerStages";

export type GuidedSectionId =
  | "about"
  | "education"
  | "skills"
  | "projects-experience"
  | "additional";

export interface SectionGuidance {
  id: GuidedSectionId;
  shortLabel: string;
  title: string;
  subtitle: string;
  emphasized: boolean;
  recommendedHint: string;
}

const SECTION_CATALOG: Record<GuidedSectionId, Omit<SectionGuidance, "emphasized" | "recommendedHint">> = {
  about: {
    id: "about",
    shortLabel: "About",
    title: "About you",
    subtitle: "Let's start with the basics.",
  },
  education: {
    id: "education",
    shortLabel: "Education",
    title: "Education",
    subtitle: "Degrees, diplomas, or school history.",
  },
  skills: {
    id: "skills",
    shortLabel: "Skills",
    title: "Skills",
    subtitle: "Languages, tools, and strengths you use.",
  },
  "projects-experience": {
    id: "projects-experience",
    shortLabel: "Projects",
    title: "Projects & experience",
    subtitle: "Projects, internships, jobs, or volunteering.",
  },
  additional: {
    id: "additional",
    shortLabel: "More",
    title: "Additional details",
    subtitle: "Optional summary, links, certifications, and languages.",
  },
};

const ORDER_BY_STAGE: Record<CareerStageId, GuidedSectionId[]> = {
  school_student: ["about", "education", "projects-experience", "skills", "additional"],
  college_student: ["about", "education", "projects-experience", "skills", "additional"],
  recent_graduate: ["about", "education", "projects-experience", "skills", "additional"],
  working_professional: ["about", "projects-experience", "skills", "education", "additional"],
  freelancer: ["about", "projects-experience", "skills", "additional", "education"],
  career_switcher: ["about", "skills", "projects-experience", "education", "additional"],
};

const HINTS_BY_STAGE: Record<CareerStageId, Record<GuidedSectionId, string>> = {
  school_student: {
    about: "Add your preferred name and contact email so admissions or mentors can reach you.",
    education: "Include your current school, board, class/stream, and expected completion year.",
    "projects-experience": "School science projects, clubs, hackathons, or volunteering count cleanly here.",
    skills: "Pick technical tools or soft skills you've practiced in classes or clubs.",
    additional: "Optional awards, olympiads, or spoken languages help round out a first resume.",
  },
  college_student: {
    about: "Target role guides your summary and skill suggestions — it won't create fake job history.",
    education: "Include your current degree, university/college, and expected graduation year.",
    "projects-experience": "Even if you have no internship yet, 1–2 academic or personal projects work great.",
    skills: "Add only skills you can comfortably explain or demonstrate.",
    additional: "Optional certifications, club leadership, or coding profiles belong here.",
  },
  recent_graduate: {
    about: "Keep your location and contact links concise for recruiters reviewing quickly.",
    education: "Add your completed degree, score (if helpful), and relevant coursework.",
    "projects-experience": "Lead with internships, capstone projects, or practical team builds.",
    skills: "Group technical languages, frameworks, and tools so ATS scans cleanly.",
    additional: "Add certifications or achievements that strengthen entry-level applications.",
  },
  working_professional: {
    about: "Focus your contact info and target role so subsequent tailoring is fast.",
    "projects-experience": "Highlight work experience first, plus high-signal side projects if relevant.",
    skills: "Prioritize production stack, frameworks, databases, and engineering concepts.",
    education: "Keep your degree concise; scores can stay optional once you have experience.",
    additional: "Add a crisp summary, certifications, or publications if applicable.",
  },
  freelancer: {
    about: "Include your target role plus portfolio or live client links recruiters can verify.",
    "projects-experience": "Lead with client engagements and shipped freelance builds, noting scope and outcomes.",
    skills: "Group core delivery tools, client platforms, and stacks you work with independently.",
    additional: "Include a concise summary, certifications, or client testimonials if helpful.",
    education: "Keep degrees or formal training concise at the end unless a client requires them.",
  },
  career_switcher: {
    about: "Specify the role you're moving toward to highlight relevant transferable strengths.",
    skills: "Blend newly learned tools alongside proven transferable strengths from prior work.",
    "projects-experience": "Include portfolio builds that prove your new skills plus prior roles clearly.",
    education: "Include degrees, bootcamps, or formal training programs cleanly.",
    additional: "Use summary and certifications to bridge your previous background calmly.",
  },
};

export function getAdaptiveSectionOrder(stage: CareerStageId | null): SectionGuidance[] {
  const effectiveStage: CareerStageId = stage ?? "college_student";
  const order = ORDER_BY_STAGE[effectiveStage];
  const hints = HINTS_BY_STAGE[effectiveStage];

  return order.map((id, index) => {
    const meta = SECTION_CATALOG[id];
    const emphasized =
      index > 0 && index <= 2; // Highlight the top 2 priority resume sections after About
    return {
      ...meta,
      emphasized,
      recommendedHint: hints[id],
    };
  });
}
