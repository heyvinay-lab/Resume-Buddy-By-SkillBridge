import { normalizeImportedUrl } from "@/lib/resume/links";
import type {
  LanguageEntry,
  MasterBankItem,
  MasterBankItemType,
  Profile,
  SocialLinkEntry,
} from "@/types/resume";

export type ProfileSectionGroup = "personal" | "career" | "additional";

export type ProfileSectionId =
  | "personal"
  | "summary"
  | "links"
  | "education"
  | "experience"
  | "project"
  | "skill"
  | "certification"
  | "achievement"
  | "languages"
  | "volunteer"
  | "publication";

export interface ProfileSectionDefinition {
  id: ProfileSectionId;
  group: ProfileSectionGroup;
  label: string;
  shortLabel: string;
  itemType?: MasterBankItemType;
  addLabel?: string;
  description: string;
}

export const PROFILE_GROUP_LABELS: Record<ProfileSectionGroup, string> = {
  personal: "Personal",
  career: "Career",
  additional: "Additional",
};

export const PROFILE_SECTIONS: ReadonlyArray<ProfileSectionDefinition> = [
  {
    id: "personal",
    group: "personal",
    label: "Personal Information",
    shortLabel: "Personal",
    description: "Your core contact details used across resumes generated from this profile.",
  },
  {
    id: "summary",
    group: "personal",
    label: "Professional Summary",
    shortLabel: "Summary",
    description: "A concise baseline overview of your focus, experience, and strengths.",
  },
  {
    id: "links",
    group: "personal",
    label: "Links & Profiles",
    shortLabel: "Links",
    addLabel: "Add Link",
    description: "Portfolio website and developer or social links synced into your resumes.",
  },
  {
    id: "education",
    group: "career",
    label: "Education",
    shortLabel: "Education",
    itemType: "education",
    addLabel: "Add Education",
    description: "Degrees, universities, graduation timelines, and academic scores.",
  },
  {
    id: "experience",
    group: "career",
    label: "Work Experience",
    shortLabel: "Experience",
    itemType: "experience",
    addLabel: "Add Experience",
    description: "Internships, full-time roles, freelance work, and role contributions.",
  },
  {
    id: "project",
    group: "career",
    label: "Projects",
    shortLabel: "Projects",
    itemType: "project",
    addLabel: "Add Project",
    description: "Independent and team builds, individual contributions, and repository links.",
  },
  {
    id: "skill",
    group: "career",
    label: "Technical Skills",
    shortLabel: "Skills",
    itemType: "skill",
    addLabel: "Add Skill Category",
    description: "Categorized languages, frameworks, databases, tools, and engineering concepts.",
  },
  {
    id: "certification",
    group: "additional",
    label: "Certifications",
    shortLabel: "Certifications",
    itemType: "certification",
    addLabel: "Add Certification",
    description: "Credentials, issuing organizations, credential IDs, and credential links.",
  },
  {
    id: "achievement",
    group: "additional",
    label: "Achievements",
    shortLabel: "Achievements",
    itemType: "achievement",
    addLabel: "Add Achievement",
    description: "Honors, awards, hackathon placements, and measurable recognition.",
  },
  {
    id: "languages",
    group: "additional",
    label: "Languages",
    shortLabel: "Languages",
    addLabel: "Add Language",
    description: "Spoken and written languages with self-selected proficiency.",
  },
  {
    id: "volunteer",
    group: "additional",
    label: "Volunteering",
    shortLabel: "Volunteering",
    itemType: "volunteer",
    addLabel: "Add Volunteering",
    description: "Community leadership, mentoring, and non-profit contributions.",
  },
  {
    id: "publication",
    group: "additional",
    label: "Publications",
    shortLabel: "Publications",
    itemType: "publication",
    addLabel: "Add Publication",
    description: "Research papers, articles, and authored technical documentation.",
  },
];

const VALID_SECTION_IDS = new Set<string>(PROFILE_SECTIONS.map((s) => s.id));

export function resolveProfileSection(raw?: string | null): ProfileSectionId {
  if (!raw) return "personal";
  const normalized = raw.replace(/^#/, "").trim().toLowerCase();
  if (normalized === "skills") return "skill";
  if (normalized === "projects") return "project";
  if (normalized === "certifications") return "certification";
  if (normalized === "achievements") return "achievement";
  if (normalized === "publications") return "publication";
  return VALID_SECTION_IDS.has(normalized)
    ? (normalized as ProfileSectionId)
    : "personal";
}

export function sectionIdForItemType(itemType: MasterBankItemType): ProfileSectionId {
  return itemType;
}

/** Returns adjacent previous and next sections from the canonical section registry. */
export function getAdjacentProfileSections(sectionId: ProfileSectionId): {
  prev: ProfileSectionDefinition | null;
  next: ProfileSectionDefinition | null;
} {
  const idx = PROFILE_SECTIONS.findIndex((s) => s.id === sectionId);
  if (idx === -1) {
    return { prev: null, next: PROFILE_SECTIONS[1] ?? null };
  }
  return {
    prev: idx > 0 ? PROFILE_SECTIONS[idx - 1] : null,
    next: idx < PROFILE_SECTIONS.length - 1 ? PROFILE_SECTIONS[idx + 1] : null,
  };
}

/** Strips empty HTML / rich-text fragments and normalizes whitespace for safe display checks. */
export function stripHtmlForDisplay(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function sanitizeEntryBullets(bullets: ReadonlyArray<string>): string[] {
  return bullets.map((entry) => stripHtmlForDisplay(entry)).filter(Boolean);
}

export function sanitizeEntryTags(tags: ReadonlyArray<string>): string[] {
  return tags.map((tag) => tag.trim()).filter(Boolean);
}

/** Formats entry dates without fabricating missing start dates or leaving trailing dashes. */
export function formatEntryDateRange(options: {
  startDate?: string | null;
  endDate?: string | null;
  isCurrent?: boolean;
  yearLabel?: string | null;
}): string | null {
  const explicitYearLabel = options.yearLabel?.trim();
  if (explicitYearLabel) return explicitYearLabel;

  const start = options.startDate?.trim() || "";
  const end = options.isCurrent ? "Present" : options.endDate?.trim() || "";

  if (start && end) return `${start} – ${end}`;
  if (start) return start;
  if (end) return end;
  return null;
}

export interface ProfileDraft {
  full_name: string;
  email: string;
  phone: string;
  location: string;
  linkedin_url: string;
  github_url: string;
  portfolio_url: string;
  social_links: SocialLinkEntry[];
  summary: string;
  languages: LanguageEntry[];
}

export function profileToDraft(profile: Profile): ProfileDraft {
  return {
    full_name: profile.full_name ?? "",
    email: profile.email ?? "",
    phone: profile.phone ?? "",
    location: profile.location ?? "",
    linkedin_url: profile.linkedin_url ?? "",
    github_url: profile.github_url ?? "",
    portfolio_url: profile.portfolio_url ?? "",
    social_links: (profile.social_links ?? []).map((entry) => ({
      id: entry.id,
      label: entry.label ?? "",
      url: entry.url ?? "",
    })),
    summary: profile.summary ?? "",
    languages: (profile.languages ?? []).map((entry) => ({
      ...(entry.id ? { id: entry.id } : {}),
      name: entry.name ?? "",
      proficiency: entry.proficiency ?? "Fluent",
    })),
  };
}

export function normalizeUrlInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return normalizeImportedUrl(trimmed) ?? trimmed;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmailField(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return EMAIL_RE.test(trimmed) ? null : "Enter a valid email address.";
}

export function validatePhoneField(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const digits = trimmed.replace(/\D/g, "");
  if (/[^+\d\s().-]/.test(trimmed) || digits.length < 7 || digits.length > 15) {
    return "Enter a valid phone number (7–15 digits, e.g. +1 555 234 5678).";
  }
  return null;
}

export function validateResumeTitle(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return "Resume title cannot be blank.";
  if (trimmed.length > 120) return "Keep resume titles under 120 characters.";
  return null;
}

export function validateUrlField(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return normalizeImportedUrl(trimmed)
    ? null
    : "Enter a valid website URL (e.g. https://example.com).";
}

const MONTHS: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function parseSortableYearMonth(raw: string | null | undefined): number | null {
  const text = raw?.trim();
  if (!text) return null;
  if (/^\d{4}$/.test(text)) {
    return Number(text) * 12;
  }
  const match = /^([a-z]+)\s+(\d{4})$/i.exec(text);
  if (match) {
    const monthIdx = MONTHS[match[1].toLowerCase()];
    if (monthIdx !== undefined) {
      return Number(match[2]) * 12 + monthIdx;
    }
  }
  const iso = /^(\d{4})-(\d{2})/.exec(text);
  if (iso) {
    return Number(iso[1]) * 12 + Math.max(0, Math.min(11, Number(iso[2]) - 1));
  }
  return null;
}

export function validateDateRange(
  startDate: string,
  endDate: string,
  isCurrent: boolean
): string | null {
  if (isCurrent || !startDate.trim() || !endDate.trim()) return null;
  const startVal = parseSortableYearMonth(startDate);
  const endVal = parseSortableYearMonth(endDate);
  if (startVal !== null && endVal !== null && endVal < startVal) {
    return "End date cannot be earlier than start date.";
  }
  return null;
}

export function normalizeSkillName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function countPrimaryAndSocialLinks(draft: ProfileDraft): number {
  let count = 0;
  if (draft.portfolio_url.trim()) count += 1;
  if (draft.github_url.trim()) count += 1;
  if (draft.linkedin_url.trim()) count += 1;
  count += draft.social_links.filter((link) => link.url.trim().length > 0).length;
  return count;
}

export function countTechnicalSkills(items: MasterBankItem[]): number {
  const skillCategories = items.filter((item) => item.item_type === "skill");
  if (skillCategories.length === 0) return 0;
  const totalTags = skillCategories.reduce((sum, item) => sum + item.tags.length, 0);
  return totalTags > 0 ? totalTags : skillCategories.length;
}

export function validateProfileDraft(draft: ProfileDraft): {
  emailError: string | null;
  phoneError: string | null;
  portfolioError: string | null;
  githubError: string | null;
  linkedinError: string | null;
  socialLinkErrors: Record<string, string | null>;
  summaryError: string | null;
  hasErrors: boolean;
} {
  const emailError = validateEmailField(draft.email);
  const phoneError = validatePhoneField(draft.phone);
  const portfolioError = validateUrlField(draft.portfolio_url);
  const githubError = validateUrlField(draft.github_url);
  const linkedinError = validateUrlField(draft.linkedin_url);
  const summaryError =
    draft.summary.trim().length > 2500
      ? "Summary must be 2,500 characters or fewer."
      : null;

  const socialLinkErrors: Record<string, string | null> = {};
  const seenUrls = new Set<string>();
  for (const url of [draft.portfolio_url, draft.github_url, draft.linkedin_url]) {
    const norm = normalizeImportedUrl(url);
    if (norm) seenUrls.add(norm.toLowerCase());
  }
  for (const link of draft.social_links) {
    const err = validateUrlField(link.url);
    if (err) {
      socialLinkErrors[link.id] = err;
      continue;
    }
    const norm = normalizeImportedUrl(link.url);
    if (norm && seenUrls.has(norm.toLowerCase())) {
      socialLinkErrors[link.id] = "This link URL already exists in your profile.";
    } else {
      if (norm) seenUrls.add(norm.toLowerCase());
      socialLinkErrors[link.id] = null;
    }
  }

  const hasSocialErrors = Object.values(socialLinkErrors).some(Boolean);
  return {
    emailError,
    phoneError,
    portfolioError,
    githubError,
    linkedinError,
    socialLinkErrors,
    summaryError,
    hasErrors: Boolean(
      emailError ||
        phoneError ||
        portfolioError ||
        githubError ||
        linkedinError ||
        summaryError ||
        hasSocialErrors
    ),
  };
}

function comparableProfileSnapshot(d: ProfileDraft) {
  return {
    full_name: d.full_name.trim(),
    email: d.email.trim(),
    phone: d.phone.trim(),
    location: d.location.trim(),
    linkedin_url: normalizeUrlInput(d.linkedin_url),
    github_url: normalizeUrlInput(d.github_url),
    portfolio_url: normalizeUrlInput(d.portfolio_url),
    social_links: d.social_links.map((s) => ({
      id: s.id,
      label: s.label.trim(),
      url: normalizeUrlInput(s.url),
    })),
    summary: d.summary.trim(),
    languages: d.languages.map((l) => ({
      name: l.name.trim(),
      proficiency: l.proficiency.trim() || "Fluent",
    })),
  };
}

export function isDraftEqual(a: ProfileDraft, b: ProfileDraft): boolean {
  return (
    JSON.stringify(comparableProfileSnapshot(a)) ===
    JSON.stringify(comparableProfileSnapshot(b))
  );
}
