import { RESUME_TEMPLATE_IDS, type ResumeTemplateId } from "@/types/resume";

const SIMPLE_ROUTES = new Set([
  "/dashboard",
  "/profile",
  "/tailor",
  "/onboarding",
  "/settings",
  "/published",
]);

const CREATE_MODES = new Set(["blank", "import", "tailor"]);
const RESUME_PATH_RE = /^\/resumes\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_TEMPLATES = new Set<string>(RESUME_TEMPLATE_IDS);

export function resolveValidTemplateId(raw: unknown): ResumeTemplateId | null {
  return typeof raw === "string" && VALID_TEMPLATES.has(raw)
    ? (raw as ResumeTemplateId)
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
    for (const [key] of searchParams) {
      if (key !== "mode" && key !== "template") return "/dashboard";
    }
    const mode = searchParams.get("mode");
    const template = searchParams.get("template");
    if (mode !== null) {
      if (!CREATE_MODES.has(mode)) return "/dashboard";
      clean.set("mode", mode);
    }
    if (template !== null) {
      if (!VALID_TEMPLATES.has(template)) return "/dashboard";
      clean.set("template", template);
    }
    const qs = clean.toString();
    return qs ? `/create?${qs}` : "/create";
  }

  if (SIMPLE_ROUTES.has(pathname)) {
    const keys = [...searchParams.keys()];
    if (keys.length === 0) return pathname;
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
    return "/dashboard";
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
