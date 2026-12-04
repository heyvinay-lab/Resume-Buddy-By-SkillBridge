import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/preview", "/about", "/help", "/privacy", "/terms", "/contact"].map((path) => ({
    url: new URL(path, SITE_URL).href,
  }));
}
