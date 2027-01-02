import { formatLinkLabel, normalizeImportedUrl } from "@/lib/resume/links";
import type { MasterBankItem, TailoredResumeContact } from "@/types/resume";

/**
 * Formats a project heading (`title – subtitle`) while avoiding duplicate suffix
 * rendering when `title` already contains or ends with `subtitle` (case-insensitive).
 */
export function formatProjectHeading(
  title: string,
  subtitle: string | null | undefined
): string {
  const cleanTitle = title.trim();
  const cleanSubtitle = subtitle?.trim() ?? "";

  if (!cleanSubtitle) {
    return cleanTitle;
  }

  if (cleanTitle.toLowerCase().includes(cleanSubtitle.toLowerCase())) {
    return cleanTitle;
  }

  return `${cleanTitle} – ${cleanSubtitle}`;
}

/**
 * Uniformly formats date ranges across templates, preserving end-date-only
 * education/certification entries (`endDate`) without silent omission.
 */
export function formatResumeDateRange(
  item: Pick<MasterBankItem, "start_date" | "end_date" | "is_current" | "metadata">
): string {
  const explicitYear =
    typeof item.metadata?.year_label === "string" ? item.metadata.year_label.trim() : "";
  if (explicitYear) return explicitYear;

  const start = item.start_date?.trim() || null;
  const end = item.end_date?.trim() || null;

  if (!start && !end && !item.is_current) return "";
  if (start && item.is_current) {
    if (end && /^(present|current|ongoing)$/i.test(end)) {
      return `${start} – Present`;
    }
    return `${start} – Present`;
  }
  if (start && end) {
    if (start.toLowerCase() === end.toLowerCase()) return end;
    return `${start} – ${end}`;
  }
  if (end) return end;
  return start ?? "";
}

export interface SafeResumeLink {
  label: string;
  url: string;
  display: string;
}

/**
 * Collects validated external contact links in consistent reading order
 * (Portfolio, LinkedIn, GitHub, plus custom social links), rejecting unsafe schemes.
 */
export function collectSafeResumeLinks(
  contact: TailoredResumeContact
): SafeResumeLink[] {
  const raw = [
    { label: "Portfolio", url: contact.portfolio_url },
    { label: "LinkedIn", url: contact.linkedin_url },
    { label: "GitHub", url: contact.github_url },
    ...(contact.social_links ?? []),
  ];

  const seen = new Set<string>();
  const out: SafeResumeLink[] = [];
  for (const entry of raw) {
    const safe = normalizeImportedUrl(entry.url);
    if (!safe || seen.has(safe)) continue;
    seen.add(safe);
    out.push({
      label: entry.label?.trim() || formatLinkLabel(safe),
      url: safe,
      display: formatLinkLabel(safe),
    });
  }
  return out;
}
