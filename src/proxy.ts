import { NextResponse, type NextRequest } from "next/server";
import { PublicationSettingsSchema } from "@/lib/resume/publication";
import { getSupabaseServerClientOrNull } from "@/lib/supabase/server";

const SLUG_RE = /^[A-Za-z0-9_-]{32}$/;

async function shouldAllowIndexing(pathname: string): Promise<boolean> {
  if (!pathname.startsWith("/r/")) return false;
  const slug = pathname.slice(3).split("/")[0] ?? "";
  if (!SLUG_RE.test(slug)) return false;

  const db = getSupabaseServerClientOrNull();
  if (!db) return false;

  try {
    const result = await db
      .from("resume_publications")
      .select("published, settings")
      .eq("slug", slug)
      .maybeSingle<{ published: boolean; settings: unknown }>();
    if (result.error || !result.data?.published) return false;
    const settings = PublicationSettingsSchema.safeParse(result.data.settings);
    return settings.success && settings.data.index;
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  const response = NextResponse.next();
  const allowIndex = await shouldAllowIndexing(request.nextUrl.pathname);
  if (!allowIndex) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}

export const config = {
  matcher: [
    "/r/:path*",
    "/dashboard",
    "/published",
    "/profile",
    "/master-bank",
    "/tailor",
    "/create",
    "/sign-in",
    "/onboarding",
    "/settings",
    "/resumes/:path*",
  ],
};
