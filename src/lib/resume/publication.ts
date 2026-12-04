import { z } from "zod";
import { emptyResume, ENTRY_SECTIONS, type EntrySection } from "@/lib/resume/document";
import { safeResumeUrl } from "@/lib/resume/links";
import type { MasterBankItem, ResumeTemplateId, SpacingMode, TailoredResume, TailoredResumeContent } from "@/types/resume";

export const CONTACT_OPTIONS = [
  ["full_name", "Name"], ["email", "Email"], ["phone", "Phone"], ["location", "Location"],
  ["linkedin_url", "LinkedIn"], ["github_url", "GitHub"], ["portfolio_url", "Portfolio"], ["social_links", "Other links"],
] as const;
const contactFields = CONTACT_OPTIONS.map(([key]) => key);
type ContactField = typeof contactFields[number];

export const PublicationSettingsSchema = z.object({
  mode: z.enum(["fixed", "live"]),
  contacts: z.array(z.enum(contactFields)).max(contactFields.length),
  pdf: z.boolean(),
  index: z.boolean(),
}).strict();

export type PublicationSettings = z.infer<typeof PublicationSettingsSchema>;

export const DEFAULT_PUBLICATION: PublicationSettings = {
  mode: "fixed", contacts: ["full_name"], pdf: false, index: false,
};

export const PublicationCommandSchema = z.object({
  action: z.enum(["publish", "unpublish", "revoke", "rotate", "settings"]),
  settings: PublicationSettingsSchema.optional(),
}).strict();

export interface PublishedDocument {
  template_id: ResumeTemplateId;
  spacing_mode: SpacingMode;
  tailored_content: TailoredResumeContent;
}

export interface PublicationSummary {
  slug: string;
  published: boolean;
  settings: PublicationSettings;
}

export interface PublicationRow extends PublicationSummary {
  resume_id: string;
  snapshot: PublishedDocument | null;
  updated_at: string;
}

function publicEntry(item: MasterBankItem, id: string): MasterBankItem {
  return {
    id, user_id: "", item_type: item.item_type, title: item.title, subtitle: item.subtitle,
    location: item.location, start_date: item.start_date, end_date: item.end_date,
    is_current: item.is_current, bullets: item.bullets, tags: item.tags,
    metadata: {
      live_url: safeResumeUrl(item.metadata.live_url),
      github_url: safeResumeUrl(item.metadata.github_url),
      secondary_github_url: safeResumeUrl(item.metadata.secondary_github_url),
      gpa_or_score: item.metadata.gpa_or_score,
      issuer: item.metadata.issuer,
      year_label: item.metadata.year_label,
    },
    sort_order: 0, created_at: "", updated_at: "",
  };
}

export function projectPublication(resume: Pick<TailoredResume, keyof PublishedDocument>, settings: PublicationSettings): PublishedDocument {
  const source = resume.tailored_content;
  const allow = (field: ContactField) => settings.contacts.includes(field);
  const hidden = new Set(source.layout?.hidden_sections ?? []);
  const content = emptyResume(allow("full_name") ? source.contact.full_name : "");
  content.contact.email = allow("email") ? source.contact.email : null;
  content.contact.phone = allow("phone") ? source.contact.phone : null;
  content.contact.location = allow("location") ? source.contact.location : null;
  for (const field of ["linkedin_url", "github_url", "portfolio_url"] as const) {
    content.contact[field] = allow(field) ? safeResumeUrl(source.contact[field]) ?? null : null;
  }
  if (allow("social_links")) {
    content.contact.social_links = source.contact.social_links?.flatMap(({ label, url }, index) => {
      const safe = safeResumeUrl(url);
      return safe ? [{ id: `link-${index}`, label, url: safe }] : [];
    });
  }

  content.summary = hidden.has("summary") ? "" : source.summary;
  content.languages = hidden.has("languages") ? [] : source.languages.filter((entry) => entry.name)
    .map(({ name, proficiency }) => ({ name, proficiency }));
  for (const key of Object.keys(ENTRY_SECTIONS) as EntrySection[]) {
    if (!hidden.has(key)) {
      content[key] = (source[key] ?? []).filter((item) => item.metadata.visible !== false &&
        (item.title || item.subtitle || item.bullets.some(Boolean) || item.tags.some(Boolean)))
        .map((item, index) => publicEntry(item, `${key}-${index}`));
    }
  }
  const idMap = new Map<string, string>();
  content.custom_sections = source.custom_sections?.flatMap((section, index) => {
    if (hidden.has(section.id)) return [];
    const id = `custom-${index}`;
    idMap.set(section.id, id);
    return [{ id, title: section.title, entries: section.entries
      .map(({ title, description }, entryIndex) => ({ id: `entry-${entryIndex}`, title, description })) }];
  });
  if (source.layout) {
    content.layout = { ...source.layout,
      hidden_sections: [],
      section_order: source.layout.section_order.filter((id) => !hidden.has(id)).map((id) => idMap.get(id) ?? id),
    };
  }
  return { template_id: resume.template_id, spacing_mode: resume.spacing_mode, tailored_content: content };
}
