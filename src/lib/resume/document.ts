import type { ParsedResumeDraft } from "@/lib/ai/schemas";
import { RESUME_SECTIONS, type MasterBankItem, type ResumeLayout, type ResumeTemplateId, type TailoredResumeContent } from "@/types/resume";

export const ENTRY_SECTIONS = {
  experience: ["Work experience", "experience"],
  projects: ["Projects", "project"],
  education: ["Education", "education"],
  skills: ["Technical and soft skills", "skill"],
  certifications: ["Certifications", "certification"],
  achievements: ["Achievements", "achievement"],
  volunteer: ["Volunteer experience", "volunteer"],
  publications: ["Publications", "publication"],
} as const;

export type EntrySection = keyof typeof ENTRY_SECTIONS;

export const DEFAULT_RESUME_LAYOUT: ResumeLayout = {
  section_order: [],
  hidden_sections: [],
  font: "default",
  font_size: 10.5,
  accent_color: "#4c237a",
  margin_mm: 14,
  section_gap: 14,
  line_height: 1.42,
  entry_gap: 10,
  paragraph_gap: 4,
  heading_scale: 1.06,
  paper_size: "a4",
};

export function fitModeFromSpacing(
  mode: "auto" | "compact" | "standard" | "relaxed"
): NonNullable<ResumeLayout["fit_mode"]> {
  if (mode === "auto") return "smart";
  if (mode === "compact") return "compact";
  return "manual";
}

/**
 * Resets typography, margins, spacing, and accent color back to defaults
 * while preserving user-configured section ordering and hidden sections.
 */
export function resetFormattingLayout(current?: ResumeLayout): ResumeLayout {
  return {
    ...DEFAULT_RESUME_LAYOUT,
    fit_mode: "smart",
    section_order: current?.section_order ?? [],
    hidden_sections: current?.hidden_sections ?? [],
  };
}

const preferredOrder: Partial<Record<ResumeTemplateId, string[]>> = {
  technical: ["summary", "skills", "experience", "projects"],
  student: ["summary", "education", "projects", "skills", "experience"],
  executive: ["summary", "achievements", "experience"],
  creative: ["summary", "projects", "experience"],
};

export function resumeSectionIds(content: TailoredResumeContent, template?: ResumeTemplateId): string[] {
  const available = [...RESUME_SECTIONS, ...(content.custom_sections ?? []).map((section) => section.id)];
  const explicit = content.layout?.section_order;
  const order = explicit?.length ? explicit : template ? preferredOrder[template] ?? [] : [];
  return [...new Set([...order, ...available])].filter((id) => available.includes(id));
}

export function resumeSectionName(content: TailoredResumeContent, id: string) {
  if (id === "summary") return "Professional summary";
  if (id === "languages") return "Languages";
  if (Object.hasOwn(ENTRY_SECTIONS, id)) return ENTRY_SECTIONS[id as EntrySection][0];
  return content.custom_sections?.find((section) => section.id === id)?.title ?? "Custom section";
}

export function emptyResume(name = ""): TailoredResumeContent {
  return {
    contact: {
      full_name: name, email: null, phone: null, location: null,
      linkedin_url: null, github_url: null, portfolio_url: null,
    },
    qr_target_url: null, summary: "", experience: [], education: [], projects: [],
    skills: [], certifications: [], achievements: [], languages: [], volunteer: [], publications: [],
  };
}

export function newResumeEntry(userId: string, type: MasterBankItem["item_type"], title: string, position: number): MasterBankItem {
  const now = new Date().toISOString();
  return { id: crypto.randomUUID(), user_id: userId, item_type: type, title, subtitle: null, location: null,
    start_date: null, end_date: null, is_current: false, bullets: [], tags: [], metadata: {},
    sort_order: position, created_at: now, updated_at: now };
}

export function resumeFromImport(draft: ParsedResumeDraft, userId: string): TailoredResumeContent {
  const { summary, languages, ...contact } = draft.profile;
  const content: TailoredResumeContent = { ...emptyResume(), contact, summary: summary ?? "", languages };
  for (const key of Object.keys(ENTRY_SECTIONS) as EntrySection[]) {
    content[key] = draft.items.filter((item) => item.item_type === ENTRY_SECTIONS[key][1]).map((item, index) => ({
      ...newResumeEntry(userId, item.item_type, item.title, index), ...item, sort_order: index,
      subtitle: item.subtitle ?? null, location: item.location ?? null,
      start_date: item.start_date ?? null, end_date: item.end_date ?? null,
    }));
  }
  return content;
}
