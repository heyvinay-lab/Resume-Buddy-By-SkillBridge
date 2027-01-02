/**
 * Computes duplicate-safe merge statistics between submitted onboarding items
 * and existing Career Profile items (mirroring save_career_entries dedup keys).
 */

import type { MasterBankItemInput } from "@/lib/api/client";
import type { MasterBankItem } from "@/types/resume";

export interface CareerProfileMergePlan {
  existingCount: number;
  incomingCount: number;
  newEntriesCount: number;
  duplicateCount: number;
  summaryMessage: string;
}

function entryFingerprint(item: {
  item_type: string;
  title: string;
  subtitle?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  tags?: string[];
}): string {
  const norm = (value: string | null | undefined) =>
    (value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  if (item.item_type === "skill") {
    const tagSig = [...(item.tags ?? [])]
      .map((t) => norm(t))
      .sort()
      .join(",");
    return `skill:${norm(item.title)}:${tagSig}`;
  }
  return [
    item.item_type,
    norm(item.title),
    norm(item.subtitle),
    norm(item.start_date),
    norm(item.end_date),
  ].join("|");
}

export function computeCareerProfileMergePlan(
  incomingItems: ReadonlyArray<MasterBankItemInput>,
  existingItems: ReadonlyArray<MasterBankItem>
): CareerProfileMergePlan {
  const existingKeys = new Set(existingItems.map((item) => entryFingerprint(item)));

  let duplicateCount = 0;
  let newEntriesCount = 0;

  for (const item of incomingItems) {
    const key = entryFingerprint(item);
    if (existingKeys.has(key)) {
      duplicateCount += 1;
    } else {
      newEntriesCount += 1;
      existingKeys.add(key);
    }
  }

  let summaryMessage = "Your details will be saved to your reusable Career Profile.";
  if (existingItems.length > 0) {
    if (newEntriesCount > 0 && duplicateCount > 0) {
      summaryMessage = `Adds ${newEntriesCount} new ${
        newEntriesCount === 1 ? "entry" : "entries"
      } to your Career Profile (${duplicateCount} matching ${
        duplicateCount === 1 ? "entry stays" : "entries stay"
      } unchanged).`;
    } else if (newEntriesCount > 0) {
      summaryMessage = `Adds ${newEntriesCount} new ${
        newEntriesCount === 1 ? "entry" : "entries"
      } alongside your ${existingItems.length} existing Career Profile items.`;
    } else if (duplicateCount > 0) {
      summaryMessage =
        "All submitted entries already match your Career Profile — nothing will be duplicated.";
    }
  }

  return {
    existingCount: existingItems.length,
    incomingCount: incomingItems.length,
    newEntriesCount,
    duplicateCount,
    summaryMessage,
  };
}
