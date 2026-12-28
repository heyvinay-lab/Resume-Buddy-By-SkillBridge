import type { MetadataRoute } from "next";
import { EDITORIAL_LAST_MODIFIED, SITE_URL } from "@/lib/config/site";
import { RESUME_GUIDES } from "@/lib/content/guides";
import { getSupabaseServerClientOrNull } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticEntries: MetadataRoute.Sitemap = (
    [
      { path: "/", lastModified: EDITORIAL_LAST_MODIFIED.home, changeFrequency: "weekly", priority: 1.0 },
      { path: "/how-it-works", lastModified: EDITORIAL_LAST_MODIFIED.howItWorks, changeFrequency: "monthly", priority: 0.85 },
      { path: "/preview", lastModified: EDITORIAL_LAST_MODIFIED.preview, changeFrequency: "monthly", priority: 0.85 },
      { path: "/resume-examples", lastModified: EDITORIAL_LAST_MODIFIED.resumeExamples, changeFrequency: "monthly", priority: 0.85 },
      { path: "/guides", lastModified: EDITORIAL_LAST_MODIFIED.guidesHub, changeFrequency: "weekly", priority: 0.85 },
      { path: "/about", lastModified: EDITORIAL_LAST_MODIFIED.about, changeFrequency: "monthly", priority: 0.7 },
      { path: "/help", lastModified: EDITORIAL_LAST_MODIFIED.help, changeFrequency: "monthly", priority: 0.7 },
      { path: "/privacy", lastModified: EDITORIAL_LAST_MODIFIED.privacy, changeFrequency: "yearly", priority: 0.4 },
      { path: "/terms", lastModified: EDITORIAL_LAST_MODIFIED.terms, changeFrequency: "yearly", priority: 0.4 },
      { path: "/contact", lastModified: EDITORIAL_LAST_MODIFIED.contact, changeFrequency: "yearly", priority: 0.5 },
    ] as const
  ).map(({ path, ...rest }) => ({
    url: new URL(path, SITE_URL).href,
    ...rest,
  }));

  const guideEntries: MetadataRoute.Sitemap = RESUME_GUIDES.map((guide) => ({
    url: new URL(`/guides/${guide.slug}`, SITE_URL).href,
    lastModified: guide.dateModified,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  const baseEntries = [...staticEntries, ...guideEntries];

  const db = getSupabaseServerClientOrNull();
  if (!db) return baseEntries;

  try {
    const result = await db
      .from("resume_publications")
      .select("slug, updated_at, settings")
      .eq("published", true)
      .contains("settings", { index: true })
      .order("updated_at", { ascending: false })
      .limit(500);

    if (result.error || !result.data) return baseEntries;

    const indexedResumes: MetadataRoute.Sitemap = result.data
      .filter((row) => {
        const settings = row.settings as { index?: unknown } | null;
        return settings?.index === true && typeof row.slug === "string";
      })
      .map((row) => ({
        url: new URL(`/r/${row.slug}`, SITE_URL).href,
        ...(row.updated_at ? { lastModified: row.updated_at } : {}),
      }));

    return [...baseEntries, ...indexedResumes];
  } catch {
    return baseEntries;
  }
}
