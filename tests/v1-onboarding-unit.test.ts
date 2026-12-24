import { describe, expect, it } from "vitest";
import { searchCareerRoles } from "@/features/onboarding/data/careerRoles";
import { searchDegrees, searchInstitutions } from "@/features/onboarding/data/institutions";
import { getAdaptiveSectionOrder } from "@/features/onboarding/data/sectionRules";
import {
  dedupeAndGroupSkills,
  getSuggestedSkills,
  normalizeSkillCanonical,
  reconcileImportedSkillCategory,
  searchSkills,
} from "@/features/onboarding/data/skills";
import { createEmptyOnboardingDraft } from "@/features/onboarding/schemas/onboardingSchema";
import { computeCareerProfileMergePlan } from "@/features/onboarding/services/careerProfileMerge";
import {
  stripPiiForOnboardingAI,
  verifyOnboardingAiSuggestion,
} from "@/features/onboarding/services/onboardingAI";
import {
  careerProfileToDraftPatch,
  draftToMasterBankItems,
  draftToProfileUpdate,
  draftToResumeContent,
} from "@/features/onboarding/services/onboardingMapper";
import {
  buildOnboardingChecklist,
  formatSectionCount,
  validateEducationEntry,
  validateOnboardingReadiness,
} from "@/features/onboarding/services/onboardingValidation";
import {
  areTextsEffectivelyEqual,
  computeWordDiff,
} from "@/features/onboarding/services/textDiff";
import {
  OnboardingAssistRequestSchema,
  OnboardingAssistResponseSchema,
  OnboardingSubmitSchema,
} from "@/lib/ai/schemas";

describe("V1 Onboarding — Local Dictionaries & Zero-Network Search", () => {
  it("normalizes common aliases while preserving technically distinct languages", () => {
    expect(normalizeSkillCanonical("js").canonical).toBe("JavaScript");
    expect(normalizeSkillCanonical("JS").canonical).toBe("JavaScript");
    expect(normalizeSkillCanonical("Java").canonical).toBe("Java");
    expect(normalizeSkillCanonical("Java").canonical).not.toBe("JavaScript");

    expect(normalizeSkillCanonical("c").canonical).toBe("C");
    expect(normalizeSkillCanonical("C++").canonical).toBe("C++");
    expect(normalizeSkillCanonical("cpp").canonical).toBe("C++");
    expect(normalizeSkillCanonical("c#").canonical).toBe("C#");
    expect(normalizeSkillCanonical("py").canonical).toBe("Python");
    expect(normalizeSkillCanonical("postgres").canonical).toBe("PostgreSQL");
    expect(normalizeSkillCanonical("nextjs").canonical).toBe("Next.js");
  });

  it("dedupes aliased skills cleanly and groups them by category", () => {
    const grouped = dedupeAndGroupSkills([
      { name: "js" },
      { name: "JavaScript" },
      { name: "Java" },
      { name: "c" },
      { name: "C++" },
      { name: "Reactjs" },
    ]);

    expect(grouped["Programming Languages"]).toEqual(["JavaScript", "Java", "C", "C++"]);
    expect(grouped["Frameworks & Libraries"]).toEqual(["React.js"]);
  });

  it("classifies methodologies separately from programming languages and heals imported misclassifications", () => {
    const agile = normalizeSkillCanonical("Agile Methodologies");
    expect(agile.category).toBe("methodologies");
    expect(normalizeSkillCanonical("Scrum").category).toBe("methodologies");
    expect(normalizeSkillCanonical("Kanban").category).toBe("methodologies");
    expect(normalizeSkillCanonical("TDD").category).toBe("methodologies");

    const customUnknown = normalizeSkillCanonical("Figma Plugin Scripting");
    expect(customUnknown.category).toBe("other");

    // Heals historical imports where Agile Methodologies came in under "Programming Languages"
    expect(
      reconcileImportedSkillCategory("Agile Methodologies", "Programming Languages").category
    ).toBe("methodologies");
    expect(
      reconcileImportedSkillCategory("TypeScript", "Programming Languages").category
    ).toBe("programming_languages");
    expect(
      reconcileImportedSkillCategory("Custom Domain Tool", "Other").category
    ).toBe("other");

    const grouped = dedupeAndGroupSkills([
      { name: "TypeScript", category: "programming_languages" },
      { name: "Agile Methodologies", category: "methodologies" },
      { name: "Custom Domain Tool", category: "other" },
    ]);
    expect(grouped["Programming Languages"]).toEqual(["TypeScript"]);
    expect(grouped["Methodologies"]).toEqual(["Agile Methodologies"]);
    expect(grouped["Other"]).toEqual(["Custom Domain Tool"]);
  });

  it("searches roles, institutions, degrees, and skills locally without duplicates", () => {
    const roleMatches = searchCareerRoles("frontend");
    expect(roleMatches.some((r) => r.title.toLowerCase().includes("frontend"))).toBe(true);

    const skillMatches = searchSkills("py", ["Python"]);
    expect(skillMatches.some((s) => s.canonical === "Python")).toBe(false);

    const suggested = getSuggestedSkills({
      role: "Frontend Developer",
      stage: "college_student",
      existing: ["HTML", "CSS"],
    });
    expect(suggested.length).toBeGreaterThan(0);
    expect(suggested.some((s) => s.canonical === "HTML")).toBe(false);

    expect(searchInstitutions("IIT").length).toBeGreaterThan(0);
    expect(searchDegrees("B.Tech").length).toBeGreaterThan(0);
  });

  it("adapts section ordering by career stage without hiding sections", () => {
    const studentOrder = getAdaptiveSectionOrder("college_student").map((s) => s.id);
    const proOrder = getAdaptiveSectionOrder("working_professional").map((s) => s.id);

    expect(studentOrder).toHaveLength(5);
    expect(proOrder).toHaveLength(5);
    expect(studentOrder.indexOf("education")).toBeLessThan(
      proOrder.indexOf("education")
    );
    expect(proOrder.indexOf("projects-experience")).toBeLessThan(
      proOrder.indexOf("education")
    );
  });
});

describe("V1 Onboarding — Education & Readiness Validation", () => {
  it("validates year ordering, future expected graduation, and grading scale bounds without auto-converting", () => {
    expect(
      validateEducationEntry({
        id: "edu-1",
        degree: "B.Tech in Computer Science",
        institution: "BBIT",
        location: "Kolkata",
        startYear: "2023",
        endYear: "2027",
        isCurrent: true,
        gradeScale: "cgpa_10",
        gradeValue: "8.45",
        coursework: "",
      }).isValid
    ).toBe(true);

    const badRange = validateEducationEntry({
      id: "edu-2",
      degree: "B.Tech",
      institution: "XYZ",
      location: "",
      startYear: "2025",
      endYear: "2022",
      isCurrent: false,
      gradeScale: "cgpa_10",
      gradeValue: "8.0",
      coursework: "",
    });
    expect(badRange.isValid).toBe(false);
    expect(badRange.errors.endYear).toMatch(/earlier/i);

    const badCgpa = validateEducationEntry({
      id: "edu-3",
      degree: "B.Sc",
      institution: "ABC",
      location: "",
      startYear: "2022",
      endYear: "2025",
      isCurrent: false,
      gradeScale: "cgpa_10",
      gradeValue: "85",
      coursework: "",
    });
    expect(badCgpa.isValid).toBe(false);
    expect(badCgpa.errors.gradeValue).toMatch(/10/);

    const validGpa4 = validateEducationEntry({
      id: "edu-4",
      degree: "B.S.",
      institution: "MIT",
      location: "",
      startYear: "2022",
      endYear: "2026",
      isCurrent: true,
      gradeScale: "gpa_4",
      gradeValue: "3.85",
      coursework: "",
    });
    expect(validGpa4.isValid).toBe(true);
  });

  it("formats singular and plural counts accurately and never fabricates experience from target role", () => {
    expect(formatSectionCount(1, "skill", "skills")).toBe("1 skill");
    expect(formatSectionCount(3, "skill", "skills")).toBe("3 skills");
    expect(formatSectionCount(1, "project", "projects")).toBe("1 project");

    const draft = createEmptyOnboardingDraft("user-1");
    draft.personalInformation.full_name = "Aarav Sharma";
    draft.personalInformation.email = "aarav@example.com";
    draft.targetRole = "Software Engineer Intern";
    draft.careerStage = "college_student";
    draft.education.push({
      id: "e1",
      degree: "B.Tech CSE",
      institution: "State University",
      location: "",
      startYear: "2023",
      endYear: "2027",
      isCurrent: true,
      gradeScale: "cgpa_10",
      gradeValue: "8.2",
      coursework: "",
    });
    draft.projects.push({
      id: "p1",
      title: "Campus Attendance Tracker",
      subtitle: "Personal Project",
      startDate: "Jan 2026",
      endDate: "Mar 2026",
      isCurrent: false,
      techStack: "React, TypeScript",
      builtPrompt: "Built a mobile-friendly attendance tracker for lab sessions",
      contributionPrompt: "Designed CSV export and offline queue",
      resultPrompt: "Not measured yet",
      liveUrl: "",
      githubUrl: "github.com/aarav/attendance",
      bullets: [],
    });

    const items = draftToMasterBankItems(draft);
    expect(items.some((item) => item.item_type === "experience")).toBe(false);
    const project = items.find((item) => item.item_type === "project");
    expect(project).toBeDefined();
    expect((project?.bullets ?? []).join(" ")).not.toMatch(/Not measured yet/i);
    expect((project?.bullets ?? []).length).toBeGreaterThanOrEqual(1);

    const profileUpdate = draftToProfileUpdate(draft);
    expect(profileUpdate.full_name).toBe("Aarav Sharma");
    expect(profileUpdate.email).toBe("aarav@example.com");

    const preview = draftToResumeContent(draft);
    expect(preview.contact.full_name).toBe("Aarav Sharma");
    expect(preview.experience).toHaveLength(0);
    expect(preview.projects).toHaveLength(1);
    expect(preview.education).toHaveLength(1);

    const readiness = validateOnboardingReadiness(draft);
    expect(readiness.canSubmit).toBe(true);
    expect(JSON.stringify(readiness)).not.toMatch(/92%|72%/);
  });
});

describe("V1 Onboarding — Career Profile Merge, Hydrate & Schemas", () => {
  it("detects duplicate items when computing explicit Career Profile merge plan", () => {
    const existing = [
      {
        id: "existing-1",
        user_id: "user-1",
        item_type: "education" as const,
        title: "B.Tech CSE",
        subtitle: "BBIT",
        location: "Kolkata",
        start_date: "2023",
        end_date: "2027",
        is_current: true,
        bullets: [],
        tags: [],
        metadata: { gpa_or_score: "8.2/10" },
        sort_order: 0,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
    ];
    const draft = createEmptyOnboardingDraft("user-1");
    draft.education.push({
      id: "local-1",
      degree: "B.Tech CSE",
      institution: "BBIT",
      location: "Kolkata",
      startYear: "2023",
      endYear: "2027",
      isCurrent: true,
      gradeScale: "cgpa_10",
      gradeValue: "8.2",
      coursework: "",
    });
    draft.projects.push({
      id: "local-p1",
      title: "Study Planner",
      subtitle: "",
      startDate: "2026",
      endDate: "",
      isCurrent: false,
      techStack: "Next.js",
      builtPrompt: "Built a timetable planner",
      contributionPrompt: "",
      resultPrompt: "",
      liveUrl: "",
      githubUrl: "",
      bullets: [],
    });

    const items = draftToMasterBankItems(draft);
    const plan = computeCareerProfileMergePlan(items, existing);
    expect(plan.existingCount).toBe(1);
    expect(plan.duplicateCount).toBe(1);
    expect(plan.newEntriesCount).toBe(1);

    const patch = careerProfileToDraftPatch(
      {
        id: "user-1",
        email: "vinay@example.com",
        full_name: "Vinay Kumar",
        phone: "",
        location: "Kolkata",
        linkedin_url: "",
        github_url: "",
        portfolio_url: "",
        social_links: [],
        summary: "CS undergraduate building practical tools.",
        languages: [],
        onboarding_completed_at: null,
        onboarding_dismissed_at: null,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
      existing,
      createEmptyOnboardingDraft("user-1")
    );
    expect(patch.personalInformation?.full_name).toBe("Vinay Kumar");
    expect(patch.education).toHaveLength(1);
  });

  it("strips PII before AI onboarding requests and rejects invented metrics or employers", () => {
    const stripped = stripPiiForOnboardingAI({
      mode: "improve_writing",
      text: "Reach me at test@example.com or +91 9876543210. Built a notes app in React.",
      targetRole: "Frontend Intern",
      careerStage: "college_student",
      contextSkills: ["React.js", "TypeScript"],
    });
    expect(stripped.sanitizedText).not.toContain("test@example.com");
    expect(stripped.sanitizedText).not.toContain("9876543210");

    const groundedOk = verifyOnboardingAiSuggestion(
      "Built a notes app in React for classmates.",
      "Built a React notes application to help classmates organize study materials."
    );
    expect(groundedOk.grounded).toBe(true);

    const fabricatedMetrics = verifyOnboardingAiSuggestion(
      "Built a notes app in React for classmates.",
      "Engineered a React notes platform scaling to 50,000+ users and increasing retention by 45%."
    );
    expect(fabricatedMetrics.grounded).toBe(false);
  });

  it("validates idempotent OnboardingSubmitSchema and OnboardingAssist schemas", () => {
    const validSubmit = OnboardingSubmitSchema.parse({
      request_id: "11111111-1111-4111-8111-111111111111",
      save_to_profile: false,
      resume_title: "Aarav Sharma — Campus Draft",
      profile: {
        full_name: "Aarav Sharma",
        summary: "Second-year computer science student.",
      },
      items: [],
    });
    expect(validSubmit.save_to_profile).toBe(false);
    expect(validSubmit.request_id).toBe("11111111-1111-4111-8111-111111111111");

    const validAssist = OnboardingAssistRequestSchema.parse({
      mode: "project_bullets",
      text: "Built a React notes app for class schedules.",
      target_role: "Frontend Intern",
      career_stage: "college_student",
      skills: ["React.js"],
    });
    expect(validAssist.mode).toBe("project_bullets");

    const assistResp = OnboardingAssistResponseSchema.parse({
      original_text: "Built a notes app.",
      suggested_bullets: ["Developed a web notes organizer for class schedules."],
      rationale: "Clarifies purpose using only stated facts.",
    });
    expect(assistResp.suggested_bullets).toHaveLength(1);
  });

  it("computes word-level diff tokens and detects unchanged phrasing honestly", () => {
    expect(areTextsEffectivelyEqual("Hello   world.", "Hello\nworld.")).toBe(true);
    expect(areTextsEffectivelyEqual("hello world.", "Hello world.")).toBe(false);
    expect(
      areTextsEffectivelyEqual(
        "Built a fast web app.",
        "Engineered a responsive web application."
      )
    ).toBe(false);

    const diff = computeWordDiff(
      "Built a React notes app for students.",
      "Engineered a React notes organizer for students."
    );
    expect(diff.hasMeaningfulChange).toBe(true);
    expect(diff.tokens.some((t) => t.kind === "removed" && t.text.includes("Built"))).toBe(true);
    expect(diff.tokens.some((t) => t.kind === "added" && t.text.includes("Engineered"))).toBe(true);
    expect(diff.tokens.some((t) => t.kind === "added" && t.text.includes("organizer"))).toBe(true);

    const draft = createEmptyOnboardingDraft("user-1");
    draft.personalInformation.full_name = "Aarav";
    draft.skills.push({ id: "s1", name: "React.js", category: "frameworks_libraries" });
    const report = validateOnboardingReadiness(draft);
    const checklist = buildOnboardingChecklist(draft, report);
    expect(checklist.find((r) => r.id === "skills")?.statusLabel).toBe("1 added");
    expect(checklist.find((r) => r.id === "education")?.statusLabel).toBe("Optional");
    expect(checklist.every((r) => !/^0\s/.test(r.statusLabel))).toBe(true);
  });
});
