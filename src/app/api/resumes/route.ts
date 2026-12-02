import { NextResponse } from "next/server";
import { apiErrorResponse, verifyAuthenticatedRequest } from "@/lib/auth/verify";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { TailoredResume } from "@/types/resume";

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
      throw new Error(`Failed to fetch tailored resumes: ${error.message}`);
    }

    return NextResponse.json({
      status: "ok",
      resumes: resumes ?? [],
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
