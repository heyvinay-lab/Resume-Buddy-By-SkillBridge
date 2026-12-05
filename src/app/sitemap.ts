import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config/site";
import { getSupabaseServerClientOrNull } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticEntries: MetadataRoute.Sitemap = [
    "/",
    "/preview",
    "/about",
    "/help",
    "/privacy",
    "/terms",
    "/contact",
  ].map((path) => ({
    url: new URL(path, SITE_URL).href,
  }));

  const db = getSupabaseServerClientOrNull();
  if (!db) return staticEntries;

  try {
    const result = await db
      .from("resume_publications")
      .select("slug, updated_at, settings")
      .eq("published", true)
      .limit(500);

    if (result.error || !result.data) return staticEntries;

    const indexedResumes: MetadataRoute.Sitemap = result.data
      .filter((row) => {
        const settings = row.settings as { index?: unknown } | null;
        return settings?.index === true && typeof row.slug === "string";
      })
      .map((row) => ({
        url: new URL(`/r/${row.slug}`, SITE_URL).href,
        ...(row.updated_at ? { lastModified: row.updated_at } : {}),
      }));

    return [...staticEntries, ...indexedResumes];
  } catch {
    return staticEntries;
  }
}
