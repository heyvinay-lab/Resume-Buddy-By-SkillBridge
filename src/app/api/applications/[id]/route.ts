import { NextResponse } from "next/server";
import { ApplicationPatchSchema } from "@/lib/ai/schemas";
import {
  APPLICATION_WITH_RESUME_SELECT,
  parseJsonBody,
  parseUuidParam,
  verifyOwnedTailoredResume,
} from "@/lib/api/helpers";
import {
  apiErrorResponse,
  HttpError,
  verifyAuthenticatedRequest,
} from "@/lib/auth/verify";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { ApplicationWithResume } from "@/app/api/applications/route";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const authUser = await verifyAuthenticatedRequest(request);
    const { id } = await context.params;
    const applicationId = parseUuidParam(id, "application");

    const supabase = getSupabaseServerClient();
    const { data: application, error } = await supabase
      .from("applications")
      .select(APPLICATION_WITH_RESUME_SELECT)
      .eq("id", applicationId)
      .eq("user_id", authUser.uid)
      .maybeSingle<ApplicationWithResume>();

    if (error) {
      throw new Error(`Failed to fetch application: ${error.message}`);
    }
    if (!application) {
      throw new HttpError("Application record not found.", 404);
    }

    return NextResponse.json({ status: "ok", application });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const authUser = await verifyAuthenticatedRequest(request);
    const { id } = await context.params;
    const applicationId = parseUuidParam(id, "application");

    const rawBody = await parseJsonBody(request);
    const parsed = ApplicationPatchSchema.parse(rawBody);

    if (Object.keys(parsed).length === 0) {
      throw new HttpError("No update fields were provided.", 400);
    }

    const supabase = getSupabaseServerClient();

    if (parsed.tailored_resume_id) {
      await verifyOwnedTailoredResume(
        supabase,
        authUser.uid,
        parsed.tailored_resume_id
      );
    }

    const { data: updated, error } = await supabase
      .from("applications")
      .update(parsed)
      .eq("id", applicationId)
      .eq("user_id", authUser.uid)
      .select(APPLICATION_WITH_RESUME_SELECT)
      .maybeSingle<ApplicationWithResume>();

    if (error) {
      throw new Error(`Failed to update application: ${error.message}`);
    }
    if (!updated) {
      throw new HttpError("Application record not found.", 404);
    }

    return NextResponse.json({ status: "ok", application: updated });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const authUser = await verifyAuthenticatedRequest(request);
    const { id } = await context.params;
    const applicationId = parseUuidParam(id, "application");

    const supabase = getSupabaseServerClient();
    const { data: deleted, error } = await supabase
      .from("applications")
      .delete()
      .eq("id", applicationId)
      .eq("user_id", authUser.uid)
      .select("id")
      .maybeSingle<{ id: string }>();

    if (error) {
      throw new Error(`Failed to delete application: ${error.message}`);
    }
    if (!deleted) {
      throw new HttpError("Application record not found.", 404);
    }

    return NextResponse.json({ status: "ok", deleted_id: deleted.id });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
