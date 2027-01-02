export const PRODUCTION_ORIGIN = "https://resume-buddy-sand.vercel.app";

const LOCAL_OR_LOOPBACK_HOST_RE = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$/i;

/**
 * Resolves the canonical public origin for metadata, sitemaps, and Schema.org IDs.
 * Never emits localhost, loopback, or ad-hoc Vercel branch preview hosts as canonical URLs.
 */
export function resolveCanonicalOrigin(rawEnvUrl?: string): string {
  const candidate = (rawEnvUrl ?? process.env.APP_URL)?.trim();
  if (!candidate) return PRODUCTION_ORIGIN;

  try {
    const parsed = new URL(candidate);
    if (LOCAL_OR_LOOPBACK_HOST_RE.test(parsed.hostname)) {
      return PRODUCTION_ORIGIN;
    }
    if (
      process.env.VERCEL_ENV === "preview" &&
      parsed.hostname.endsWith(".vercel.app") &&
      parsed.origin !== PRODUCTION_ORIGIN
    ) {
      return PRODUCTION_ORIGIN;
    }
    return parsed.origin;
  } catch {
    return PRODUCTION_ORIGIN;
  }
}

export const SITE_URL = new URL(resolveCanonicalOrigin());

export const PRODUCT_NAME = "Resume Buddy";
export const BRAND_NAME = "Resume Buddy by SkillBridge";
export const ORGANIZATION_NAME = "SkillBridge";

export const SITE_DESCRIPTION =
  "Build a resume that fits the job. Add your experience once, create different resumes for different roles, and review every AI suggestion before you use it.";

/**
 * Curated editorial revision dates used for static public routes in sitemap.xml
 * and Article metadata so builds never fabricate new dates automatically.
 */
export const EDITORIAL_LAST_MODIFIED = {
  home: "2026-12-22",
  howItWorks: "2026-12-22",
  about: "2026-12-22",
  preview: "2026-12-22",
  resumeExamples: "2026-12-22",
  guidesHub: "2026-12-22",
  help: "2026-12-22",
  privacy: "2026-12-22",
  terms: "2026-12-22",
  contact: "2026-12-22",
} as const;

const VALID_SUPPORT_EMAIL_RE = /^[^\s@<>"?&]+@[^\s@<>"?&]+\.[^\s@<>"?&]+$/;

export function getSupportEmail(): string | undefined {
  const support = process.env.SUPPORT_EMAIL?.trim();
  return support && VALID_SUPPORT_EMAIL_RE.test(support) ? support : undefined;
}
