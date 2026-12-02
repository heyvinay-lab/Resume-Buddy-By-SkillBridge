import { NextResponse } from "next/server";
import { BaseResumeCreateSchema } from "@/lib/ai/schemas";
import { parseJsonBody } from "@/lib/api/helpers";
import { apiErrorResponse, verifyAuthenticatedRequest } from "@/lib/auth/verify";
import { upsertBaseResume } from "@/lib/resume/base-resume";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { MasterBankItem, TailoredResume } from "@/types/resume";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const authUser = await verifyAuthenticatedRequest(request);
    const supabase = getSupabaseServerClient();

    const { data: resumes, error } = await supabase
      .from("tailored_resumes")
      .select("*")
      .eq("user_id", authUser.uid)
      .order("updated_at", { ascending: false })
      .returns<TailoredResume[]>();

    if (error) {
      throw new Error(`Failed to fetch resumes: ${error.message}`);
    }

    return NextResponse.json({
      status: "ok",
      resumes: resumes ?? [],
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const authUser = await verifyAuthenticatedRequest(request);
    const rawBody = await parseJsonBody(request).catch(() => ({}));
    const parsed = BaseResumeCreateSchema.parse(rawBody);

    const supabase = getSupabaseServerClient();
    const { data: items, error: itemsError } = await supabase
      .from("master_bank_items")
      .select("*")
      .eq("user_id", authUser.uid)
      .order("sort_order", { ascending: true })
      .returns<MasterBankItem[]>();

    if (itemsError) {
      throw new Error(`Failed to load profile items: ${itemsError.message}`);
    }

    const baseResume = await upsertBaseResume({
      supabase,
      userId: authUser.uid,
      profile: authUser.profile,
      items: items ?? [],
      templateId: parsed.template_id,
      spacingMode: parsed.spacing_mode,
    });

    return NextResponse.json(
      {
        status: "ok",
        resume: baseResume,
      },
      { status: 201 }
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
