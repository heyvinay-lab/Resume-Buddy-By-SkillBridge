import { NextResponse } from "next/server";
import { z } from "zod";
import { OnboardingSubmitSchema } from "@/lib/ai/schemas";
import { parseJsonBody } from "@/lib/api/helpers";
import { apiErrorResponse, verifyAuthenticatedRequest } from "@/lib/auth/verify";
import { persistMasterBankEntries } from "@/lib/master-bank/persist";
import { hasCompletedOnboarding, upsertBaseResume } from "@/lib/resume/base-resume";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { MasterBankItem } from "@/types/resume";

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
  try {
    const authUser = await verifyAuthenticatedRequest(request);
    const supabase = getSupabaseServerClient();

    const [itemsResult, resumesCountResult] = await Promise.all([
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
    ]);

    if (itemsResult.error) {
      throw new Error(`Failed to load career profile: ${itemsResult.error.message}`);
    }
    if (resumesCountResult.error) {
      throw new Error(`Failed to check saved resumes: ${resumesCountResult.error.message}`);
    }

    const items = itemsResult.data ?? [];
    const resumeCount = resumesCountResult.count ?? 0;
    const completed =
      Boolean(authUser.profile.onboarding_completed_at) ||
      hasCompletedOnboarding(authUser.profile, items) ||
      resumeCount > 0;
    const dismissed = Boolean(authUser.profile.onboarding_dismissed_at);

    return NextResponse.json(
      {
        status: "ok",
        needs_onboarding: !completed && !dismissed,
        completed,
        dismissed,
        resume_count: resumeCount,
        profile: authUser.profile,
        items,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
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

    return NextResponse.json({
      status: "ok",
      dismissed: true,
      migration_pending: migrationPending,
    });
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

    const indexedItems = parsed.items.map((item, idx) => ({
      ...item,
      sort_order: idx,
    }));

    const persisted = await persistMasterBankEntries({
      supabase,
      userId: authUser.uid,
      currentProfile: authUser.profile,
      profileUpdates: parsed.profile,
      items: indexedItems,
    });

    const allItems = await supabase
      .from("master_bank_items")
      .select("*")
      .eq("user_id", authUser.uid)
      .order("sort_order")
      .returns<MasterBankItem[]>();
    if (allItems.error) throw new Error("Could not load career profile.");

    const baseResume = await upsertBaseResume({
      supabase,
      userId: authUser.uid,
      profile: persisted.profile,
      items: allItems.data ?? [],
      templateId: parsed.template_id,
      spacingMode: "auto",
    });

    await markOnboardingFlags(authUser.uid, {
      onboarding_completed_at: new Date().toISOString(),
      onboarding_dismissed_at: null,
    });

    return NextResponse.json(
      {
        status: "ok",
        profile: persisted.profile,
        items: persisted.items,
        base_resume: baseResume,
      },
      { status: 201 }
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
