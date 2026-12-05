"use client";

import { useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthGateView } from "@/components/auth/AuthGateView";
import { useAuth } from "@/components/auth/AuthProvider";
import { actionClass } from "@/components/home/MarketingChrome";
import { resolvePostAuthDestination } from "@/lib/auth/resolve-post-auth-client";

export function SignInPage({ returnTo }: { returnTo: string }) {
  const router = useRouter();
  const { user } = useAuth();
  const [routing, setRouting] = useState(false);

  const navigateAfterAuth = async () => {
    setRouting(true);
    try {
      const destination = await resolvePostAuthDestination(returnTo);
      router.replace(destination);
    } finally {
      setRouting(false);
    }
  };

  return (
    <AuthGateView themeLayoutId="signin-theme-pill">
      <h1 className="sr-only">Sign in to Resume Buddy</h1>
      {user ? (
        <div className="rounded-3xl border border-border bg-surface p-6 shadow-sm dark:border-white/[0.08]">
          <h2 className="mb-2 font-display text-xl font-bold">
            Your Resume Buddy workspace
          </h2>
          <p className="text-sm text-ink-muted">
            Continue to your profile, tailored drafts, and live A4 exports.
          </p>
          <button
            type="button"
            disabled={routing}
            className={`${actionClass} mt-4 w-full justify-between disabled:opacity-60`}
            onClick={() => void navigateAfterAuth()}
          >
            <span>{routing ? "Opening workspace..." : "Open my workspace"}</span>
            {routing ? (
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <ArrowRight aria-hidden="true" className="size-4" />
            )}
          </button>
        </div>
      ) : (
        <AuthCard onSuccess={navigateAfterAuth} />
      )}
    </AuthGateView>
  );
}
