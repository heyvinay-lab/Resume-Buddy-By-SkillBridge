"use client";

import type { ReactNode } from "react";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthHeader } from "@/components/navigation/AuthHeader";
import "@/components/home/home-redesign.css";

export function AuthGateView({
  themeLayoutId = "authgate-theme-pill",
  backHref,
  children,
}: {
  themeLayoutId?: string;
  backHref?: string;
  children?: ReactNode;
}) {
  return (
    <div className="rb-home-scope relative isolate flex min-h-dvh flex-col overflow-x-clip bg-canvas text-ink">
      <div
        aria-hidden="true"
        className="rb-home-hero-backdrop pointer-events-none absolute inset-x-0 top-0 -z-10 h-[560px] print:hidden"
      />
      <AuthHeader themeLayoutId={themeLayoutId} backHref={backHref} />

      <main
        id="auth-main"
        className="mx-auto flex w-full max-w-[448px] flex-1 flex-col justify-center px-4 py-5 sm:px-0 sm:py-8"
      >
        {children ?? <AuthCard headingLevel="h1" />}
      </main>
    </div>
  );
}
