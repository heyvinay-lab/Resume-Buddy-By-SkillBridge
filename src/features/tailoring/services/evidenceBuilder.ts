import type { CareerEvidence } from "@/features/tailoring/schemas";
import { ENTRY_SECTIONS, type EntrySection } from "@/lib/resume/document";
import type {
  MasterBankItem,
  Profile,
  TailoredResumeContent,
} from "@/types/resume";

const METRIC_RE =
  /[$€£₹]?\d[\d,]*(?:\.\d+)?\s*(?:%|x|k|m|b|\+|ms|s|hrs?|hours?|days?|users?|clients?|accounts?)/gi;

function extractMetricsFromStrings(texts: string[]): string[] {
  const out = new Set<string>();
  for (const text of texts) {
    for (const match of text.match(METRIC_RE) ?? []) {
      out.add(match.trim());
    }
  }
  return [...out].slice(0, 12);
}

/**
 * Builds the authoritative `CareerEvidence[]` pool from the base resume AND the
 * user's permanent Career Profile (`master_bank_items`), while strictly honoring:
 * - hidden sections (`content.layout.hidden_sections`)
 * - hidden entries (`metadata.visible === false`)
 * - explicitly excluded entry IDs
 * - privacy boundaries (excludes credentials/unnecessary PII)
 */
export function buildCareerEvidencePool(params: {
  profile: Profile;
  careerProfileItems: MasterBankItem[];
  baseContent?: TailoredResumeContent | null;
  excludedEntryIds?: string[];
}): {
  evidence: CareerEvidence[];
  mergedSourceContent: TailoredResumeContent;
  hiddenSections: Set<string>;
  visibleItemMap: Map<string, MasterBankItem>;
} {
  const { profile, careerProfileItems, baseContent, excludedEntryIds = [] } = params;
  const hiddenSections = new Set(baseContent?.layout?.hidden_sections ?? []);
  const excludedSet = new Set(excludedEntryIds);
  const groups = Object.keys(ENTRY_SECTIONS) as EntrySection[];

  const mergedSourceContent: TailoredResumeContent = baseContent
    ? structuredClone(baseContent)
    : {
        contact: {
          full_name: profile.full_name,
          email: profile.email,
          phone: profile.phone,
          location: profile.location,
          linkedin_url: profile.linkedin_url,
          github_url: profile.github_url,
          portfolio_url: profile.portfolio_url,
          ...(profile.social_links?.length ? { social_links: profile.social_links } : {}),
        },
        qr_target_url: profile.portfolio_url ?? profile.linkedin_url ?? null,
        summary: profile.summary ?? "",
        experience: [],
        projects: [],
        education: [],
        skills: [],
        certifications: [],
        achievements: [],
        languages: profile.languages ?? [],
        volunteer: [],
        publications: [],
      };

  // Merge verified Career Profile items missing from a selected base resume ONLY if
  // that section isn't hidden and the user hasn't hidden/excluded that entry.
  const baseHiddenIds = new Set<string>();
  const basePresentIds = new Set<string>();
  if (baseContent) {
    for (const key of groups) {
      if (hiddenSections.has(key)) {
        mergedSourceContent[key] = [];
        continue;
      }
      mergedSourceContent[key] = (baseContent[key] ?? []).filter((item) => {
        basePresentIds.add(item.id);
        if (item.metadata?.visible === false || excludedSet.has(item.id)) {
          baseHiddenIds.add(item.id);
          return false;
        }
        return true;
      });
    }
    if (hiddenSections.has("summary")) mergedSourceContent.summary = "";
    if (hiddenSections.has("languages")) mergedSourceContent.languages = [];
  }

  for (const cpItem of careerProfileItems) {
    if (baseHiddenIds.has(cpItem.id) || excludedSet.has(cpItem.id)) continue;
    if (cpItem.metadata?.visible === false) continue;

    const sectionKey = (
      groups.find((g) => ENTRY_SECTIONS[g][1] === cpItem.item_type) ?? "experience"
    ) as EntrySection;
    if (hiddenSections.has(sectionKey)) continue;

    if (!basePresentIds.has(cpItem.id)) {
      const targetList = mergedSourceContent[sectionKey] ?? [];
      targetList.push(structuredClone(cpItem));
      mergedSourceContent[sectionKey] = targetList;
      basePresentIds.add(cpItem.id);
    }
  }

  const evidence: CareerEvidence[] = [];
  const visibleItemMap = new Map<string, MasterBankItem>();

  const summary = hiddenSections.has("summary") ? "" : mergedSourceContent.summary;
  if (summary.trim()) {
    evidence.push({
      id: "ev-summary",
      sourceSection: "summary",
      sourceEntryId: "summary",
      title: "Professional Summary",
      subtitle: null,
      statement: summary.trim(),
      technologies: [],
      responsibilities: [summary.trim()],
      verifiedMetrics: extractMetricsFromStrings([summary]),
      userConfirmed: true,
    });
  }

  if (!hiddenSections.has("languages") && mergedSourceContent.languages.length > 0) {
    const langStatement = mergedSourceContent.languages
      .filter((l) => l.name.trim())
      .map((l) => `${l.name}${l.proficiency ? ` (${l.proficiency})` : ""}`)
      .join(", ");
    if (langStatement) {
      evidence.push({
        id: "ev-languages",
        sourceSection: "languages",
        sourceEntryId: "languages",
        title: "Spoken / Written Languages",
        subtitle: null,
        statement: langStatement,
        technologies: mergedSourceContent.languages.map((l) => l.name.trim()).filter(Boolean),
        responsibilities: [],
        verifiedMetrics: [],
        userConfirmed: true,
      });
    }
  }

  for (const key of groups) {
    if (hiddenSections.has(key)) continue;
    const entries = (mergedSourceContent[key] ?? []).filter(
      (item) =>
        item.metadata?.visible !== false &&
        !excludedSet.has(item.id) &&
        Boolean(item.title.trim() || item.bullets.some(Boolean) || item.tags.some(Boolean))
    );

    for (const item of entries) {
      visibleItemMap.set(item.id, item);
      const statement = [
        item.title,
        item.subtitle,
        item.bullets.join(" "),
        item.tags.join(", "),
      ]
        .filter(Boolean)
        .join(" — ");

      evidence.push({
        id: `ev-${item.id}`,
        sourceSection: key,
        sourceEntryId: item.id,
        title: item.title,
        subtitle: item.subtitle,
        statement: statement.slice(0, 2500),
        technologies: item.tags.filter(Boolean).slice(0, 40),
        responsibilities: item.bullets.filter(Boolean).slice(0, 20),
        verifiedMetrics: extractMetricsFromStrings([
          ...item.bullets,
          item.metadata?.gpa_or_score ?? "",
        ]),
        startDate: item.start_date,
        endDate: item.end_date,
        isCurrent: item.is_current,
        userConfirmed: true,
      });
    }
  }

  return {
    evidence,
    mergedSourceContent,
    hiddenSections,
    visibleItemMap,
  };
}
