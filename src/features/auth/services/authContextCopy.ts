import type { AuthScreenMode } from "../schemas/authSchemas";

export type AuthSessionReason = "expired" | null;

export interface AuthContextCopy {
  heading: string;
  description: string;
}

/**
 * Maps validated internal return destinations and controlled auth modes/reasons
 * into focused, calm authentication headings. Never echoes raw query parameters.
 */
export function getAuthContextCopy({
  returnTo = "/dashboard",
  mode,
  sessionReason = null,
}: {
  returnTo?: string;
  mode: AuthScreenMode;
  sessionReason?: AuthSessionReason;
}): AuthContextCopy {
  if (mode === "signup") {
    return {
      heading: "Create your account",
      description: "Save your career profile and build multiple resumes.",
    };
  }

  if (mode === "reset") {
    return {
      heading: "Reset your password",
      description: "Enter your email address to receive a password reset link.",
    };
  }

  if (mode === "reset-sent") {
    return {
      heading: "Check your inbox",
      description:
        "If an account exists for this email, you'll receive instructions to reset your password.",
    };
  }

  if (sessionReason === "expired") {
    return {
      heading: "Welcome back",
      description: "Sign in again to continue.",
    };
  }

  const normalized = returnTo.split("#")[0] ?? "/dashboard";
  const pathname = normalized.split("?")[0] ?? "/dashboard";
  const queryString = normalized.includes("?") ? normalized.split("?")[1] ?? "" : "";
  const params = new URLSearchParams(queryString);

  if (pathname === "/settings") {
    return {
      heading: "Sign in to continue",
      description: "Access your account settings.",
    };
  }

  if (pathname === "/profile" || pathname === "/master-bank") {
    return {
      heading: "Access your career profile",
      description: "Manage your professional information in one place.",
    };
  }

  if (
    pathname === "/published" ||
    (pathname === "/dashboard" && params.get("filter") === "published") ||
    (pathname.startsWith("/resumes/") && params.get("view") === "share")
  ) {
    return {
      heading: "Sign in to publish",
      description: "Create and manage your shareable resume link.",
    };
  }

  if (pathname.startsWith("/resumes/")) {
    return {
      heading: "Continue editing",
      description: "Sign in to access your saved resume.",
    };
  }

  if (pathname === "/create" || pathname === "/onboarding" || pathname === "/tailor") {
    return {
      heading: "Save your progress",
      description: "Keep your resume available across devices.",
    };
  }

  return {
    heading: "Welcome back",
    description: "Pick up where you left off.",
  };
}
