"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthGateView } from "@/components/auth/AuthGateView";
import { useAuth } from "@/components/auth/AuthProvider";
import { actionClass } from "@/components/home/MarketingChrome";

export function SignInPage({ returnTo }: { returnTo: string }) {
  const router = useRouter();
  const { user } = useAuth();

  return <AuthGateView themeLayoutId="signin-theme-pill">
    <h1 className="sr-only">Sign in to Resume Buddy</h1>
    {user && !user.isAnonymous
      ? <div className="rounded-3xl border border-border bg-surface p-6 shadow-sm">
        <h2 className="mb-2 font-display text-xl font-bold">Your Resume Buddy workspace</h2>
        <button type="button" className={`${actionClass} mt-3 w-full justify-between`} onClick={() => router.replace(returnTo)}>
          Open my workspace <ArrowRight aria-hidden="true" className="size-4" />
        </button>
      </div>
      : <AuthCard onSuccess={() => router.replace(returnTo)} />}
  </AuthGateView>;
}
