import { NextResponse } from "next/server";
import { ResumePatchSchema } from "@/lib/ai/schemas";
import { applyDiffDecisionsToContent } from "@/lib/ai/verify-tailoring";
import { parseJsonBody, parseUuidParam } from "@/lib/api/helpers";
import {
  apiErrorResponse,
  HttpError,
  verifyAuthenticatedRequest,
} from "@/lib/auth/verify";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { withSpacingModeFallback } from "@/lib/supabase/spacing-fallback";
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

    if (Object.keys(parsed).length === 0) {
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
    if (parsed.diff_items !== undefined) updates.diff_items = parsed.diff_items;

    if (parsed.tailored_content !== undefined) {
      updates.tailored_content = parsed.tailored_content;
    } else if (parsed.diff_items !== undefined) {
      updates.tailored_content = applyDiffDecisionsToContent(
        existing.tailored_content,
        parsed.diff_items
      );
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
          .select("*")
          .single<TailoredResume>()
    );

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
