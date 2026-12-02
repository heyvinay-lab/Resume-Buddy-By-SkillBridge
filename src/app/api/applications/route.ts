import { NextResponse } from "next/server";
import {
  ApplicationCreateSchema,
  ApplicationStatusSchema,
} from "@/lib/ai/schemas";
import {
  APPLICATION_WITH_RESUME_SELECT,
  parseJsonBody,
  verifyOwnedTailoredResume,
} from "@/lib/api/helpers";
import {
  apiErrorResponse,
  verifyAuthenticatedRequest,
} from "@/lib/auth/verify";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { ApplicationRecord, TailoredResume } from "@/types/resume";

export const runtime = "nodejs";

export interface ApplicationWithResume extends ApplicationRecord {
  tailored_resume: TailoredResume | null;
}

export async function GET(request: Request) {
  try {
    const authUser = await verifyAuthenticatedRequest(request);
    const statusParam = new URL(request.url).searchParams.get("status");
    const statusFilter = statusParam
      ? ApplicationStatusSchema.parse(statusParam)
      : null;

    const supabase = getSupabaseServerClient();
    let query = supabase
      .from("applications")
      .select(APPLICATION_WITH_RESUME_SELECT)
      .eq("user_id", authUser.uid)
      .order("updated_at", { ascending: false });

    if (statusFilter) {
      query = query.eq("status", statusFilter);
    }

    const { data: applications, error } =
      await query.returns<ApplicationWithResume[]>();

    if (error) {
      throw new Error(`Failed to fetch applications: ${error.message}`);
    }

    return NextResponse.json({
      status: "ok",
      applications: applications ?? [],
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const authUser = await verifyAuthenticatedRequest(request);
    const rawBody = await parseJsonBody(request);
    const parsed = ApplicationCreateSchema.parse(rawBody);
    const supabase = getSupabaseServerClient();

    if (parsed.tailored_resume_id) {
      await verifyOwnedTailoredResume(
        supabase,
        authUser.uid,
        parsed.tailored_resume_id
      );
    }

    const appliedAt =
      parsed.applied_at !== undefined
        ? parsed.applied_at
        : parsed.status === "Applied"
          ? new Date().toISOString()
          : null;

    const { data: application, error } = await supabase
      .from("applications")
      .insert({
        user_id: authUser.uid,
        tailored_resume_id: parsed.tailored_resume_id ?? null,
        company_name: parsed.company_name,
        role_title: parsed.role_title,
        job_description: parsed.job_description,
        job_url: parsed.job_url ?? null,
        status: parsed.status,
        applied_at: appliedAt,
        notes: parsed.notes ?? null,
      })
      .select(APPLICATION_WITH_RESUME_SELECT)
      .single<ApplicationWithResume>();

    if (error || !application) {
      throw new Error(
        `Failed to create application: ${error?.message ?? "Unknown DB error"}`
      );
    }

    return NextResponse.json({ status: "ok", application }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
