import { resolveActiveTemplateId } from "@/components/templates/registry";
import { ALL_RESUME_TEMPLATE_IDS, type ResumeTemplateId } from "@/types/resume";

const SIMPLE_ROUTES = new Set([
  "/dashboard",
  "/profile",
  "/tailor",
  "/onboarding",
  "/settings",
]);
const DASHBOARD_FILTERS = new Set(["base", "tailored", "published"]);

const CREATE_MODES = new Set(["blank", "import", "tailor"]);
const CREATE_SPACING = new Set(["auto", "compact", "standard"]);
const CREATE_PAPER = new Set(["a4", "letter"]);
const CREATE_FONTS = new Set(["default", "serif", "mono"]);
const RESUME_PATH_RE = /^\/resumes\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_TEMPLATES = new Set<string>(ALL_RESUME_TEMPLATE_IDS);

export function resolveValidTemplateId(raw: unknown): ResumeTemplateId | null {
  return typeof raw === "string" && VALID_TEMPLATES.has(raw)
    ? resolveActiveTemplateId(raw)
    : null;
}

/**
 * Validates post-auth redirect targets against an explicit route allowlist so
 * external or protocol-relative redirects (`//evil.com`, `/\evil.com`, etc.)
 * are always rejected cleanly.
 */
export function resolveSignInReturn(candidate: unknown): string {
  if (typeof candidate !== "string") return "/dashboard";
  if (
    !candidate.startsWith("/") ||
    candidate.startsWith("//") ||
    candidate.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(candidate)
  ) {
    return "/dashboard";
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate, "https://resumebuddy.local");
  } catch {
    return "/dashboard";
  }

  if (parsed.origin !== "https://resumebuddy.local" || parsed.hash) {
    return "/dashboard";
  }

  const { pathname, searchParams } = parsed;

  if (pathname === "/create") {
    const clean = new URLSearchParams();
    const allowedKeys = new Set(["mode", "template", "spacing", "paper", "font"]);
    for (const [key] of searchParams) {
      if (!allowedKeys.has(key)) return "/dashboard";
    }
    const mode = searchParams.get("mode");
    const template = searchParams.get("template");
    const spacing = searchParams.get("spacing");
    const paper = searchParams.get("paper");
    const font = searchParams.get("font");
    if (mode !== null) {
      if (!CREATE_MODES.has(mode)) return "/dashboard";
      clean.set("mode", mode);
    }
    if (template !== null) {
      if (!VALID_TEMPLATES.has(template)) return "/dashboard";
      clean.set("template", template);
    }
    if (spacing !== null) {
      if (!CREATE_SPACING.has(spacing)) return "/dashboard";
      clean.set("spacing", spacing);
    }
    if (paper !== null) {
      if (!CREATE_PAPER.has(paper)) return "/dashboard";
      clean.set("paper", paper);
    }
    if (font !== null) {
      if (!CREATE_FONTS.has(font)) return "/dashboard";
      clean.set("font", font);
    }
    const qs = clean.toString();
    return qs ? `/create?${qs}` : "/create";
  }

  if (pathname === "/published") {
    return "/dashboard?filter=published";
  }

  if (SIMPLE_ROUTES.has(pathname)) {
    const keys = [...searchParams.keys()];
    if (keys.length === 0) return pathname;
    if (
      pathname === "/dashboard" &&
      keys.length === 1 &&
      keys[0] === "filter"
    ) {
      const filter = searchParams.get("filter");
      if (filter && DASHBOARD_FILTERS.has(filter)) {
        return `/dashboard?filter=${filter}`;
      }
    }
    if (
      (pathname === "/onboarding" || pathname === "/tailor") &&
      keys.length === 1 &&
      keys[0] === "template"
    ) {
      const tpl = searchParams.get("template");
      if (tpl && VALID_TEMPLATES.has(tpl)) {
        return `${pathname}?template=${tpl}`;
      }
    }
    return pathname === "/dashboard" ? "/dashboard" : "/dashboard";
  }

  if (RESUME_PATH_RE.test(pathname)) {
    const keys = [...searchParams.keys()];
    if (keys.length === 0) return pathname;
    if (keys.length === 1 && keys[0] === "view") {
      const view = searchParams.get("view");
      if (view === "preview" || view === "share") {
        return `${pathname}?view=${view}`;
      }
    }
    return "/dashboard";
  }

  return "/dashboard";
}

export function buildSignInHref(nextPath?: unknown): string {
  if (typeof nextPath !== "string" || !nextPath.trim()) {
    return "/sign-in";
  }
  const safeNext = resolveSignInReturn(nextPath);
  return `/sign-in?next=${encodeURIComponent(safeNext)}`;
}

export const SETTINGS_RETURN_STORAGE_KEY = "rb_settings_return_path";

const SETTINGS_EXTRA_ROUTES = new Set([
  "/",
  "/preview",
  "/help",
  "/master-bank",
]);
const PROFILE_SECTIONS = new Set([
  "personal",
  "summary",
  "education",
  "experience",
  "internships",
  "projects",
  "skills",
  "certifications",
  "achievements",
  "languages",
  "custom",
]);

/**
 * Resolves a safe internal destination when returning from secondary pages
 * such as `/settings` or `/help`.
 * Accepts workspace routes, `/resumes/:id`, `/preview`, `/help`, or same-origin URLs;
 * rejects `/sign-in`, `/onboarding`, the excluded current route, and external origins.
 */
export function resolveSettingsBackHref(
  candidate: unknown,
  currentOrigin?: string | null,
  options?: { fallback?: string; excludePrefix?: string }
): string {
  const fallback = options?.fallback ?? "/dashboard";
  const excludePrefix = options?.excludePrefix ?? "/settings";

  if (typeof candidate !== "string") return fallback;
  const trimmed = candidate.trim();
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed) || trimmed.includes("\\")) {
    return fallback;
  }

  let relative = trimmed;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    if (!currentOrigin) return fallback;
    try {
      const refUrl = new URL(trimmed);
      if (refUrl.origin !== currentOrigin) return fallback;
      relative = `${refUrl.pathname}${refUrl.search}`;
    } catch {
      return fallback;
    }
  }

  if (!relative.startsWith("/") || relative.startsWith("//")) {
    return fallback;
  }

  let parsed: URL;
  try {
    parsed = new URL(relative, "https://resumebuddy.local");
  } catch {
    return fallback;
  }
  if (parsed.origin !== "https://resumebuddy.local" || parsed.hash) {
    return fallback;
  }

  const { pathname, searchParams } = parsed;
  if (
    pathname === excludePrefix ||
    pathname.startsWith(`${excludePrefix}/`) ||
    pathname === "/sign-in" ||
    pathname === "/onboarding"
  ) {
    return fallback;
  }

  if (pathname === "/templates") return "/preview";
  if (pathname === "/published") return "/dashboard?filter=published";

  if (SETTINGS_EXTRA_ROUTES.has(pathname)) {
    return pathname;
  }

  if (pathname === "/profile") {
    const keys = [...searchParams.keys()];
    if (keys.length === 1 && keys[0] === "section") {
      const section = searchParams.get("section");
      if (section && PROFILE_SECTIONS.has(section)) {
        return `/profile?section=${section}`;
      }
    }
    return "/profile";
  }

  return resolveSignInReturn(`${pathname}${parsed.search}`);
}

export function rememberSettingsReturnPath(candidate: string): void {
  if (typeof window === "undefined") return;
  try {
    const safe = resolveSettingsBackHref(candidate, window.location.origin);
    if (!candidate.startsWith("/settings") && !candidate.startsWith("/sign-in") && !candidate.startsWith("/onboarding")) {
      window.sessionStorage.setItem(SETTINGS_RETURN_STORAGE_KEY, safe);
    }
  } catch {
    // Ignore storage access restrictions.
  }
}

export function readSettingsReturnPath(
  options?: { fallback?: string; excludePrefix?: string }
): string {
  const fallback = options?.fallback ?? "/dashboard";
  if (typeof window === "undefined") return fallback;
  try {
    const stored = window.sessionStorage.getItem(SETTINGS_RETURN_STORAGE_KEY);
    if (stored) {
      return resolveSettingsBackHref(stored, window.location.origin, options);
    }
  } catch {
    // Ignore storage access restrictions.
  }
  return fallback;
}

const PUBLIC_SAFE_AUTH_BACK_PATHS = new Set([
  "/",
  "/preview",
  "/help",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
]);

/**
 * Resolves a safe public route for the `/sign-in` navbar Back button.
 * Only permits unauthenticated-safe internal routes so clicking Back never
 * bounces the visitor back onto a protected page that immediately redirects
 * back to `/sign-in`.
 */
export function resolveAuthBackHref(
  candidate: unknown,
  currentOrigin?: string | null,
  fallback = "/"
): string {
  if (typeof candidate !== "string") return fallback;
  const trimmed = candidate.trim();
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed) || trimmed.includes("\\")) {
    return fallback;
  }

  let relative = trimmed;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    if (!currentOrigin) return fallback;
    try {
      const refUrl = new URL(trimmed);
      if (refUrl.origin !== currentOrigin) return fallback;
      relative = `${refUrl.pathname}${refUrl.search}`;
    } catch {
      return fallback;
    }
  }

  if (!relative.startsWith("/") || relative.startsWith("//")) {
    return fallback;
  }

  let parsed: URL;
  try {
    parsed = new URL(relative, "https://resumebuddy.local");
  } catch {
    return fallback;
  }
  if (parsed.origin !== "https://resumebuddy.local" || parsed.hash) {
    return fallback;
  }

  if (parsed.pathname === "/templates") return "/preview";
  if (PUBLIC_SAFE_AUTH_BACK_PATHS.has(parsed.pathname)) {
    return parsed.pathname;
  }
  return fallback;
}
