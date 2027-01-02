import { NextResponse } from "next/server";
import { supportedWording } from "@/lib/ai/grounding";
import { ResumePatchSchema } from "@/lib/ai/schemas";
import { applyDiffDecisionsToContent } from "@/lib/ai/verify-tailoring";
import { parseJsonBody, parseUuidParam } from "@/lib/api/helpers";
import {
  apiErrorResponse,
  HttpError,
  verifyAuthenticatedRequest,
} from "@/lib/auth/verify";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import {
  attachAnalysisSnapshot,
  buildSyncedResumePersistencePayload,
  extractAnalysisSnapshot,
  resolveResumeAnalysis,
} from "@/lib/resume/analysis-engine";
import { resolveEffectiveSpacingMode } from "@/lib/resume/spacing-preference";
import { syncContentFitMode, withSpacingModeFallback } from "@/lib/supabase/spacing-fallback";
import { runWithServerTimer, ServerTimer } from "@/lib/perf/server-timing";
import type { TailoredResume, TailoredResumeContent } from "@/types/resume";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  const timer = new ServerTimer();
  return runWithServerTimer(timer, async () => {
    try {
      const authUser = await verifyAuthenticatedRequest(request, {
        includeProfile: false,
      });
    const { id } = await context.params;
    const resumeId = parseUuidParam(id, "tailored resume");

    const supabase = getSupabaseServerClient();
    const { data: resume, error } = await timer.time("db_resume", () =>
      supabase
        .from("tailored_resumes")
        .select("*")
        .eq("id", resumeId)
        .eq("user_id", authUser.uid)
        .maybeSingle<TailoredResume>()
    );

    if (error) {
      throw new Error(`Failed to fetch tailored resume: ${error.message}`);
    }
    if (!resume) {
      throw new HttpError("Tailored resume not found.", 404);
    }

    const hydratedResume =
      !resume.tailored_content || extractAnalysisSnapshot(resume.tailored_content)
        ? resume
        : (() => {
          const analysis = resolveResumeAnalysis({
            resumeId: resume.id,
            resumeVersion: resume.revision,
            content: resume.tailored_content,
            templateId: resume.template_id,
            spacingMode: resume.spacing_mode,
            jobDescription: resume.job_description,
            baselineContent: resume.analysis_source,
          });
          return {
            ...resume,
            tailored_content: attachAnalysisSnapshot(resume.tailored_content, analysis),
            ats_score_after:
              analysis.jobMatch !== null
                ? analysis.jobMatch.score
                : analysis.atsCompatibility.score,
          };
        })();

    const res = NextResponse.json(
      { status: "ok", resume: hydratedResume },
      { headers: { "Cache-Control": "private, no-store" } }
    );
      timer.applyToHeaders(res.headers);
      return res;
    } catch (error) {
      return apiErrorResponse(error, timer);
    }
  });
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const authUser = await verifyAuthenticatedRequest(request, {
      includeProfile: false,
    });
    const { id } = await context.params;
    const resumeId = parseUuidParam(id, "tailored resume");

    const rawBody = await parseJsonBody(request);
    const parsed = ResumePatchSchema.parse(rawBody);

    if (Object.keys(parsed).every((key) => key === "revision")) {
      throw new HttpError("No update fields were provided.", 400);
    }

    const supabase = getSupabaseServerClient();
    const { data: existing, error: fetchError } = await supabase
      .from("tailored_resumes")
      .select("*")
      .eq("id", resumeId)
      .eq("user_id", authUser.uid)
      .maybeSingle<TailoredResume>();

    if (fetchError) {
      throw new Error(`Failed to load tailored resume: ${fetchError.message}`);
    }
    if (!existing) {
      throw new HttpError("Tailored resume not found.", 404);
    }

    if (parsed.revision !== undefined && (existing.revision ?? 0) !== parsed.revision) {
      throw new HttpError("This resume changed in another tab. Reload the saved version or keep editing a copy.", 409);
    }

    const updates: {
      title?: string;
      template_id?: TailoredResume["template_id"];
      spacing_mode?: TailoredResume["spacing_mode"];
      diff_items?: TailoredResume["diff_items"];
      tailored_content?: TailoredResumeContent;
    } = {};

    if (parsed.title !== undefined) updates.title = parsed.title;
    if (parsed.template_id !== undefined) updates.template_id = parsed.template_id;
    if (parsed.spacing_mode !== undefined) updates.spacing_mode = parsed.spacing_mode;
    const changedDiffs: TailoredResume["diff_items"] = [];
    if (parsed.diff_items !== undefined) {
      const requested = new Map(parsed.diff_items.map((proposal) => [proposal.id, proposal]));
      if (requested.size !== existing.diff_items.length || existing.diff_items.some((proposal) => !requested.has(proposal.id))) {
        throw new HttpError("Suggestions changed. Reload the resume before reviewing them.", 409);
      }
      const allowedCorpus = [
        existing.tailored_content.summary,
        existing.analysis_source?.summary ?? "",
        ...(existing.tailored_content.experience ?? []).flatMap((e) => [e.title, e.subtitle ?? "", ...e.bullets, ...e.tags]),
        ...(existing.analysis_source?.experience ?? []).flatMap((e) => [e.title, e.subtitle ?? "", ...e.bullets, ...e.tags]),
        ...(existing.tailored_content.projects ?? []).flatMap((e) => [e.title, e.subtitle ?? "", ...e.bullets, ...e.tags]),
        ...(existing.analysis_source?.projects ?? []).flatMap((e) => [e.title, e.subtitle ?? "", ...e.bullets, ...e.tags]),
        ...(existing.tailored_content.education ?? []).flatMap((e) => [e.title, e.subtitle ?? "", ...e.bullets, ...e.tags]),
        ...(existing.tailored_content.skills ?? []).flatMap((e) => [e.title, ...e.tags]),
        ...(existing.tailored_content.certifications ?? []).flatMap((e) => [e.title, e.subtitle ?? "", ...e.bullets, ...e.tags]),
        ...(existing.tailored_content.achievements ?? []).flatMap((e) => [e.title, e.subtitle ?? "", ...e.bullets, ...e.tags]),
      ].join(" ");
      updates.diff_items = existing.diff_items.map((stored) => {
        const decision = requested.get(stored.id)!;
        if (decision.status === stored.status && decision.edited_text === stored.edited_text) return stored;
        const isBulletRemoval =
          stored.section !== "summary" &&
          stored.suggested_text.trim().length === 0 &&
          stored.original_text.trim().length > 0;
        const isCompression =
          stored.suggested_text.trim().length > 0 &&
          stored.suggested_text.trim().length < stored.original_text.trim().length;
        if (
          decision.status === "accepted" &&
          !isBulletRemoval &&
          !supportedWording(
            stored.original_text,
            stored.suggested_text,
            stored.section === "summary" ? allowedCorpus : "",
            { mode: isCompression ? "concise" : "standard" }
          )
        ) {
          throw new HttpError("A legacy suggestion needs manual review. Edit it directly in your resume.", 422);
        }
        const next = { ...stored, status: decision.status, edited_text: decision.status === "edited" ? decision.edited_text : null };
        if (next.status === "edited" && !next.edited_text) throw new HttpError("Enter the revised wording.", 400);
        changedDiffs.push(next);
        return next;
      });
    }

    if (parsed.tailored_content !== undefined) {
      updates.tailored_content = parsed.tailored_content;
    } else if (changedDiffs.length > 0) {
      updates.tailored_content = applyDiffDecisionsToContent(
        existing.tailored_content,
        changedDiffs
      );
    }

    if (updates.spacing_mode !== undefined) {
      updates.tailored_content = syncContentFitMode(
        updates.tailored_content ?? existing.tailored_content,
        updates.spacing_mode
      );
    } else if (
      updates.tailored_content &&
      updates.tailored_content.layout?.fit_mode === undefined
    ) {
      const existingMode = resolveEffectiveSpacingMode(
        existing.spacing_mode,
        existing.tailored_content.layout
      );
      if (existingMode !== "standard" || existing.tailored_content.layout?.fit_mode) {
        updates.tailored_content = syncContentFitMode(
          updates.tailored_content,
          existingMode
        );
      }
    }

    const resolvedTemplateId = updates.template_id ?? existing.template_id;
    const resolvedSpacingMode = resolveEffectiveSpacingMode(
      updates.spacing_mode ?? existing.spacing_mode,
      (updates.tailored_content ?? existing.tailored_content).layout
    );
    const nextContentBase = updates.tailored_content ?? existing.tailored_content;
    const syncedAnalysis = buildSyncedResumePersistencePayload({
      resumeId: existing.id,
      resumeVersion: (existing.revision ?? 0) + 1,
      content: nextContentBase,
      templateId: resolvedTemplateId,
      spacingMode: resolvedSpacingMode,
      jobDescription: existing.job_description,
      baselineContent: existing.analysis_source,
    });
    updates.tailored_content = syncedAnalysis.tailoredContent;

    const {
      data: updated,
      error: updateError,
      fellBack,
    } = await withSpacingModeFallback(
      updates.spacing_mode,
      async (effectiveMode) =>
        supabase
          .from("tailored_resumes")
          .update({
            ...updates,
            ats_score_after: syncedAnalysis.atsScoreAfter,
            ...(updates.spacing_mode !== undefined
              ? { spacing_mode: effectiveMode }
              : {}),
          })
          .eq("id", resumeId)
          .eq("user_id", authUser.uid)
          .eq("revision", existing.revision ?? 0)
          .select("*")
          .maybeSingle<TailoredResume>()
    );

    if (!updateError && !updated) throw new HttpError("This resume changed before the save finished.", 409);
    if (updateError || !updated) {
      throw new Error(
        `Failed to update tailored resume: ${updateError?.message ?? "Unknown DB error"}`
      );
    }

    return NextResponse.json(
      {
        status: "ok",
        resume: updated,
        spacing_fallback: fellBack,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const authUser = await verifyAuthenticatedRequest(request, { includeProfile: false, checkRevoked: true });
    const { id } = await context.params;
    const resumeId = parseUuidParam(id, "tailored resume");

    const supabase = getSupabaseServerClient();
    const { data: deleted, error } = await supabase
      .from("tailored_resumes")
      .delete()
      .eq("id", resumeId)
      .eq("user_id", authUser.uid)
      .select("id")
      .maybeSingle<{ id: string }>();

    if (error) {
      throw new Error(`Failed to delete tailored resume: ${error.message}`);
    }
    if (!deleted) {
      throw new HttpError("Tailored resume not found.", 404);
    }

    return NextResponse.json(
      { status: "ok", deleted_id: deleted.id },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
