"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthProvider, useAuth } from "@/components/auth/AuthProvider";
import { MotionRoot } from "@/components/ui/MotionPrimitives";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { actionClass } from "./MarketingChrome";

function WorkspaceAccess() {
  const { user, loading, isConfigured } = useAuth();
  const router = useRouter();

  if (!user && isConfigured) {
    return <div aria-busy={loading}><AuthCard showGuest={false} onSuccess={() => router.push("/dashboard")} /></div>;
  }

  return <div className="space-y-5 rounded-3xl border border-border/90 bg-surface/95 p-6 shadow-lg shadow-black/5 dark:shadow-black/30 sm:p-7">
    <div className="flex items-start gap-3">
      {user && <CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-accent dark:text-purple-300" />}
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight">{user ? "Welcome back" : "Your Resume Buddy workspace"}</h2>
        <p className="mt-1 text-sm leading-6 text-ink-muted">Access your career profile, tailored resumes, and shared links.</p>
      </div>
    </div>
    <Link href={user ? "/dashboard" : "/sign-in"} className={`${actionClass} w-full justify-between`}>
      {user ? "Open My Resumes" : "Sign in"} <ArrowRight aria-hidden="true" className="size-4" />
    </Link>
  </div>;
}

export function LandingAccess() {
  return <MotionRoot><ToastProvider><AuthProvider><WorkspaceAccess /></AuthProvider></ToastProvider></MotionRoot>;
}
