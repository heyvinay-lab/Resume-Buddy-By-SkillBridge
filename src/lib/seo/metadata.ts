import type { Metadata, Viewport } from "next";

export const SITE_VIEWPORT: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F6F2" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0B0F" },
  ],
};

export const OG_IMAGE_DESCRIPTOR = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "Resume Buddy by SkillBridge — Career profile, reviewed AI tailoring, and selectable A4 resume preview",
} as const;

interface PublicMetadataOptions {
  title: string;
  description: string;
  path: string;
  ogTitle?: string;
  type?: "website" | "article";
  publishedTime?: string;
  modifiedTime?: string;
}

/**
 * Produces consistent SEO, Open Graph, and Twitter metadata for public pages
 * while guaranteeing every route includes the 1200x630 social card image.
 */
export function buildPublicMetadata({
  title,
  description,
  path,
  ogTitle,
  type = "website",
  publishedTime,
  modifiedTime,
}: PublicMetadataOptions): Metadata {
  const resolvedOgTitle = ogTitle ?? `${title} | Resume Buddy by SkillBridge`;

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type,
      url: path,
      title: resolvedOgTitle,
      siteName: "Resume Buddy by SkillBridge",
      description,
      images: [OG_IMAGE_DESCRIPTOR],
      ...(type === "article" && publishedTime ? { publishedTime } : {}),
      ...(type === "article" && modifiedTime ? { modifiedTime } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: resolvedOgTitle,
      description,
      images: [OG_IMAGE_DESCRIPTOR.url],
    },
  };
}
