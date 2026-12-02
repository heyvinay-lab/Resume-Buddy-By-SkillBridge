import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  MasterBankItemInputSchema,
  type ParsedResumeDraft,
  ProfileUpdateSchema,
} from "@/lib/ai/schemas";
import type { MasterBankItem, MasterBankMetadata, Profile } from "@/types/resume";

export type MasterBankInsertInput = z.infer<typeof MasterBankItemInputSchema>;
export type ProfilePatchInput = z.infer<typeof ProfileUpdateSchema>;

const EmailValidator = z.string().trim().email();

function normalizeOptionalString(
  val: string | null | undefined,
  maxLen: number
): string | null {
  if (!val) return null;
  const trimmed = val.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : null;
}

function sanitizeMetadata(
  raw: MasterBankMetadata | undefined
): MasterBankMetadata {
  if (!raw || typeof raw !== "object") return {};
  const cleaned: Record<string, string | boolean | undefined> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "boolean") {
      cleaned[k] = v;
    } else if (typeof v === "string") {
      const trimmed = v.trim();
      if (trimmed) {
        cleaned[k] = trimmed.slice(0, 500);
      }
    }
  }
  return cleaned as MasterBankMetadata;
}

/**
 * Normalizes AI-extracted draft data against strict DB & Zod contracts so
 * imperfect model fields (blank bullets, non-email strings, missing sort order)
 * never abort auto-save persistence or wipe existing user profile data.
 */
export function sanitizeDraftForPersistence(
  draft: ParsedResumeDraft,
  existingProfile: Profile,
  startingSortOrder = 0
): {
  profileUpdates?: ProfilePatchInput;
  items: MasterBankInsertInput[];
} {
  const profilePatch: ProfilePatchInput = {};

  const parsedName = normalizeOptionalString(draft.profile.full_name, 160);
  if (parsedName && !existingProfile.full_name.trim()) {
    profilePatch.full_name = parsedName;
  } else if (parsedName && existingProfile.is_guest) {
    profilePatch.full_name = parsedName;
  }

  const parsedEmail = normalizeOptionalString(draft.profile.email, 200);
  if (
    parsedEmail &&
    !existingProfile.email &&
    EmailValidator.safeParse(parsedEmail).success
  ) {
    profilePatch.email = parsedEmail;
  }

  const phone = normalizeOptionalString(draft.profile.phone, 40);
  if (phone) profilePatch.phone = phone;

  const location = normalizeOptionalString(draft.profile.location, 160);
  if (location) profilePatch.location = location;

  const linkedin = normalizeOptionalString(draft.profile.linkedin_url, 500);
  if (linkedin) profilePatch.linkedin_url = linkedin;

  const github = normalizeOptionalString(draft.profile.github_url, 500);
  if (github) profilePatch.github_url = github;

  const portfolio = normalizeOptionalString(draft.profile.portfolio_url, 500);
  if (portfolio) profilePatch.portfolio_url = portfolio;

  const summary = normalizeOptionalString(draft.profile.summary, 2500);
  if (summary) profilePatch.summary = summary;

  const cleanedLanguages = (draft.profile.languages ?? [])
    .map((entry) => ({
      name: entry.name.trim().slice(0, 80),
      proficiency: entry.proficiency.trim().slice(0, 80),
    }))
    .filter((entry) => entry.name.length > 0 && entry.proficiency.length > 0)
    .slice(0, 12);

  if (cleanedLanguages.length > 0) {
    profilePatch.languages = cleanedLanguages;
  }

  const sanitizedItems: MasterBankInsertInput[] = [];
  let offset = startingSortOrder;

  for (const rawItem of draft.items) {
    const title = rawItem.title?.trim().slice(0, 240);
    if (!title) continue;

    const bullets = (rawItem.bullets ?? [])
      .map((b) => b.trim().slice(0, 800))
      .filter((b) => b.length > 0)
      .slice(0, 20);

    const tags = Array.from(
      new Set(
        (rawItem.tags ?? [])
          .map((t) => t.trim().slice(0, 80))
          .filter((t) => t.length > 0)
      )
    ).slice(0, 40);

    const candidate = MasterBankItemInputSchema.safeParse({
      item_type: rawItem.item_type,
      title,
      subtitle: normalizeOptionalString(rawItem.subtitle, 240),
      location: normalizeOptionalString(rawItem.location, 160),
      start_date: normalizeOptionalString(rawItem.start_date, 60),
      end_date: normalizeOptionalString(rawItem.end_date, 60),
      is_current: Boolean(rawItem.is_current),
      bullets,
      tags,
      metadata: sanitizeMetadata(rawItem.metadata),
      sort_order: offset,
    });

    if (candidate.success) {
      sanitizedItems.push(candidate.data);
      offset += 1;
    }
  }

  return {
    ...(Object.keys(profilePatch).length > 0
      ? { profileUpdates: profilePatch }
      : {}),
    items: sanitizedItems,
  };
}

export async function persistMasterBankEntries(params: {
  supabase: SupabaseClient;
  userId: string;
  currentProfile: Profile;
  profileUpdates?: ProfilePatchInput;
  items: MasterBankInsertInput[];
}): Promise<{ profile: Profile; items: MasterBankItem[] }> {
  const { supabase, userId, currentProfile, profileUpdates, items } = params;

  let latestProfile: Profile = currentProfile;
  if (profileUpdates && Object.keys(profileUpdates).length > 0) {
    const { data: updatedProfile, error: profileError } = await supabase
      .from("profiles")
      .update(profileUpdates)
      .eq("id", userId)
      .select("*")
      .single<Profile>();

    if (profileError || !updatedProfile) {
      throw new Error(
        `Failed to update profile: ${profileError?.message ?? "Unknown DB error"}`
      );
    }
    latestProfile = updatedProfile;
  }

  if (items.length === 0) {
    return { profile: latestProfile, items: [] };
  }

  const rows = items.map((item) => ({
    user_id: userId,
    item_type: item.item_type,
    title: item.title,
    subtitle: item.subtitle ?? null,
    location: item.location ?? null,
    start_date: item.start_date ?? null,
    end_date: item.end_date ?? null,
    is_current: item.is_current,
    bullets: item.bullets,
    tags: item.tags,
    metadata: item.metadata,
    sort_order: item.sort_order,
  }));

  const { data: inserted, error: insertError } = await supabase
    .from("master_bank_items")
    .insert(rows)
    .select("*")
    .returns<MasterBankItem[]>();

  if (insertError) {
    throw new Error(
      `Failed to insert Master Bank items: ${insertError.message}`
    );
  }

  return {
    profile: latestProfile,
    items: inserted ?? [],
  };
}
