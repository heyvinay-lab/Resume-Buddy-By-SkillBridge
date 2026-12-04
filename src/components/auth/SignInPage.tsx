"use client";

import { useRouter } from "next/navigation";
import { AuthCard } from "@/components/auth/AuthCard";
import { useAuth } from "@/components/auth/AuthProvider";
import { MarketingFooter, MarketingHeader } from "@/components/home/MarketingChrome";

export function SignInPage({ returnTo }: { returnTo: string }) {
  const router = useRouter();
  const { user } = useAuth();

  return <>
    <MarketingHeader />
    <main id="main-content" className="mx-auto w-full max-w-lg px-4 py-12 sm:py-16">
      <h1 className="mb-2 text-3xl font-bold tracking-tight">Your Resume Buddy workspace</h1>
      <p className="mb-6 text-sm leading-6 text-ink-muted">Sign in to access your resumes and career profile.</p>
      {user && !user.isAnonymous
        ? <button className="rounded-lg bg-accent px-4 py-3 font-semibold text-white" onClick={() => router.replace(returnTo)}>Open my workspace</button>
        : <AuthCard onSuccess={() => router.replace(returnTo)} />}
    </main>
    <MarketingFooter />
  </>;
}
