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

    const allItems = await supabase.from("master_bank_items").select("*")
      .eq("user_id", authUser.uid).order("sort_order").returns<MasterBankItem[]>();
    if (allItems.error) throw new Error("Could not load career profile.");

    const baseResume = await upsertBaseResume({
      supabase,
      userId: authUser.uid,
      profile: persisted.profile,
      items: allItems.data ?? [],
      templateId: parsed.template_id,
      spacingMode: "auto",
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
