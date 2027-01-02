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

export class AccountRetiredError extends Error {
  constructor(message = "This account was deleted. Sign in with another account.") {
    super(message);
    this.name = "AccountRetiredError";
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
  includeProfile?: boolean;
}

const LIGHTWEIGHT_PROFILE_PLACEHOLDER = {
  email: null,
  full_name: "",
  phone: null,
  location: null,
  linkedin_url: null,
  github_url: null,
  portfolio_url: null,
  social_links: [],
  summary: null,
  languages: [],
  created_at: "",
  updated_at: "",
};

/**
 * Ensures a `public.profiles` row exists for the verified Firebase UID so
 * downstream FK inserts (`master_bank_items`, `tailored_resumes`) never fail.
 * When `includeProfile === false`, selects only `id, is_guest` to minimize DB reads.
 */
export async function ensureUserProfile(
  input: ProfileSyncInput
): Promise<Profile> {
  const supabase = getSupabaseServerClient();
  const selectColumns = input.includeProfile === false ? "id, is_guest" : "*";

  const { data: existing, error: selectError } = await supabase
    .from("profiles")
    .select(selectColumns)
    .eq("id", input.uid)
    .maybeSingle<Partial<Profile> & { id: string; is_guest: boolean }>();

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
        is_guest: false,
      })
      .select(selectColumns)
      .single<Partial<Profile> & { id: string; is_guest: boolean }>();

    if (insertError) {
      if (insertError.code === "P0001") throw new AccountRetiredError();
      // Handle concurrent first-request race gracefully
      const { data: retry, error: retryError } = await supabase
        .from("profiles")
        .select(selectColumns)
        .eq("id", input.uid)
        .single<Partial<Profile> & { id: string; is_guest: boolean }>();

      if (retryError || !retry) {
        throw new Error(`Failed to create profile: ${insertError.message}`);
      }
      return { ...LIGHTWEIGHT_PROFILE_PLACEHOLDER, ...retry } as Profile;
    }

    return { ...LIGHTWEIGHT_PROFILE_PLACEHOLDER, ...created } as Profile;
  }

  // Upgrade any historical profile row once a verified Google/Email user connects
  if (existing.is_guest) {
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
      .select(selectColumns)
      .single<Partial<Profile> & { id: string; is_guest: boolean }>();

    if (updateError) {
      throw new Error(`Failed to synchronize profile: ${updateError.message}`);
    }
    return { ...LIGHTWEIGHT_PROFILE_PLACEHOLDER, ...updated } as Profile;
  }

  return { ...LIGHTWEIGHT_PROFILE_PLACEHOLDER, ...existing } as Profile;
}
