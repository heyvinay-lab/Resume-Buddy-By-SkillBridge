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
import { resolveEffectiveSpacingMode } from "@/lib/resume/spacing-preference";
import { syncContentFitMode, withSpacingModeFallback } from "@/lib/supabase/spacing-fallback";
import type { TailoredResume, TailoredResumeContent } from "@/types/resume";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const authUser = await verifyAuthenticatedRequest(request);
    const { id } = await context.params;
    const resumeId = parseUuidParam(id, "tailored resume");

    const supabase = getSupabaseServerClient();
    const { data: resume, error } = await supabase
      .from("tailored_resumes")
      .select("*")
      .eq("id", resumeId)
      .eq("user_id", authUser.uid)
      .maybeSingle<TailoredResume>();

    if (error) {
      throw new Error(`Failed to fetch tailored resume: ${error.message}`);
    }
    if (!resume) {
      throw new HttpError("Tailored resume not found.", 404);
    }

    return NextResponse.json({ status: "ok", resume });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const authUser = await verifyAuthenticatedRequest(request);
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
      updates.diff_items = existing.diff_items.map((stored) => {
        const decision = requested.get(stored.id)!;
        if (decision.status === stored.status && decision.edited_text === stored.edited_text) return stored;
        if (decision.status === "accepted" && !supportedWording(stored.original_text, stored.suggested_text)) {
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

    return NextResponse.json({
      status: "ok",
      resume: updated,
      spacing_fallback: fellBack,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const authUser = await verifyAuthenticatedRequest(request);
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

    return NextResponse.json({ status: "ok", deleted_id: deleted.id });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
