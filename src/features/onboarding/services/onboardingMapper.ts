/**
 * Pure mappers between V1 OnboardingDraftState, MasterBankItemInput[],
 * ProfileUpdate payload, instant client TailoredResumeContent preview,
 * imported document drafts, and existing Career Profile records.
 */

import type { MasterBankItemInput, ProfileUpdatePayload } from "@/lib/api/client";
import type { ParsedResumeDraft } from "@/lib/ai/schemas";
import { buildBaseResumeContent } from "@/lib/resume/base-resume";
import { normalizeImportedUrl } from "@/lib/resume/links";
import type {
  MasterBankItem,
  Profile,
  TailoredResumeContent,
} from "@/types/resume";
import {
  dedupeAndGroupSkills,
  normalizeSkillCanonical,
  reconcileImportedSkillCategory,
} from "../data/skills";
import {
  createDraftUuid,
  type DraftAdditionalItem,
  type DraftEducationItem,
  type DraftExperienceItem,
  type DraftProjectItem,
  type DraftSkillItem,
  type GradingScale,
  type OnboardingDraftState,
} from "../schemas/onboardingSchema";

const NON_MEASURED_RE = /^(not measured yet|none|n\/a|na|-)$/i;

export function formatEducationScore(
  scale: GradingScale,
  rawValue: string
): string | undefined {
  const val = rawValue.trim();
  if (!val) return undefined;
  if (val.includes("/") || val.endsWith("%")) return val;
  if (scale === "cgpa_10") return `${val}/10`;
  if (scale === "gpa_4") return `${val}/4.0`;
  if (scale === "percentage") return `${val}%`;
  return val;
}

function parseScoreToScale(rawScore: string | null | undefined): {
  gradeScale: GradingScale;
  gradeValue: string;
} {
  const text = rawScore?.trim() ?? "";
  if (!text) return { gradeScale: "cgpa_10", gradeValue: "" };
  if (text.endsWith("%")) {
    return { gradeScale: "percentage", gradeValue: text.slice(0, -1).trim() };
  }
  const slashMatch = /^([0-9.]+)\s*\/\s*([0-9.]+)$/.exec(text);
  if (slashMatch) {
    const denom = Number(slashMatch[2]);
    if (denom <= 4.1) {
      return { gradeScale: "gpa_4", gradeValue: slashMatch[1] };
    }
    if (denom <= 10.1) {
      return { gradeScale: "cgpa_10", gradeValue: slashMatch[1] };
    }
  }
  return { gradeScale: "grade", gradeValue: text };
}

export function buildProjectBullets(project: DraftProjectItem): string[] {
  const manualBullets = project.bullets
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !NON_MEASURED_RE.test(line));
  if (manualBullets.length > 0) {
    return manualBullets;
  }

  const out: string[] = [];
  if (project.builtPrompt.trim()) {
    out.push(project.builtPrompt.trim());
  }
  if (project.contributionPrompt.trim()) {
    out.push(project.contributionPrompt.trim());
  }
  const resultClean = project.resultPrompt.trim();
  if (resultClean && !NON_MEASURED_RE.test(resultClean)) {
    out.push(resultClean);
  }
  return out;
}

export function draftToProfileUpdate(
  draft: OnboardingDraftState
): ProfileUpdatePayload & { full_name: string } {
  const p = draft.personalInformation;
  const linkedin = p.linkedin_url.trim() ? normalizeImportedUrl(p.linkedin_url) : "";
  const github = p.github_url.trim() ? normalizeImportedUrl(p.github_url) : "";
  const portfolio = p.portfolio_url.trim() ? normalizeImportedUrl(p.portfolio_url) : "";

  const socialLinks = p.social_links
    .map((link) => {
      const normalizedUrl = normalizeImportedUrl(link.url);
      if (!normalizedUrl) return null;
      return {
        id: link.id,
        label: link.label.trim() || "Link",
        url: normalizedUrl,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  return {
    full_name: p.full_name.trim() || "Resume Draft",
    email: p.email.trim() || null,
    phone: p.phone.trim() || null,
    location: p.location.trim() || null,
    linkedin_url: linkedin ?? (p.linkedin_url.trim() || null),
    github_url: github ?? (p.github_url.trim() || null),
    portfolio_url: portfolio ?? (p.portfolio_url.trim() || null),
    social_links: socialLinks,
    summary: p.summary.trim() || null,
    languages: p.languages
      .filter((lang) => lang.name.trim().length > 0)
      .map((lang) => ({
        name: lang.name.trim(),
        proficiency: lang.proficiency.trim() || "Fluent",
      })),
  };
}

export function draftToMasterBankItems(
  draft: OnboardingDraftState
): MasterBankItemInput[] {
  const items: MasterBankItemInput[] = [];
  let sortOrder = 0;

  for (const exp of draft.experiences) {
    const title = exp.role.trim();
    if (!title) continue;
    items.push({
      item_type: "experience",
      title,
      subtitle: exp.organization.trim() || null,
      location: exp.location.trim() || null,
      start_date: exp.startDate.trim() || null,
      end_date: exp.isCurrent ? null : exp.endDate.trim() || null,
      is_current: exp.isCurrent,
      bullets: exp.bullets.map((b) => b.trim()).filter(Boolean),
      tags: [],
      metadata: {
        employment_type: exp.employmentType,
      },
      sort_order: sortOrder++,
    });
  }

  for (const proj of draft.projects) {
    const title = proj.title.trim();
    if (!title) continue;
    const tags = proj.techStack
      .split(",")
      .map((t) => normalizeSkillCanonical(t).canonical || t.trim())
      .filter(Boolean);

    const liveUrl = proj.liveUrl.trim() ? normalizeImportedUrl(proj.liveUrl) : undefined;
    const githubUrl = proj.githubUrl.trim() ? normalizeImportedUrl(proj.githubUrl) : undefined;

    items.push({
      item_type: "project",
      title,
      subtitle: proj.subtitle.trim() || null,
      location: null,
      start_date: proj.startDate.trim() || null,
      end_date: proj.isCurrent ? null : proj.endDate.trim() || null,
      is_current: proj.isCurrent,
      bullets: buildProjectBullets(proj),
      tags,
      metadata: {
        ...(liveUrl ? { live_url: liveUrl } : {}),
        ...(githubUrl ? { github_url: githubUrl } : {}),
      },
      sort_order: sortOrder++,
    });
  }

  for (const edu of draft.education) {
    const title = edu.degree.trim() || edu.institution.trim();
    if (!title) continue;
    const subtitle = edu.degree.trim() ? edu.institution.trim() || null : null;
    const gpaOrScore = formatEducationScore(edu.gradeScale, edu.gradeValue);
    const courseworkBullets = edu.coursework.trim()
      ? [`Relevant coursework: ${edu.coursework.trim()}`]
      : [];

    items.push({
      item_type: "education",
      title,
      subtitle,
      location: edu.location.trim() || null,
      start_date: edu.startYear.trim() || null,
      end_date: edu.endYear.trim() || null,
      is_current: edu.isCurrent,
      bullets: courseworkBullets,
      tags: [],
      metadata: {
        ...(gpaOrScore ? { gpa_or_score: gpaOrScore } : {}),
      },
      sort_order: sortOrder++,
    });
  }

  const groupedSkills = dedupeAndGroupSkills(
    draft.skills.map((s) => ({
      name: s.name,
      category: s.category,
      customCategoryLabel: s.customCategoryLabel,
    }))
  );
  for (const [groupTitle, tags] of Object.entries(groupedSkills)) {
    if (tags.length === 0) continue;
    items.push({
      item_type: "skill",
      title: groupTitle,
      subtitle: null,
      location: null,
      start_date: null,
      end_date: null,
      is_current: false,
      bullets: [],
      tags,
      metadata: {},
      sort_order: sortOrder++,
    });
  }

  for (const add of draft.additionalItems) {
    const title = add.title.trim();
    if (!title) continue;
    const normalizedUrl = add.url.trim() ? normalizeImportedUrl(add.url) : undefined;
    items.push({
      item_type: add.item_type,
      title,
      subtitle: add.subtitle.trim() || null,
      location: null,
      start_date: null,
      end_date: add.yearOrDate.trim() || null,
      is_current: false,
      bullets: add.bullets.map((b) => b.trim()).filter(Boolean),
      tags: [],
      metadata: {
        ...(add.yearOrDate.trim() ? { year_label: add.yearOrDate.trim() } : {}),
        ...(normalizedUrl ? { live_url: normalizedUrl } : {}),
      },
      sort_order: sortOrder++,
    });
  }

  return items;
}

export function draftToResumeContent(
  draft: OnboardingDraftState
): TailoredResumeContent {
  const now = draft.updatedAt || new Date().toISOString();
  const profileUpdate = draftToProfileUpdate(draft);
  const apiItems = draftToMasterBankItems(draft);

  const syntheticProfile: Profile = {
    id: draft.uid,
    email: profileUpdate.email ?? null,
    full_name: draft.personalInformation.full_name.trim() || "Your Name",
    phone: profileUpdate.phone ?? null,
    location: profileUpdate.location ?? null,
    linkedin_url: profileUpdate.linkedin_url ?? null,
    github_url: profileUpdate.github_url ?? null,
    portfolio_url: profileUpdate.portfolio_url ?? null,
    social_links: profileUpdate.social_links ?? [],
    summary: profileUpdate.summary ?? null,
    languages: profileUpdate.languages ?? [],
    is_guest: false,
    created_at: now,
    updated_at: now,
  };

  const syntheticItems: MasterBankItem[] = apiItems.map((item, idx) => ({
    id: `preview-${item.item_type}-${idx}`,
    user_id: draft.uid,
    item_type: item.item_type,
    title: item.title,
    subtitle: item.subtitle ?? null,
    location: item.location ?? null,
    start_date: item.start_date ?? null,
    end_date: item.end_date ?? null,
    is_current: Boolean(item.is_current),
    bullets: item.bullets ?? [],
    tags: item.tags ?? [],
    metadata: item.metadata ?? {},
    sort_order: item.sort_order ?? idx,
    created_at: now,
    updated_at: now,
  }));

  return buildBaseResumeContent(syntheticProfile, syntheticItems);
}

export function masterBankItemsToDraftCollections(
  items: ReadonlyArray<Pick<MasterBankItem, "item_type" | "title" | "subtitle" | "location" | "start_date" | "end_date" | "is_current" | "bullets" | "tags" | "metadata"> | MasterBankItemInput>
): {
  education: DraftEducationItem[];
  skills: DraftSkillItem[];
  projects: DraftProjectItem[];
  experiences: DraftExperienceItem[];
  additionalItems: DraftAdditionalItem[];
} {
  const education: DraftEducationItem[] = [];
  const skills: DraftSkillItem[] = [];
  const projects: DraftProjectItem[] = [];
  const experiences: DraftExperienceItem[] = [];
  const additionalItems: DraftAdditionalItem[] = [];

  for (const item of items) {
    if (item.item_type === "education") {
      const parsedGrade = parseScoreToScale(item.metadata?.gpa_or_score);
      const courseworkLine = (item.bullets ?? []).find((b) =>
        b.toLowerCase().startsWith("relevant coursework:")
      );
      education.push({
        id: createDraftUuid(),
        degree: item.title,
        institution: item.subtitle ?? "",
        location: item.location ?? "",
        startYear: item.start_date ?? "",
        endYear: item.end_date ?? item.metadata?.year_label ?? "",
        isCurrent: Boolean(item.is_current),
        gradeScale: parsedGrade.gradeScale,
        gradeValue: parsedGrade.gradeValue,
        coursework: courseworkLine
          ? courseworkLine.replace(/^relevant coursework:\s*/i, "").trim()
          : (item.bullets ?? []).join("; "),
      });
    } else if (item.item_type === "skill") {
      const rawNames =
        item.tags && item.tags.length > 0
          ? item.tags
          : item.title
              .split(/[,|]/)
              .map((t) => t.trim())
              .filter(Boolean);
      for (const name of rawNames) {
        const reconciled = reconcileImportedSkillCategory(
          name,
          item.tags && item.tags.length > 0 ? item.title : undefined
        );
        if (!reconciled.canonical) continue;
        skills.push({
          id: createDraftUuid(),
          name: reconciled.canonical,
          category: reconciled.category,
          customCategoryLabel: reconciled.customCategoryLabel,
        });
      }
    } else if (item.item_type === "project") {
      projects.push({
        id: createDraftUuid(),
        title: item.title,
        subtitle: item.subtitle ?? "",
        startDate: item.start_date ?? "",
        endDate: item.end_date ?? "",
        isCurrent: Boolean(item.is_current),
        techStack: (item.tags ?? []).join(", "),
        builtPrompt: (item.bullets ?? [])[0] ?? "",
        contributionPrompt: (item.bullets ?? [])[1] ?? "",
        resultPrompt: (item.bullets ?? [])[2] ?? "",
        liveUrl: item.metadata?.live_url ?? "",
        githubUrl: item.metadata?.github_url ?? "",
        bullets: [...(item.bullets ?? [])],
      });
    } else if (item.item_type === "experience") {
      experiences.push({
        id: createDraftUuid(),
        role: item.title,
        organization: item.subtitle ?? "",
        location: item.location ?? "",
        startDate: item.start_date ?? "",
        endDate: item.end_date ?? "",
        isCurrent: Boolean(item.is_current),
        employmentType: "internship",
        bullets: [...(item.bullets ?? [])],
      });
    } else {
      additionalItems.push({
        id: createDraftUuid(),
        item_type: item.item_type,
        title: item.title,
        subtitle: item.subtitle ?? "",
        yearOrDate: item.metadata?.year_label ?? item.end_date ?? "",
        url: item.metadata?.live_url ?? "",
        bullets: [...(item.bullets ?? [])],
      });
    }
  }

  return { education, skills, projects, experiences, additionalItems };
}

export function importedDataToDraftPatch(
  extracted: ParsedResumeDraft,
  current: OnboardingDraftState
): Partial<OnboardingDraftState> {
  const collections = masterBankItemsToDraftCollections(extracted.items ?? []);
  const p = extracted.profile;
  const currentInfo = current.personalInformation;

  return {
    personalInformation: {
      ...currentInfo,
      full_name: currentInfo.full_name.trim() || p.full_name.trim() || "",
      email: currentInfo.email.trim() || p.email?.trim() || "",
      phone: currentInfo.phone.trim() || p.phone?.trim() || "",
      location: currentInfo.location.trim() || p.location?.trim() || "",
      linkedin_url: currentInfo.linkedin_url.trim() || p.linkedin_url?.trim() || "",
      github_url: currentInfo.github_url.trim() || p.github_url?.trim() || "",
      portfolio_url: currentInfo.portfolio_url.trim() || p.portfolio_url?.trim() || "",
      summary: currentInfo.summary.trim() || p.summary?.trim() || "",
      languages:
        currentInfo.languages.length > 0
          ? currentInfo.languages
          : p.languages ?? [],
    },
    education: collections.education,
    skills: collections.skills,
    projects: collections.projects,
    experiences: collections.experiences,
    additionalItems: collections.additionalItems,
    currentStage: "details",
    highestStageReached:
      current.highestStageReached === "review" ? "review" : "details",
    currentSection: "about",
  };
}

export function careerProfileToDraftPatch(
  profile: Omit<Profile, "is_guest"> & { is_guest?: boolean },
  items: MasterBankItem[],
  current: OnboardingDraftState
): Partial<OnboardingDraftState> {
  const collections = masterBankItemsToDraftCollections(items);
  return {
    personalInformation: {
      full_name: profile.full_name || current.personalInformation.full_name,
      email: profile.email ?? current.personalInformation.email,
      phone: profile.phone ?? "",
      location: profile.location ?? "",
      linkedin_url: profile.linkedin_url ?? "",
      github_url: profile.github_url ?? "",
      portfolio_url: profile.portfolio_url ?? "",
      social_links: profile.social_links ?? [],
      summary: profile.summary ?? "",
      languages: profile.languages ?? [],
    },
    education: collections.education,
    skills: collections.skills,
    projects: collections.projects,
    experiences: collections.experiences,
    additionalItems: collections.additionalItems,
    creationMethod: "profile",
    currentStage: "details",
    highestStageReached:
      current.highestStageReached === "review" ? "review" : "details",
    currentSection: "about",
  };
}
