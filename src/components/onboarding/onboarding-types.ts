import type { MasterBankItemInput } from "@/lib/api/client";
import type {
  MasterBankItemType,
} from "@/types/resume";

export type OnboardingBeat = 1 | 2 | 3;

export interface EditableCareerEntry {
  localId: string;
  item_type: MasterBankItemType;
  title: string;
  subtitle: string;
  location: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  bulletsText: string;
  tagsText: string;
  live_url: string;
  github_url: string;
  gpa_or_score: string;
  year_label: string;
}

export interface SectionConfig {
  type: MasterBankItemType;
  heading: string;
  addLabel: string;
  titleLabel: string;
  titlePlaceholder: string;
  subtitleLabel?: string;
  subtitlePlaceholder?: string;
  showLocation?: boolean;
  showDates?: boolean;
  showBullets?: boolean;
  showTags?: boolean;
  showProjectLinks?: boolean;
  showAcademicMeta?: boolean;
  showYearMeta?: boolean;
}

export const CAREER_SECTION_MAP: Record<MasterBankItemType, SectionConfig> = {
  experience: {
    type: "experience",
    heading: "Work Experience",
    addLabel: "Add Experience",
    titleLabel: "Role / Job Title *",
    titlePlaceholder: "e.g., Software Engineer",
    subtitleLabel: "Company / Organization",
    subtitlePlaceholder: "e.g., SkillBridge",
    showLocation: true,
    showDates: true,
    showBullets: true,
    showTags: true,
  },
  project: {
    type: "project",
    heading: "Projects",
    addLabel: "Add Project",
    titleLabel: "Project Name *",
    titlePlaceholder: "e.g., Resume Studio",
    subtitleLabel: "Tagline / Stack Summary",
    subtitlePlaceholder: "e.g., Next.js + Postgres",
    showDates: true,
    showBullets: true,
    showTags: true,
    showProjectLinks: true,
  },
  education: {
    type: "education",
    heading: "Education",
    addLabel: "Add Education",
    titleLabel: "Degree / Program *",
    titlePlaceholder: "e.g., B.Tech in Computer Science",
    subtitleLabel: "University / Institution",
    subtitlePlaceholder: "e.g., Institute of Technology",
    showLocation: true,
    showDates: true,
    showAcademicMeta: true,
    showBullets: true,
  },
  skill: {
    type: "skill",
    heading: "Technical Skills",
    addLabel: "Add Skill Group",
    titleLabel: "Category Name *",
    titlePlaceholder: "e.g., Core Skills",
    showTags: true,
  },
  certification: {
    type: "certification",
    heading: "Certifications",
    addLabel: "Add Certification",
    titleLabel: "Certification Title *",
    titlePlaceholder: "e.g., AWS Cloud Practitioner",
    subtitleLabel: "Issuing Organization",
    subtitlePlaceholder: "e.g., Amazon Web Services",
    showYearMeta: true,
  },
  achievement: {
    type: "achievement",
    heading: "Achievements",
    addLabel: "Add Achievement",
    titleLabel: "Achievement / Award *",
    titlePlaceholder: "e.g., National Hackathon Winner",
    subtitleLabel: "Event / Organizer",
    subtitlePlaceholder: "e.g., Smart India Hackathon",
    showYearMeta: true,
    showBullets: true,
  },
  volunteer: {
    type: "volunteer",
    heading: "Volunteer experience",
    addLabel: "Add Volunteer Role",
    titleLabel: "Role *",
    titlePlaceholder: "Volunteer Lead",
    subtitleLabel: "Organization",
    subtitlePlaceholder: "Community organization",
    showLocation: true,
    showDates: true,
    showBullets: true,
  },
  publication: {
    type: "publication",
    heading: "Publications",
    addLabel: "Add Publication",
    titleLabel: "Publication Title *",
    titlePlaceholder: "Paper or article title",
    subtitleLabel: "Publisher / Journal",
    subtitlePlaceholder: "IEEE, ACM, or blog",
    showDates: true,
    showBullets: true,
  },
};

export const EXTRACTION_STAGES = [
  "Reading your career story…",
  "Organizing roles, projects & skills…",
  "Crafting your Auto-Fit Base Resume…",
] as const;

export function makeLocalId(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `entry-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function emptyEntry(type: MasterBankItemType): EditableCareerEntry {
  return {
    localId: makeLocalId(),
    item_type: type,
    title: "",
    subtitle: "",
    location: "",
    start_date: "",
    end_date: "",
    is_current: false,
    bulletsText: "",
    tagsText: "",
    live_url: "",
    github_url: "",
    gpa_or_score: "",
    year_label: "",
  };
}

export function toEditableEntry(item: MasterBankItemInput): EditableCareerEntry {
  return {
    localId: makeLocalId(),
    item_type: item.item_type,
    title: item.title ?? "",
    subtitle: item.subtitle ?? "",
    location: item.location ?? "",
    start_date: item.start_date ?? "",
    end_date: item.end_date ?? "",
    is_current: Boolean(item.is_current),
    bulletsText: (item.bullets ?? []).join("\n"),
    tagsText: (item.tags ?? []).join(", "),
    live_url: item.metadata?.live_url ?? "",
    github_url: item.metadata?.github_url ?? "",
    gpa_or_score: item.metadata?.gpa_or_score ?? "",
    year_label: item.metadata?.year_label ?? item.end_date ?? "",
  };
}

export function toApiItem(
  entry: EditableCareerEntry,
  sortOrder: number
): MasterBankItemInput | null {
  const title = entry.title.trim();
  if (!title) return null;

  const bullets = entry.bulletsText
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const tags = entry.tagsText
    .split(",")
    .map((t) => t.trim())
    .filter((t) => t.length > 0);

  return {
    item_type: entry.item_type,
    title,
    subtitle: entry.subtitle.trim() || null,
    location: entry.location.trim() || null,
    start_date: entry.start_date.trim() || null,
    end_date: entry.is_current ? null : entry.end_date.trim() || null,
    is_current: entry.is_current,
    bullets,
    tags,
    metadata: {
      ...(entry.live_url.trim() ? { live_url: entry.live_url.trim() } : {}),
      ...(entry.github_url.trim() ? { github_url: entry.github_url.trim() } : {}),
      ...(entry.gpa_or_score.trim()
        ? { gpa_or_score: entry.gpa_or_score.trim() }
        : {}),
      ...(entry.year_label.trim() ? { year_label: entry.year_label.trim() } : {}),
    },
    sort_order: sortOrder,
  };
}

export function toTitleCaseFirstName(rawName: string | null | undefined): string {
  const token = rawName?.trim().split(/\s+/)[0] ?? "";
  if (!token) return "";
  return token.charAt(0).toUpperCase() + token.slice(1).toLowerCase();
}

export interface OnboardingProfileContactFields {
  phone: string;
  location: string;
  githubUrl: string;
  linkedinUrl: string;
  portfolioUrl: string;
  summary: string;
}

export interface ParsedOnboardingProfileInput {
  phone?: string | null;
  location?: string | null;
  github_url?: string | null;
  linkedin_url?: string | null;
  portfolio_url?: string | null;
  summary?: string | null;
}

/** Merges AI-extracted contact/summary fields without overwriting non-empty user inputs. */
export function mergeExtractedOnboardingFields(
  current: OnboardingProfileContactFields,
  parsed: ParsedOnboardingProfileInput
): OnboardingProfileContactFields {
  return {
    phone: parsed.phone?.trim() || current.phone,
    location: parsed.location?.trim() || current.location,
    githubUrl: parsed.github_url?.trim() || current.githubUrl,
    linkedinUrl: parsed.linkedin_url?.trim() || current.linkedinUrl,
    portfolioUrl: parsed.portfolio_url?.trim() || current.portfolioUrl,
    summary: parsed.summary?.trim() || current.summary,
  };
}
