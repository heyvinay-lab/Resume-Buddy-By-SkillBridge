import type { EntrySection } from "@/lib/resume/document";
import type {
  MasterBankItem,
  ResumeLayout,
  TailoredResumeContent,
} from "@/types/resume";

/**
 * Returns the configured hidden section identifiers as a lookup set.
 */
export function getHiddenSectionSet(
  layout?: Pick<ResumeLayout, "hidden_sections"> | null
): Set<string> {
  return new Set(layout?.hidden_sections ?? []);
}

/**
 * Checks whether a resume entry carries any non-empty content fields.
 */
export function hasEntryContent(item: MasterBankItem): boolean {
  return Boolean(
    item.title.trim() ||
      item.subtitle?.trim() ||
      item.bullets.some((b) => b.trim()) ||
      item.tags.some((t) => t.trim())
  );
}

/**
 * Filters section items to those currently visible (`metadata.visible !== false`),
 * optionally excluding empty placeholder entries for analytics and fit counting.
 */
export function filterVisibleEntries(
  items: readonly MasterBankItem[] | undefined | null,
  options?: { requireContent?: boolean }
): MasterBankItem[] {
  const list = items ?? [];
  const requireContent = options?.requireContent ?? false;
  return list.filter(
    (item) =>
      item.metadata?.visible !== false &&
      (!requireContent || hasEntryContent(item))
  );
}

/**
 * Returns visible entries for a built-in entry section, honoring hidden-section settings
 * when `respectSectionHidden` is enabled.
 */
export function getVisibleSectionEntries(
  content: TailoredResumeContent,
  section: EntrySection,
  options?: { respectSectionHidden?: boolean; requireContent?: boolean }
): MasterBankItem[] {
  if (
    options?.respectSectionHidden &&
    getHiddenSectionSet(content.layout).has(section)
  ) {
    return [];
  }
  return filterVisibleEntries(content[section], {
    requireContent: options?.requireContent,
  });
}

/**
 * Returns visible custom sections, optionally requiring at least one non-empty entry.
 */
export function getVisibleCustomSections(
  content: TailoredResumeContent,
  options?: { requireEntryText?: boolean }
): NonNullable<TailoredResumeContent["custom_sections"]> {
  const hidden = getHiddenSectionSet(content.layout);
  const requireEntryText = options?.requireEntryText ?? true;
  return (content.custom_sections ?? []).filter(
    (section) =>
      !hidden.has(section.id) &&
      (requireEntryText
        ? section.entries.some((e) => e.title.trim() || e.description.trim())
        : section.entries.length > 0)
  );
}
