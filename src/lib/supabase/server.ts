import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseUrl } from "@/lib/config/env";
import type { Profile } from "@/types/resume";

export class SupabaseConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SupabaseConfigError";
  }
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseServerClientOrNull(): SupabaseClient | null {
  if (cachedClient) {
    return cachedClient;
  }

  const url = getSupabaseUrl();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    return null;
  }

  cachedClient = createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return cachedClient;
}

export function getSupabaseServerClient(): SupabaseClient {
  const client = getSupabaseServerClientOrNull();
  if (!client) {
    throw new SupabaseConfigError(
      "Supabase server environment variables (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY) are not configured."
    );
  }
  return client;
}

export interface ProfileSyncInput {
  uid: string;
  email: string | null;
  fullName: string | null;
  isGuest: boolean;
}

/**
 * Ensures a `public.profiles` row exists for the verified Firebase UID so
 * downstream FK inserts (`master_bank_items`, `tailored_resumes`)
 * never fail. Also upgrades `is_guest` if an anonymous user links credentials.
 */
export async function ensureUserProfile(
  input: ProfileSyncInput
): Promise<Profile> {
  const supabase = getSupabaseServerClient();

  const { data: existing, error: selectError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", input.uid)
    .maybeSingle<Profile>();

  if (selectError) {
    throw new Error(`Failed to fetch profile: ${selectError.message}`);
  }

  if (!existing) {
    const { data: created, error: insertError } = await supabase
      .from("profiles")
      .insert({
        id: input.uid,
        email: input.email,
        full_name: input.fullName ?? "",
        is_guest: input.isGuest,
      })
      .select("*")
      .single<Profile>();

    if (insertError) {
      if (insertError.code === "P0001") throw new SupabaseConfigError("Account retired.");
      // Handle concurrent first-request race gracefully
      const { data: retry, error: retryError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", input.uid)
        .single<Profile>();

      if (retryError || !retry) {
        throw new Error(`Failed to create profile: ${insertError.message}`);
      }
      return retry;
    }

    return created;
  }

  // If guest upgraded to Google/Email (same UID), flip is_guest and backfill blank fields
  if (existing.is_guest && !input.isGuest) {
    const updates: Partial<Profile> = { is_guest: false };
    if (!existing.email && input.email) {
      updates.email = input.email;
    }
    if (!existing.full_name && input.fullName) {
      updates.full_name = input.fullName;
    }

    const { data: updated, error: updateError } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", input.uid)
      .select("*")
      .single<Profile>();

    if (updateError) {
      throw new Error(`Failed to upgrade guest profile: ${updateError.message}`);
    }
    return updated;
  }

  return existing;
}
