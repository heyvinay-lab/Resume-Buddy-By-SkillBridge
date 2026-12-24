import { NextResponse } from "next/server";
import { fitInput, fitSchema, fitGemini, buildFit } from "@/lib/ai/job-fit";
import { appearsInSource } from "@/lib/ai/grounding";
import { buildTailoringPrompts } from "@/lib/ai/prompts";
import { AIExecutionError, AIProviderConfigError, generateStructuredJson } from "@/lib/ai/provider";
import { tailorResponseGeminiSchema, TailorAIResponseSchema, TailorRequestSchema } from "@/lib/ai/schemas";
import { enforceGroundedTailoring } from "@/lib/ai/verify-tailoring";
import { parseJsonBody } from "@/lib/api/helpers";
import { apiErrorResponse, HttpError, verifyAuthenticatedRequest } from "@/lib/auth/verify";
import { analyzeResume } from "@/lib/resume/analysis";
import { buildBaseResumeContent } from "@/lib/resume/base-resume";
import { ENTRY_SECTIONS, type EntrySection } from "@/lib/resume/document";
import { enforceQuota } from "@/lib/security/quota";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { syncContentFitMode, withSpacingModeFallback } from "@/lib/supabase/spacing-fallback";
import type { MasterBankItem, TailoredResume, TailoredResumeContent } from "@/types/resume";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const user = await verifyAuthenticatedRequest(request);
    const input = TailorRequestSchema.parse(await parseJsonBody(request, 96 * 1024));
    const db = getSupabaseServerClient();
    const groups = Object.keys(ENTRY_SECTIONS) as EntrySection[];
    let original: TailoredResumeContent;

    if (input.source_resume_id) {
      const result = await db.from("tailored_resumes").select("tailored_content")
        .eq("id", input.source_resume_id).eq("user_id", user.uid).maybeSingle<Pick<TailoredResume, "tailored_content">>();
      if (result.error) throw new Error("Could not load resume source.");
      if (!result.data) throw new HttpError("Source resume not found.", 404);
      original = result.data.tailored_content;
    } else {
      const result = await db.from("master_bank_items").select("*").eq("user_id", user.uid)
        .order("sort_order").order("created_at").returns<MasterBankItem[]>();
      if (result.error) throw new Error("Could not load career profile.");
      original = buildBaseResumeContent(user.profile, result.data ?? []);
    }

    const hidden = new Set(original.layout?.hidden_sections ?? []);
    const items = groups.flatMap((group) => hidden.has(group) ? [] : (original[group] ?? [])
      .filter((item) => item.metadata.visible !== false && Boolean(item.title.trim())));
    const summary = hidden.has("summary") ? "" : original.summary;
    const hasCoreItems = (["experience", "projects", "education", "skills"] as const).some(
      (group) =>
        !hidden.has(group) &&
        (original[group] ?? []).some(
          (item) => item.metadata.visible !== false && Boolean(item.title.trim())
        )
    );
    if ((!items.length || !hasCoreItems) && !summary.trim()) {
      throw new HttpError(
        "Add experience, projects, education, skills, or a summary (or choose a saved resume) before tailoring.",
        400
      );
    }

    if (new URL(request.url).searchParams.get("mode") === "fit") {
      const { evidence, systemPrompt, userPrompt } = fitInput(
        input.job_description, summary, items, hidden.has("languages") ? [] : original.languages,
      );
      if (userPrompt.length > 90_000) throw new HttpError("Select a shorter resume for the fit review.", 413);
      await enforceQuota(request, "ai", user);
      const result = await generateStructuredJson({
        systemPrompt, userPrompt, schema: fitSchema, geminiSchema: fitGemini, temperature: 0,
      });
      return NextResponse.json(buildFit(input.job_description, evidence, result.data), {
        headers: { "Cache-Control": "private, no-store" },
      });
    }

    const profile = { ...user.profile, ...original.contact, summary, languages: original.languages };
    const prompts = buildTailoringPrompts({
      companyName: input.company_name,
      roleTitle: input.role_title,
      jobDescription: input.job_description,
      profile,
      items,
      templateId: input.template_id,
      preferredSpacingMode: input.spacing_mode,
    });
    if (prompts.userPrompt.length > 90_000) {
      throw new HttpError("This career history is too long for one AI request. Tailor a selected resume with fewer sections.", 413);
    }
    await enforceQuota(request, "ai", user);
    const generated = await generateStructuredJson({ ...prompts, schema: TailorAIResponseSchema, geminiSchema: tailorResponseGeminiSchema });
    const grounded = enforceGroundedTailoring(generated.data, profile, items, input.spacing_mode);

    // AI ranks existing entries. Entries outside the ranking remain in the independent draft.
    const content = { ...original };
    for (const key of groups) {
      const selected = grounded.tailored_content[key] ?? [];
      const used = new Set(selected.map(({ id }) => id));
      content[key] = [...selected, ...(original[key] ?? []).filter(({ id }) => !used.has(id))];
    }
    const before = analyzeResume(original, input.template_id, input.job_description);
    const after = analyzeResume(content, input.template_id, input.job_description);
    const detectedRole = generated.data.detected_role_title;
    const detectedCompany = generated.data.detected_company_name;
    const role = input.role_title || (appearsInSource(input.job_description, detectedRole) ? detectedRole : undefined);
    const company = input.company_name || (appearsInSource(input.job_description, detectedCompany) ? detectedCompany : undefined);
    const title = [role || "Tailored Resume", company].filter(Boolean).join(" — ").slice(0, 200);
    const persistedContent = syncContentFitMode(content, grounded.spacing_mode);
    const result = await withSpacingModeFallback(grounded.spacing_mode, async (effectiveMode) =>
      db
        .from("tailored_resumes")
        .insert({
          user_id: user.uid,
          title,
          kind: "tailored",
          template_id: input.template_id,
          spacing_mode: effectiveMode ?? "standard",
          tailored_content: persistedContent,
          diff_items: grounded.diff_items,
          job_title: role,
          job_description: input.job_description,
          analysis_source: original,
          ats_score_before: before.score,
          ats_score_after: after.score,
          missing_skills: after.missing.map((skill) => ({
            skill,
            importance: "preferred",
            context: "Term found in the job description.",
          })),
        })
        .select("*")
        .single<TailoredResume>()
    );
    if (result.error || !result.data) throw new Error("Could not create tailored resume.");
    return NextResponse.json({
      status: "ok", provider_used: generated.provider, model: generated.model, matched_keywords: after.matched, resume: result.data,
    }, { status: 201 });
  } catch (error) {
    if (error instanceof AIProviderConfigError) return NextResponse.json({ error: "AI tailoring is unavailable in this environment." }, { status: 503 });
    if (error instanceof AIExecutionError) return NextResponse.json({ error: "AI tailoring could not finish. Try again in a moment." }, { status: 502 });
    return apiErrorResponse(error);
  }
}
