import { NextResponse } from "next/server";
import { z } from "zod";
import { OnboardingSubmitSchema } from "@/lib/ai/schemas";
import { parseJsonBody } from "@/lib/api/helpers";
import { apiErrorResponse, verifyAuthenticatedRequest } from "@/lib/auth/verify";
import { persistMasterBankEntries } from "@/lib/master-bank/persist";
import { runWithServerTimer, ServerTimer } from "@/lib/perf/server-timing";
import { buildBaseResumeContent, hasCompletedOnboarding, upsertBaseResume } from "@/lib/resume/base-resume";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { withSpacingModeFallback, syncContentFitMode } from "@/lib/supabase/spacing-fallback";
import type { MasterBankItem, Profile, TailoredResume } from "@/types/resume";

export const runtime = "nodejs";

function isMissingOnboardingColumn(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  if (error.code === "42703" || error.code === "PGRST204") return true;
  return /onboarding_(completed|dismissed)_at/i.test(error.message ?? "");
}

async function markOnboardingFlags(
  userId: string,
  fields: {
    onboarding_completed_at?: string | null;
    onboarding_dismissed_at?: string | null;
  }
): Promise<boolean> {
  const supabase = getSupabaseServerClient();
  const { error } = await supabase
    .from("profiles")
    .update(fields)
    .eq("id", userId);

  if (error) {
    if (isMissingOnboardingColumn(error)) {
      return true;
    }
    throw new Error(`Failed to update onboarding state: ${error.message}`);
  }
  return false;
}

export async function GET(request: Request) {
  const timer = new ServerTimer();
  return runWithServerTimer(timer, async () => {
    try {
      const authUser = await verifyAuthenticatedRequest(request);
      const supabase = getSupabaseServerClient();
      const summaryOnly = new URL(request.url).searchParams.get("summary") === "1";

      if (summaryOnly) {
        const [itemCountResult, resumesCountResult] = await timer.time("db_onboarding_summary", () =>
          Promise.all([
            supabase
              .from("master_bank_items")
              .select("id", { count: "exact", head: true })
              .eq("user_id", authUser.uid),
            supabase
              .from("tailored_resumes")
              .select("id", { count: "exact", head: true })
              .eq("user_id", authUser.uid),
          ])
        );

        if (itemCountResult.error) {
          throw new Error(`Failed to inspect career profile: ${itemCountResult.error.message}`);
        }
        if (resumesCountResult.error) {
          throw new Error(`Failed to check saved resumes: ${resumesCountResult.error.message}`);
        }

        const itemCount = itemCountResult.count ?? 0;
        const resumeCount = resumesCountResult.count ?? 0;
        const hasUsableProfile =
          itemCount > 0 || Boolean(authUser.profile.summary && authUser.profile.summary.trim().length > 0);
        const completed =
          Boolean(authUser.profile.onboarding_completed_at) ||
          hasUsableProfile ||
          resumeCount > 0;
        const dismissed = Boolean(authUser.profile.onboarding_dismissed_at);

        const res = NextResponse.json(
          {
            status: "ok",
            needs_onboarding: !completed && !dismissed,
            completed,
            dismissed,
            resume_count: resumeCount,
            item_count: itemCount,
            has_usable_profile: hasUsableProfile,
            profile: authUser.profile,
            items: [] as MasterBankItem[],
          },
          { headers: { "Cache-Control": "private, no-store" } }
        );
        timer.applyToHeaders(res.headers);
        return res;
      }

      const [itemsResult, resumesCountResult] = await timer.time("db_onboarding", () =>
        Promise.all([
          supabase
            .from("master_bank_items")
            .select("*")
            .eq("user_id", authUser.uid)
            .order("item_type", { ascending: true })
            .order("sort_order", { ascending: true })
            .order("created_at", { ascending: true })
            .returns<MasterBankItem[]>(),
          supabase
            .from("tailored_resumes")
            .select("id", { count: "exact", head: true })
            .eq("user_id", authUser.uid),
        ])
      );

      if (itemsResult.error) {
        throw new Error(`Failed to load career profile: ${itemsResult.error.message}`);
      }
      if (resumesCountResult.error) {
        throw new Error(`Failed to check saved resumes: ${resumesCountResult.error.message}`);
      }

      const items = itemsResult.data ?? [];
      const resumeCount = resumesCountResult.count ?? 0;
      const hasUsableProfile = hasCompletedOnboarding(authUser.profile, items);
      const completed =
        Boolean(authUser.profile.onboarding_completed_at) ||
        hasUsableProfile ||
        resumeCount > 0;
      const dismissed = Boolean(authUser.profile.onboarding_dismissed_at);

      const res = NextResponse.json(
        {
          status: "ok",
          needs_onboarding: !completed && !dismissed,
          completed,
          dismissed,
          resume_count: resumeCount,
          item_count: items.length,
          has_usable_profile: hasUsableProfile,
          profile: authUser.profile,
          items,
        },
        { headers: { "Cache-Control": "private, no-store" } }
      );
      timer.applyToHeaders(res.headers);
      return res;
    } catch (error) {
      return apiErrorResponse(error, timer);
    }
  });
}

const OnboardingPatchSchema = z
  .object({
    action: z.enum(["dismiss"]),
  })
  .strict();

export async function PATCH(request: Request) {
  try {
    const authUser = await verifyAuthenticatedRequest(request);
    const rawBody = await parseJsonBody(request, 2048);
    OnboardingPatchSchema.parse(rawBody);

    const migrationPending = await markOnboardingFlags(authUser.uid, {
      onboarding_dismissed_at: new Date().toISOString(),
    });

    return NextResponse.json(
      {
        status: "ok",
        dismissed: true,
        migration_pending: migrationPending,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const authUser = await verifyAuthenticatedRequest(request);
    const rawBody = await parseJsonBody(request);
    const parsed = OnboardingSubmitSchema.parse(rawBody);
    const supabase = getSupabaseServerClient();

    const lookupByRequestId = async () => {
      if (!parsed.request_id) return null;
      const res = await supabase
        .from("tailored_resumes")
        .select("*")
        .eq("user_id", authUser.uid)
        .eq("client_request_id", parsed.request_id)
        .maybeSingle<TailoredResume>();
      if (res.error) throw new Error("Could not check submission request.");
      return res.data;
    };

    const existingDuplicate = await lookupByRequestId();
    if (existingDuplicate) {
      return NextResponse.json(
        {
          status: "ok",
          profile: authUser.profile,
          items: [] as MasterBankItem[],
          base_resume: existingDuplicate,
          duplicate: true,
        },
        { status: 200, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const indexedItems = parsed.items.map((item, idx) => ({
      ...item,
      sort_order: idx,
    }));

    let finalProfile: Profile = authUser.profile;
    let persistedItems: MasterBankItem[] = [];
    let allBankItems: MasterBankItem[] = [];

    if (parsed.save_to_profile !== false) {
      const persisted = await persistMasterBankEntries({
        supabase,
        userId: authUser.uid,
        currentProfile: authUser.profile,
        profileUpdates: parsed.profile,
        items: indexedItems,
      });
      finalProfile = persisted.profile;
      persistedItems = persisted.items;

      const allItemsRes = await supabase
        .from("master_bank_items")
        .select("*")
        .eq("user_id", authUser.uid)
        .order("sort_order")
        .returns<MasterBankItem[]>();
      if (allItemsRes.error) throw new Error("Could not load career profile.");
      allBankItems = allItemsRes.data ?? [];
    } else {
      const now = new Date().toISOString();
      finalProfile = {
        ...authUser.profile,
        full_name: parsed.profile.full_name,
        email: parsed.profile.email ?? authUser.profile.email,
        phone: parsed.profile.phone ?? null,
        location: parsed.profile.location ?? null,
        linkedin_url: parsed.profile.linkedin_url ?? null,
        github_url: parsed.profile.github_url ?? null,
        portfolio_url: parsed.profile.portfolio_url ?? null,
        social_links: parsed.profile.social_links ?? [],
        summary: parsed.profile.summary ?? null,
        languages: parsed.profile.languages ?? [],
      };
      allBankItems = indexedItems.map((item, idx) => ({
        id: crypto.randomUUID(),
        user_id: authUser.uid,
        item_type: item.item_type,
        title: item.title,
        subtitle: item.subtitle ?? null,
        location: item.location ?? null,
        start_date: item.start_date ?? null,
        end_date: item.end_date ?? null,
        is_current: Boolean(item.is_current),
        bullets: item.bullets ?? [],
        tags: item.tags ?? [],
        metadata: item.metadata ?? {},
        sort_order: idx,
        created_at: now,
        updated_at: now,
      }));
    }

    const existingBaseCheck = await supabase
      .from("tailored_resumes")
      .select("id")
      .eq("user_id", authUser.uid)
      .eq("kind", "base")
      .limit(1)
      .maybeSingle<{ id: string }>();

    const shouldCreateBase =
      parsed.save_to_profile !== false &&
      parsed.resume_kind !== "manual" &&
      !existingBaseCheck.data;

    let createdResume: TailoredResume;

    if (shouldCreateBase) {
      createdResume = await upsertBaseResume({
        supabase,
        userId: authUser.uid,
        profile: finalProfile,
        items: allBankItems,
        templateId: parsed.template_id,
        spacingMode: "auto",
        clientRequestId: parsed.request_id,
        title: parsed.resume_title,
      });
    } else {
      const submittedItemsAsRecords: MasterBankItem[] =
        parsed.save_to_profile === false
          ? allBankItems
          : indexedItems.map((item, idx) => ({
              id: persistedItems[idx]?.id ?? crypto.randomUUID(),
              user_id: authUser.uid,
              item_type: item.item_type,
              title: item.title,
              subtitle: item.subtitle ?? null,
              location: item.location ?? null,
              start_date: item.start_date ?? null,
              end_date: item.end_date ?? null,
              is_current: Boolean(item.is_current),
              bullets: item.bullets ?? [],
              tags: item.tags ?? [],
              metadata: item.metadata ?? {},
              sort_order: idx,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            }));

      const manualProfileSnapshot: Profile = {
        ...finalProfile,
        full_name: parsed.profile.full_name,
        email: parsed.profile.email ?? finalProfile.email,
        phone: parsed.profile.phone ?? null,
        location: parsed.profile.location ?? null,
        linkedin_url: parsed.profile.linkedin_url ?? null,
        github_url: parsed.profile.github_url ?? null,
        portfolio_url: parsed.profile.portfolio_url ?? null,
        social_links: parsed.profile.social_links ?? [],
        summary: parsed.profile.summary ?? null,
        languages: parsed.profile.languages ?? [],
      };

      const content = syncContentFitMode(
        buildBaseResumeContent(manualProfileSnapshot, submittedItemsAsRecords),
        "auto"
      );

      const inserted = await withSpacingModeFallback("auto", async (effectiveMode) =>
        supabase
          .from("tailored_resumes")
          .insert({
            user_id: authUser.uid,
            ...(parsed.request_id ? { client_request_id: parsed.request_id } : {}),
            kind: "manual",
            title: parsed.resume_title?.trim() || `${parsed.profile.full_name} — Resume`,
            template_id: parsed.template_id,
            spacing_mode: effectiveMode ?? "standard",
            tailored_content: content,
            diff_items: [],
            ats_score_before: null,
            ats_score_after: null,
            missing_skills: [],
          })
          .select("*")
          .single<TailoredResume>()
      );

      if (inserted.error?.code === "23505" && parsed.request_id) {
        const dup = await lookupByRequestId();
        if (dup) {
          return NextResponse.json(
            {
              status: "ok",
              profile: finalProfile,
              items: persistedItems,
              base_resume: dup,
              duplicate: true,
            },
            { status: 200, headers: { "Cache-Control": "private, no-store" } }
          );
        }
      }
      if (inserted.error || !inserted.data) {
        throw new Error(`Failed to create resume: ${inserted.error?.message ?? "Unknown DB error"}`);
      }
      createdResume = inserted.data;
    }

    await markOnboardingFlags(authUser.uid, {
      onboarding_completed_at: new Date().toISOString(),
      onboarding_dismissed_at: null,
    });

    return NextResponse.json(
      {
        status: "ok",
        profile: finalProfile,
        items: persistedItems,
        base_resume: createdResume,
      },
      { status: 201, headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
