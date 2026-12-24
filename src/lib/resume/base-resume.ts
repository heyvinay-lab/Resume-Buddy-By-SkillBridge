import type { SupabaseClient } from "@supabase/supabase-js";
import { buildSyncedResumePersistencePayload } from "@/lib/resume/analysis-engine";
import { syncContentFitMode, withSpacingModeFallback } from "@/lib/supabase/spacing-fallback";
import { DEFAULT_TEMPLATE_ID } from "@/types/resume";
import type {
  MasterBankItem,
  Profile,
  ResumeTemplateId,
  SpacingMode,
  TailoredResume,
  TailoredResumeContent,
} from "@/types/resume";

export const BASE_RESUME_TITLE = "Main Resume (Base)";

export function hasCompletedOnboarding(
  profile: Pick<Profile, "summary"> | null | undefined,
  items: ReadonlyArray<unknown>
): boolean {
  if (items.length > 0) return true;
  return Boolean(profile?.summary && profile.summary.trim().length > 0);
}

export function buildBaseResumeContent(
  profile: Profile,
  items: MasterBankItem[]
): TailoredResumeContent {
  const ordered = [...items].sort((a, b) => a.sort_order - b.sort_order);

  return {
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
    experience: ordered.filter((i) => i.item_type === "experience"),
    projects: ordered.filter((i) => i.item_type === "project"),
    education: ordered.filter((i) => i.item_type === "education"),
    skills: ordered.filter((i) => i.item_type === "skill"),
    certifications: ordered.filter((i) => i.item_type === "certification"),
    achievements: ordered.filter((i) => i.item_type === "achievement"),
    languages: profile.languages ?? [],
    volunteer: ordered.filter((i) => i.item_type === "volunteer"),
    publications: ordered.filter((i) => i.item_type === "publication"),
  };
}

export async function upsertBaseResume(params: {
  supabase: SupabaseClient;
  userId: string;
  profile: Profile;
  items: MasterBankItem[];
  templateId?: ResumeTemplateId;
  spacingMode?: SpacingMode;
  clientRequestId?: string;
  title?: string;
}): Promise<TailoredResume> {
  const {
    supabase,
    userId,
    profile,
    items,
    templateId = DEFAULT_TEMPLATE_ID,
    spacingMode = "auto",
    clientRequestId,
    title,
  } = params;

  const baseContent = syncContentFitMode(
    buildBaseResumeContent(profile, items),
    spacingMode
  );
  const syncedBase = buildSyncedResumePersistencePayload({
    content: baseContent,
    templateId,
    spacingMode,
  });

  const { data: existing, error: selectError } = await supabase
    .from("tailored_resumes")
    .select("*")
    .eq("user_id", userId)
    .eq("kind", "base")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle<TailoredResume>();

  if (selectError) {
    throw new Error(`Failed to check base resume: ${selectError.message}`);
  }

  if (existing) return existing;

  const { data: created, error: insertError } =
    await withSpacingModeFallback(spacingMode, async (effectiveMode) =>
      supabase
        .from("tailored_resumes")
        .insert({
          user_id: userId,
          ...(clientRequestId ? { client_request_id: clientRequestId } : {}),
          kind: "base",
          title: title?.trim() || BASE_RESUME_TITLE,
          template_id: templateId,
          spacing_mode: effectiveMode ?? "standard",
          tailored_content: syncedBase.tailoredContent,
          diff_items: [],
          ats_score_before: null,
          ats_score_after: syncedBase.atsScoreAfter,
          missing_skills: [],
        })
        .select("*")
        .single<TailoredResume>()
    );

  if (insertError?.code === "23505") {
    const existing = await supabase.from("tailored_resumes").select("*")
      .eq("user_id", userId).eq("kind", "base").single<TailoredResume>();
    if (existing.data) return existing.data;
  }
  if (insertError || !created) {
    throw new Error(
      `Failed to create base resume: ${insertError?.message ?? "Unknown DB error"}`
    );
  }

  return created;
}
