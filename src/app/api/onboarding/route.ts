import { NextResponse } from "next/server";
import { OnboardingSubmitSchema } from "@/lib/ai/schemas";
import { parseJsonBody } from "@/lib/api/helpers";
import { apiErrorResponse, verifyAuthenticatedRequest } from "@/lib/auth/verify";
import { persistMasterBankEntries } from "@/lib/master-bank/persist";
import { upsertBaseResume } from "@/lib/resume/base-resume";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { MasterBankItem } from "@/types/resume";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const authUser = await verifyAuthenticatedRequest(request);
    const rawBody = await parseJsonBody(request);
    const parsed = OnboardingSubmitSchema.parse(rawBody);
    const supabase = getSupabaseServerClient();

    // Record pre-existing item IDs so re-submitting onboarding stays idempotent
    // without risking data loss if an insert fails midway.
    const { data: existingRows, error: existingError } = await supabase
      .from("master_bank_items")
      .select("id")
      .eq("user_id", authUser.uid)
      .returns<Array<{ id: string }>>();

    if (existingError) {
      throw new Error(
        `Failed to load existing profile entries: ${existingError.message}`
      );
    }

    const oldIds = (existingRows ?? []).map((row) => row.id);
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

    if (oldIds.length > 0) {
      const newIds = new Set(persisted.items.map((i) => i.id));
      const staleIds = oldIds.filter((id) => !newIds.has(id));
      if (staleIds.length > 0) {
        const { error: cleanupError } = await supabase
          .from("master_bank_items")
          .delete()
          .eq("user_id", authUser.uid)
          .in("id", staleIds);

        if (cleanupError) {
          throw new Error(
            `Failed to prune superseded profile items: ${cleanupError.message}`
          );
        }
      }
    }

    const baseResume = await upsertBaseResume({
      supabase,
      userId: authUser.uid,
      profile: persisted.profile,
      items: persisted.items as MasterBankItem[],
      templateId: parsed.template_id,
      spacingMode: "standard",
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
