import { appearsInSource } from "@/lib/ai/grounding";
import type { ParsedResumeDraft } from "@/lib/ai/schemas";
import { normalizeImportedUrl } from "@/lib/resume/links";

export function verifyImportedDraft(draft: ParsedResumeDraft, source: string): ParsedResumeDraft {
  const present = (value: string | null | undefined): value is string => appearsInSource(source, value);
  const keep = (value: string | null | undefined) => present(value) ? value : null;
  const hasCurrentMarkerInSource =
    /\b(?:present|current|ongoing|till date|to date)\b/i.test(source);
  const url = (value: string | null | undefined): string | null => {
    const normalized = normalizeImportedUrl(value);
    if (!normalized) return null;
    const withoutSlash = normalized.replace(/\/+$/, "");
    const bare = withoutSlash.replace(/^https?:\/\//i, "");
    const withoutWww = bare.replace(/^www\./i, "");
    return present(normalized) || present(withoutSlash) || present(bare) || present(withoutWww)
      ? normalized
      : null;
  };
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
      const liveUrl = url(item.metadata.live_url);
      const githubUrl = url(item.metadata.github_url);
      const secondaryGithubUrl = url(item.metadata.secondary_github_url);
      const metadata = {
        ...(liveUrl ? { live_url: liveUrl } : {}),
        ...(githubUrl ? { github_url: githubUrl } : {}),
        ...(secondaryGithubUrl ? { secondary_github_url: secondaryGithubUrl } : {}),
        ...(present(item.metadata.issuer) ? { issuer: item.metadata.issuer } : {}),
        ...(present(item.metadata.year_label) ? { year_label: item.metadata.year_label } : {}),
        ...(present(item.metadata.gpa_or_score) ? { gpa_or_score: item.metadata.gpa_or_score } : {}),
      };
      return [{
        ...item, title, tags, metadata,
        subtitle: keep(item.subtitle), location: keep(item.location),
        start_date: keep(item.start_date), end_date: keep(item.end_date),
        is_current:
          item.is_current &&
          ((!item.end_date && hasCurrentMarkerInSource) ||
            Boolean(
              item.end_date &&
                /^(present|current|ongoing|till date|to date)$/i.test(item.end_date) &&
                present(item.end_date)
            )),
        bullets: item.bullets.filter(present),
      }];
    }),
  };
}
