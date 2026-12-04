import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: [
      "/api/", "/sign-in", "/create", "/dashboard", "/onboarding", "/profile", "/master-bank",
      "/tailor", "/resumes/", "/published", "/settings",
    ] }],
    sitemap: new URL("/sitemap.xml", SITE_URL).href,
  };
}
