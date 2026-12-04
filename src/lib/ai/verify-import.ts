import { appearsInSource } from "@/lib/ai/grounding";
import type { ParsedResumeDraft } from "@/lib/ai/schemas";
import { safeResumeUrl } from "@/lib/resume/links";

export function verifyImportedDraft(draft: ParsedResumeDraft, source: string): ParsedResumeDraft {
  const present = (value: string | null | undefined): value is string => appearsInSource(source, value);
  const keep = (value: string | null | undefined) => present(value) ? value : null;
  const url = (value: string | null) => present(value) && safeResumeUrl(value) ? value : null;
  const profile = draft.profile;

  return {
    profile: {
      full_name: keep(profile.full_name) ?? "",
      email: keep(profile.email),
      phone: keep(profile.phone),
      location: keep(profile.location),
      linkedin_url: url(profile.linkedin_url),
      github_url: url(profile.github_url),
      portfolio_url: url(profile.portfolio_url),
      summary: keep(profile.summary),
      languages: profile.languages.filter((language) => present(language.name) && present(language.proficiency)),
    },
    items: draft.items.flatMap((item) => {
      const tags = item.tags.filter(present);
      const title = keep(item.title) ?? (item.item_type === "skill" && tags.length ? "Skills" : "");
      if (!title) return [];
      const metadata = {
        ...(item.metadata.live_url && url(item.metadata.live_url) ? { live_url: item.metadata.live_url } : {}),
        ...(item.metadata.github_url && url(item.metadata.github_url) ? { github_url: item.metadata.github_url } : {}),
        ...(present(item.metadata.issuer) ? { issuer: item.metadata.issuer } : {}),
        ...(present(item.metadata.year_label) ? { year_label: item.metadata.year_label } : {}),
        ...(present(item.metadata.gpa_or_score) ? { gpa_or_score: item.metadata.gpa_or_score } : {}),
      };
      return [{
        ...item, title, tags, metadata,
        subtitle: keep(item.subtitle), location: keep(item.location),
        start_date: keep(item.start_date), end_date: keep(item.end_date),
        is_current: item.is_current && Boolean(item.end_date && /^(present|current|ongoing)$/i.test(item.end_date) && present(item.end_date)),
        bullets: item.bullets.filter(present),
      }];
    }),
  };
}
