import { createElement, type ComponentType, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthGateView } from "@/components/auth/AuthGateView";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { HomeThemeSwitcher } from "@/components/home/HomeThemeSwitcher";
import { AuthHeader } from "@/components/navigation/AuthHeader";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { ToastProvider } from "@/components/ui/ToastProvider";
import {
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from "@/features/auth/schemas/authSchemas";
import { getAuthContextCopy } from "@/features/auth/services/authContextCopy";
import { formatAuthError } from "@/features/auth/services/authErrors";
import { resolveAuthBackHref } from "@/lib/auth/return-path";

const usePathnameMock = vi.hoisted(() => vi.fn(() => "/sign-in"));

vi.mock("next/navigation", () => ({
  usePathname: () => usePathnameMock(),
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

const Wrap = ({ children }: { children?: ReactNode }) =>
  createElement(
    ThemeProvider as ComponentType<{ children?: ReactNode }>,
    null,
    createElement(
      ToastProvider as ComponentType<{ children?: ReactNode }>,
      null,
      createElement(
        AuthProvider as ComponentType<{ children?: ReactNode }>,
        null,
        children
      )
    )
  );

describe("Auth Redesign — Context Copy, Back Navigation, Validation & Errors", () => {
  it("maps validated internal return paths and modes to controlled copy without echoing arbitrary strings", () => {
    expect(getAuthContextCopy({ returnTo: "/dashboard", mode: "signin" })).toEqual({
      heading: "Welcome back",
      description: "Pick up where you left off.",
    });
    expect(getAuthContextCopy({ returnTo: "/settings", mode: "signin" })).toEqual({
      heading: "Sign in to continue",
      description: "Access your account settings.",
    });
    expect(getAuthContextCopy({ returnTo: "/profile", mode: "signin" })).toEqual({
      heading: "Access your career profile",
      description: "Manage your professional information in one place.",
    });
    expect(getAuthContextCopy({ returnTo: "/create", mode: "signin" })).toEqual({
      heading: "Save your progress",
      description: "Keep your resume available across devices.",
    });
    expect(
      getAuthContextCopy({
        returnTo: "/resumes/11111111-1111-4111-8111-111111111111",
        mode: "signin",
      })
    ).toEqual({
      heading: "Continue editing",
      description: "Sign in to access your saved resume.",
    });
    expect(
      getAuthContextCopy({
        returnTo: "/resumes/11111111-1111-4111-8111-111111111111?view=share",
        mode: "signin",
      })
    ).toEqual({
      heading: "Sign in to publish",
      description: "Create and manage your shareable resume link.",
    });
    expect(
      getAuthContextCopy({
        returnTo: "/dashboard",
        mode: "signin",
        sessionReason: "expired",
      })
    ).toEqual({
      heading: "Welcome back",
      description: "Sign in again to continue.",
    });
    expect(getAuthContextCopy({ returnTo: "/dashboard", mode: "signup" })).toEqual({
      heading: "Create your account",
      description: "Save your career profile and build multiple resumes.",
    });
    expect(getAuthContextCopy({ returnTo: "/dashboard", mode: "reset" })).toEqual({
      heading: "Reset your password",
      description: "Enter your email address to receive a password reset link.",
    });
  });

  it("prevents Back navigation loops to protected routes and blocks open redirects", () => {
    expect(resolveAuthBackHref("/preview", "https://app.test")).toBe("/preview");
    expect(resolveAuthBackHref("/help", "https://app.test")).toBe("/help");
    expect(resolveAuthBackHref("/privacy", "https://app.test")).toBe("/privacy");
    expect(resolveAuthBackHref("/terms", "https://app.test")).toBe("/terms");

    // Protected routes must fall back to "/" to avoid bounce-back loops to /sign-in
    expect(resolveAuthBackHref("/dashboard", "https://app.test")).toBe("/");
    expect(resolveAuthBackHref("/settings", "https://app.test")).toBe("/");
    expect(resolveAuthBackHref("/profile", "https://app.test")).toBe("/");
    expect(resolveAuthBackHref("/onboarding", "https://app.test")).toBe("/");
    expect(resolveAuthBackHref("/sign-in", "https://app.test")).toBe("/");

    // Hostile redirects rejected
    expect(resolveAuthBackHref("https://evil.example/phish", "https://app.test")).toBe("/");
    expect(resolveAuthBackHref("//evil.example", "https://app.test")).toBe("/");
    expect(resolveAuthBackHref("/\\evil.example", "https://app.test")).toBe("/");
  });

  it("validates sign-in, long passphrase signup confirmation match, and password reset schemas", () => {
    expect(signInSchema.safeParse({ email: "user@example.com", password: "secret" }).success).toBe(
      true
    );
    expect(signInSchema.safeParse({ email: "bad-email", password: "secret" }).success).toBe(
      false
    );

    const passphrase =
      "correct horse battery staple with spaces and numbers 2027 without silent truncation!";
    expect(
      signUpSchema.safeParse({
        email: "newuser@example.com",
        password: passphrase,
        confirmPassword: passphrase,
      }).success
    ).toBe(true);

    const mismatch = signUpSchema.safeParse({
      email: "newuser@example.com",
      password: "strong-password-1",
      confirmPassword: "different-password-2",
    });
    expect(mismatch.success).toBe(false);

    expect(resetPasswordSchema.safeParse({ email: "reset@example.com" }).success).toBe(true);
    expect(resetPasswordSchema.safeParse({ email: "invalid" }).success).toBe(false);
  });

  it("formats Firebase errors into friendly copy without leaking internal codes", () => {
    expect(formatAuthError({ code: "auth/invalid-credential" }, "email")).toBe(
      "Email or password is incorrect. Please try again."
    );
    expect(formatAuthError({ code: "auth/network-request-failed" }, "email")).toBe(
      "You're offline. Check your connection and try again."
    );
    expect(formatAuthError({ code: "auth/popup-closed-by-user" }, "google")).toBe(
      "Google sign-in was cancelled."
    );
    expect(formatAuthError({ code: "auth/operation-not-allowed" }, "google")).toBe(
      "Google sign-in is unavailable right now. Try another sign-in method."
    );
    expect(formatAuthError({ code: "auth/too-many-requests" }, "email")).toBe(
      "Too many attempts. Please wait before trying again."
    );

    const unknown = formatAuthError(
      { code: "auth/internal-trace", message: "SECRET_FIREBASE_TRACE" },
      "email"
    );
    expect(unknown).not.toContain("SECRET_FIREBASE_TRACE");
    expect(unknown).not.toContain("auth/");
  });
});

describe("Auth Redesign — Dedicated Navbar, Card Structure & Theme Integration", () => {
  it("renders dedicated 3-column AuthHeader without marketing tabs or floating theme pill on /sign-in", () => {
    usePathnameMock.mockReturnValue("/sign-in");

    const authHeaderHtml = renderToStaticMarkup(
      createElement(Wrap, null, createElement(AuthHeader))
    );
    expect(authHeaderHtml).toContain("grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]");
    expect(authHeaderHtml).toContain('aria-label="Back"');
    expect(authHeaderHtml).toContain("Resume Buddy");
    expect(authHeaderHtml).toContain("by SkillBridge");
    expect(authHeaderHtml).toContain('href="/help?from=%2Fsign-in"');
    expect(authHeaderHtml).toContain("Help");
    expect(authHeaderHtml).toContain('aria-label="Color theme:');
    expect(authHeaderHtml).not.toContain("Features");
    expect(authHeaderHtml).not.toContain("Templates");
    expect(authHeaderHtml).not.toContain("How it works");
    expect(authHeaderHtml).not.toContain("Build my resume");
    expect(authHeaderHtml).not.toMatch(/guest/i);

    const floatingSwitcherHtml = renderToStaticMarkup(
      createElement(
        ThemeProvider as ComponentType<{ children?: ReactNode }>,
        null,
        createElement(HomeThemeSwitcher)
      )
    );
    expect(floatingSwitcherHtml).toBe("");
  });

  it("renders AuthGateView with only ONE Resume Buddy logo and AuthCard Sign-in / Create account / Reset views cleanly", () => {
    const gateHtml = renderToStaticMarkup(
      createElement(Wrap, null, createElement(AuthGateView))
    );
    expect(gateHtml.match(/<span class="sr-only"> home<\/span>/g)?.length).toBe(1);
    expect(gateHtml.match(/>Resume Buddy</g)?.length).toBe(1);
    expect(gateHtml.match(/by SkillBridge/g)?.length).toBe(1);
    expect(gateHtml).toContain("<h1");
    expect(gateHtml).toContain("Welcome back");
    expect(gateHtml).toContain("Continue with Google");
    expect(gateHtml).toContain("Forgot password?");
    expect(gateHtml).toContain("Don&#x27;t have an account?");
    expect(gateHtml).toContain("Create account");
    expect(gateHtml).toContain('href="/terms"');
    expect(gateHtml).toContain('href="/privacy"');
    expect(gateHtml).not.toContain("Sign In with Email");
    expect(gateHtml).not.toContain("OR USE EMAIL");
    expect(gateHtml).not.toMatch(/guest/i);

    const signupHtml = renderToStaticMarkup(
      createElement(
        Wrap,
        null,
        createElement(AuthCard, { initialMode: "signup", headingLevel: "h1" })
      )
    );
    expect(signupHtml).toContain("Create your account");
    expect(signupHtml).toContain("Confirm password");
    expect(signupHtml).toContain("Already have an account?");
    expect(signupHtml).toContain("At least 8 characters");
    expect(signupHtml).not.toMatch(/college|phone|dob|date of birth|guest/i);

    const resetHtml = renderToStaticMarkup(
      createElement(
        Wrap,
        null,
        createElement(AuthCard, { initialMode: "reset", headingLevel: "h1" })
      )
    );
    expect(resetHtml).toContain("Reset your password");
    expect(resetHtml).toContain("Send reset link");
    expect(resetHtml).toContain("Back to sign in");

    const resetDoneHtml = renderToStaticMarkup(
      createElement(
        Wrap,
        null,
        createElement(AuthCard, { initialMode: "reset-sent", headingLevel: "h1" })
      )
    );
    expect(resetDoneHtml).toContain("Check your inbox");
    expect(resetDoneHtml).toContain("Resend email");
    expect(resetDoneHtml).toContain("Change email");
  });
});
