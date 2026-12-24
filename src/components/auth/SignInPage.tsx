"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthGateView } from "@/components/auth/AuthGateView";
import { useAuth } from "@/components/auth/AuthProvider";
import { useAuthRedirect } from "@/features/auth/hooks/useAuthRedirect";
import type { AuthScreenMode } from "@/features/auth/schemas/authSchemas";
import type { AuthSessionReason } from "@/features/auth/services/authContextCopy";

export function SignInPage({
  returnTo,
  initialMode = "signin",
  sessionReason = null,
}: {
  returnTo: string;
  initialMode?: AuthScreenMode;
  sessionReason?: AuthSessionReason;
}) {
  const { user, loading } = useAuth();
  const { redirecting, navigateAfterAuth } = useAuthRedirect(returnTo);
  const autoRedirectedRef = useRef(false);

  // Redirect already-authenticated visitors cleanly away from /sign-in once per session
  useEffect(() => {
    if (!loading && user && !autoRedirectedRef.current) {
      autoRedirectedRef.current = true;
      void navigateAfterAuth();
    }
  }, [loading, user, navigateAfterAuth]);

  return (
    <AuthGateView themeLayoutId="signin-theme-pill">
      {user ? (
        <div className="w-full rounded-[24px] border border-border/90 bg-surface p-6 shadow-xs sm:p-8 dark:border-white/[0.1]">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">
            Opening your workspace
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
            You&apos;re already signed in. Taking you back to Resume Buddy.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              disabled={redirecting}
              onClick={() => void navigateAfterAuth()}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-[15px] font-semibold text-primary-ink shadow-xs transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-60"
            >
              {redirecting ? (
                <>
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                  <span>Redirecting...</span>
                </>
              ) : (
                <>
                  <span>Continue to workspace</span>
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </>
              )}
            </button>
            <Link
              href="/dashboard"
              className="text-center text-xs font-medium text-ink-muted hover:text-ink"
            >
              Go to My Resumes
            </Link>
          </div>
        </div>
      ) : (
        <AuthCard
          headingLevel="h1"
          returnTo={returnTo}
          initialMode={initialMode}
          sessionReason={sessionReason}
          onSuccess={navigateAfterAuth}
        />
      )}
    </AuthGateView>
  );
}
