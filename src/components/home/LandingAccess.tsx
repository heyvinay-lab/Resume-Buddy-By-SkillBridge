"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthProvider, useAuth, useOptionalAuth } from "@/components/auth/AuthProvider";
import { BrandLoader } from "@/components/ui/BrandLoader";
import { MotionRoot } from "@/components/ui/MotionPrimitives";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { resolvePostAuthDestination } from "@/lib/auth/resolve-post-auth-client";
import { actionClass } from "./MarketingChrome";

function WorkspaceAccess() {
  const { user, loading, isConfigured } = useAuth();
  const router = useRouter();
  const [routing, setRouting] = useState(false);

  const handleSignedIn = async () => {
    setRouting(true);
    try {
      const nextRoute = await resolvePostAuthDestination("/dashboard");
      router.push(nextRoute);
    } catch {
      setRouting(false);
    }
  };

  if (routing) {
    return (
      <div className="flex min-h-[260px] flex-col items-center justify-center rounded-3xl border border-border/90 bg-surface/95 p-6 text-center shadow-lg shadow-black/5 dark:border-white/[0.09] dark:shadow-black/30">
        <BrandLoader
          variant="card"
          size={30}
          label="Opening your Resume Studio…"
        />
      </div>
    );
  }

  if (!user && isConfigured) {
    return (
      <div aria-busy={loading}>
        <AuthCard onSuccess={handleSignedIn} />
      </div>
    );
  }

  return (
    <div className="space-y-5 rounded-3xl border border-border/90 bg-surface/95 p-6 shadow-lg shadow-black/5 dark:shadow-black/30 sm:p-7">
      <div className="flex items-start gap-3">
        {user && (
          <CheckCircle2
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0 text-accent dark:text-emerald-300"
          />
        )}
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight">
            {user ? "Your workspace is ready" : "Your Resume Buddy workspace"}
          </h2>
          <p className="mt-1 text-sm leading-6 text-ink-muted">
            Access your career profile, tailored resumes, and shared links.
          </p>
        </div>
      </div>
      <Link
        href={user ? "/dashboard" : "/sign-in"}
        className={`${actionClass} w-full justify-between`}
      >
        {user ? "Open My Resumes" : "Sign in"}{" "}
        <ArrowRight aria-hidden="true" className="size-4" />
      </Link>
    </div>
  );
}

export function LandingAccess() {
  const existingAuth = useOptionalAuth();
  if (existingAuth) {
    return <WorkspaceAccess />;
  }

  return (
    <MotionRoot>
      <ToastProvider>
        <AuthProvider>
          <WorkspaceAccess />
        </AuthProvider>
      </ToastProvider>
    </MotionRoot>
  );
}
