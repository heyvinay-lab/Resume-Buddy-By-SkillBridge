import { NextResponse } from "next/server";
import { BaseResumeCreateSchema, ResumeCreateSchema } from "@/lib/ai/schemas";
import { parseJsonBody } from "@/lib/api/helpers";
import { apiErrorResponse, HttpError, verifyAuthenticatedRequest } from "@/lib/auth/verify";
import { buildBaseResumeContent, upsertBaseResume } from "@/lib/resume/base-resume";
import { emptyResume, resumeFromImport } from "@/lib/resume/document";
import { resolveEffectiveSpacingMode } from "@/lib/resume/spacing-preference";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { syncContentFitMode, withSpacingModeFallback } from "@/lib/supabase/spacing-fallback";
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

    const ids = (resumes ?? []).map((resume) => resume.id);
    const publications = ids.length
      ? await supabase.from("resume_publications").select("resume_id").in("resume_id", ids).eq("published", true)
      : { data: [], error: null };
    if (publications.error) throw new Error("Could not load publication statuses.");
    const published = new Set(publications.data?.map((item) => item.resume_id));
    return NextResponse.json({
      status: "ok",
      resumes: (resumes ?? []).map((resume) => ({ ...resume, published: published.has(resume.id) })),
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const authUser = await verifyAuthenticatedRequest(request);
    const rawBody = await parseJsonBody(request, undefined, true);
    const supabase = getSupabaseServerClient();
    if (typeof rawBody === "object" && rawBody !== null && "kind" in rawBody) {
      const input = ResumeCreateSchema.parse(rawBody);
      const lookup = () => supabase.from("tailored_resumes").select("*")
        .eq("user_id", authUser.uid).eq("client_request_id", input.request_id)
        .maybeSingle<TailoredResume>();
      const previous = await lookup();
      if (previous.error) throw new Error("Could not check creation request.");
      if (previous.data) return NextResponse.json({ status: "ok", resume: previous.data });

      let content = emptyResume(authUser.profile.full_name);
      let title = "Untitled resume";
      let templateId: TailoredResume["template_id"] = "portfolio-v1";
      let spacing: TailoredResume["spacing_mode"] = "auto";
      let kind: TailoredResume["kind"] = "manual";
      let jobTitle: string | null | undefined;
      let jobDescription: string | null | undefined;
      let analysisSource: TailoredResume["analysis_source"];
      if (input.kind === "manual") {
        title = input.title ?? title;
        content = input.document ?? content;
        templateId = input.template_id ?? templateId;
      } else if (input.kind === "import") {
        content = resumeFromImport(input.draft, authUser.uid);
        title = input.draft.profile.full_name ? `${input.draft.profile.full_name} — Resume` : "Imported resume";
        kind = "import";
      } else if (input.kind === "profile") {
        const items = await supabase.from("master_bank_items").select("*")
          .eq("user_id", authUser.uid).returns<MasterBankItem[]>();
        if (items.error) throw new Error("Could not load career profile.");
        content = buildBaseResumeContent(authUser.profile, items.data ?? []);
        title = "Resume from career profile";
        templateId = input.template_id ?? templateId;
      } else {
        const source = await supabase.from("tailored_resumes").select("*")
          .eq("id", input.resume_id).eq("user_id", authUser.uid).maybeSingle<TailoredResume>();
        if (source.error) throw new Error("Could not load source resume.");
        if (!source.data) throw new HttpError("Resume not found.", 404);
        const original = source.data;
        content = original.tailored_content;
        title = `${original.title.slice(0, 193)} (copy)`;
        templateId = original.template_id;
        spacing = resolveEffectiveSpacingMode(
          original.spacing_mode,
          original.tailored_content.layout
        );
        kind = original.kind === "tailored" ? "tailored" : "manual";
        jobTitle = original.job_title;
        jobDescription = original.job_description;
        analysisSource = original.analysis_source;
      }

      const persistedContent = syncContentFitMode(content, spacing);
      const inserted = await withSpacingModeFallback(spacing, async (effectiveMode) =>
        supabase
          .from("tailored_resumes")
          .insert({
            user_id: authUser.uid,
            client_request_id: input.request_id,
            kind,
            title,
            template_id: templateId,
            spacing_mode: effectiveMode ?? "standard",
            tailored_content: persistedContent,
            job_title: jobTitle,
            job_description: jobDescription,
            analysis_source: analysisSource,
          })
          .select("*")
          .single<TailoredResume>()
      );
      const resume = inserted.error?.code === "23505" ? (await lookup()).data : inserted.data;
      if (!resume) throw new Error("Could not create resume.");
      return NextResponse.json({ status: "ok", resume }, { status: 201 });
    }

    const parsed = BaseResumeCreateSchema.parse(rawBody);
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
