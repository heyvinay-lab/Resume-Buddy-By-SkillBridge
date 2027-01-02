import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config/site";

const PRIVATE_PATHS = [
  "/api/",
  "/sign-in",
  "/create",
  "/dashboard",
  "/onboarding",
  "/profile",
  "/master-bank",
  "/tailor",
  "/resumes/",
  "/published",
  "/settings",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // Conventional search engines & default baseline
      {
        userAgent: ["Googlebot", "Bingbot", "Applebot", "*"],
        allow: "/",
        disallow: PRIVATE_PATHS,
      },
      // AI search discovery & live user-initiated retrieval agents
      {
        userAgent: [
          "OAI-SearchBot",
          "ChatGPT-User",
          "Claude-SearchBot",
          "Claude-User",
          "PerplexityBot",
          "Perplexity-User",
        ],
        allow: "/",
        disallow: PRIVATE_PATHS,
      },
      // Foundation-model training crawlers (kept separate for explicit policy control)
      {
        userAgent: ["GPTBot", "ClaudeBot", "Google-Extended"],
        allow: "/",
        disallow: PRIVATE_PATHS,
      },
    ],
    sitemap: new URL("/sitemap.xml", SITE_URL).href,
  };
}
