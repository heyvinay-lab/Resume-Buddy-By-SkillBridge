import { NextResponse } from "next/server";
import { buildTailoringPrompts } from "@/lib/ai/prompts";
import {
  AIExecutionError,
  AIProviderConfigError,
  generateStructuredJson,
} from "@/lib/ai/provider";
import {
  tailorResponseGeminiSchema,
  TailorAIResponseSchema,
  TailorRequestSchema,
} from "@/lib/ai/schemas";
import { enforceGroundedTailoring } from "@/lib/ai/verify-tailoring";
import { parseJsonBody } from "@/lib/api/helpers";
import {
  apiErrorResponse,
  HttpError,
  verifyAuthenticatedRequest,
} from "@/lib/auth/verify";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { withSpacingModeFallback } from "@/lib/supabase/spacing-fallback";
import type { MasterBankItem, TailoredResume } from "@/types/resume";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const authUser = await verifyAuthenticatedRequest(request);

    const rawBody = await parseJsonBody(request);
    const input = TailorRequestSchema.parse(rawBody);

    const supabase = getSupabaseServerClient();
    const { data: items, error: itemsError } = await supabase
      .from("master_bank_items")
      .select("*")
      .eq("user_id", authUser.uid)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true })
      .returns<MasterBankItem[]>();

    if (itemsError) {
      throw new Error(`Failed to load Master Bank items: ${itemsError.message}`);
    }

    if (!items || items.length === 0) {
      throw new HttpError(
        "Your Profile has no career items yet. Complete Onboarding or add entries on your Profile page before tailoring.",
        400
      );
    }

    const { systemPrompt, userPrompt } = buildTailoringPrompts({
      companyName: input.company_name,
      roleTitle: input.role_title,
      jobDescription: input.job_description,
      profile: authUser.profile,
      items,
      templateId: input.template_id,
      preferredSpacingMode: input.spacing_mode,
    });

    const aiResult = await generateStructuredJson({
      systemPrompt,
      userPrompt,
      schema: TailorAIResponseSchema,
      geminiSchema: tailorResponseGeminiSchema,
      temperature: 0.2,
    });

    const grounded = enforceGroundedTailoring(
      aiResult.data,
      authUser.profile,
      items,
      input.spacing_mode
    );

    const resolvedRole =
      input.role_title?.trim() ||
      aiResult.data.detected_role_title?.trim() ||
      "Tailored Resume";
    const resolvedCompany =
      input.company_name?.trim() ||
      aiResult.data.detected_company_name?.trim() ||
      "";
    const resumeTitle = resolvedCompany
      ? `${resolvedRole} — ${resolvedCompany}`
      : resolvedRole;
    const { data: savedResume, error: saveError } =
      await withSpacingModeFallback(
        grounded.spacing_mode,
        async (effectiveMode) =>
          supabase
            .from("tailored_resumes")
            .insert({
              user_id: authUser.uid,
              title: resumeTitle,
              template_id: input.template_id,
              spacing_mode: effectiveMode ?? "standard",
              tailored_content: grounded.tailored_content,
              diff_items: grounded.diff_items,
              ats_score_before: grounded.ats_score_before,
              ats_score_after: grounded.ats_score_after,
              missing_skills: grounded.missing_skills,
            })
            .select("*")
            .single<TailoredResume>()
      );

    if (saveError || !savedResume) {
      throw new Error(
        `Failed to save tailored resume: ${saveError?.message ?? "Unknown DB error"}`
      );
    }

    return NextResponse.json(
      {
        status: "ok",
        provider_used: aiResult.provider,
        model: aiResult.model,
        matched_keywords: aiResult.data.matched_keywords,
        resume: savedResume,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof AIProviderConfigError) {
      return NextResponse.json(
        { error: "AI provider credentials are not configured on the server." },
        { status: 503 }
      );
    }
    if (error instanceof AIExecutionError) {
      return NextResponse.json(
        { error: "AI tailoring failed across primary and fallback providers." },
        { status: 502 }
      );
    }
    return apiErrorResponse(error);
  }
}
