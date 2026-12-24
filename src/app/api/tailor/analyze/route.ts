import { NextResponse } from "next/server";
import { AnalyzeTailorRequestSchema } from "@/features/tailoring/schemas";
import { analyzeTailoringOpportunity } from "@/features/tailoring/services/tailoringEngine";
import { parseJsonBody } from "@/lib/api/helpers";
import {
  apiErrorResponse,
  HttpError,
  verifyAuthenticatedRequest,
} from "@/lib/auth/verify";
import { enforceQuota } from "@/lib/security/quota";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { MasterBankItem, TailoredResume } from "@/types/resume";

export const runtime = "nodejs";
export const maxDuration = 35;

export async function POST(request: Request) {
  try {
    const user = await verifyAuthenticatedRequest(request);
    const input = AnalyzeTailorRequestSchema.parse(
      await parseJsonBody(request, 64 * 1024)
    );
    const db = getSupabaseServerClient();

    const bankPromise = db
      .from("master_bank_items")
      .select("*")
      .eq("user_id", user.uid)
      .order("sort_order")
      .order("created_at")
      .returns<MasterBankItem[]>();

    const sourcePromise = input.source_resume_id
      ? db
          .from("tailored_resumes")
          .select("id, revision, template_id, spacing_mode, tailored_content")
          .eq("id", input.source_resume_id)
          .eq("user_id", user.uid)
          .maybeSingle<
            Pick<
              TailoredResume,
              "id" | "revision" | "template_id" | "spacing_mode" | "tailored_content"
            >
          >()
      : Promise.resolve({ data: null, error: null });

    const [bankResult, sourceResult] = await Promise.all([
      bankPromise,
      sourcePromise,
    ]);

    if (bankResult.error) throw new Error("Could not load career profile.");
    if (sourceResult.error) throw new Error("Could not load source resume.");
    if (input.source_resume_id && !sourceResult.data) {
      throw new HttpError("Source resume not found.", 404);
    }

    const aiConfigured = Boolean(
      process.env.GEMINI_API_KEY?.trim() || process.env.GROQ_API_KEY?.trim()
    );
    const shouldRunAi = Boolean(input.use_ai && aiConfigured);
    if (shouldRunAi) {
      await enforceQuota(request, "ai", user);
    }

    const result = await analyzeTailoringOpportunity({
      profile: user.profile,
      careerProfileItems: bankResult.data ?? [],
      baseContent: sourceResult.data?.tailored_content ?? null,
      sourceResumeId: sourceResult.data?.id ?? null,
      sourceResumeVersion: sourceResult.data?.revision ?? null,
      jobDescription: input.job_description,
      companyName: input.company_name,
      roleTitle: input.role_title,
      templateId: sourceResult.data?.template_id ?? "classic",
      followUpAnswers: input.follow_up_answers,
      useAi: shouldRunAi,
    });

    return NextResponse.json(
      {
        status: "ok",
        jobAnalysis: result.jobAnalysis,
        evidenceMatches: result.evidenceMatches,
        experienceReport: result.experienceReport,
        eligibility: result.eligibility,
        strategy: result.strategy,
        compatibilityWarning: result.compatibilityWarning,
        followUpQuestions: result.followUpQuestions,
        evidenceCount: result.evidencePool.length,
        sourceResumeVersion: sourceResult.data?.revision ?? null,
        ...(result.diagnostics ? { diagnostics: result.diagnostics } : {}),
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
