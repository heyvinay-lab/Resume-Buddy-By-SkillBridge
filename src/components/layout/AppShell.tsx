"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { AuthGateView } from "@/components/auth/AuthGateView";
import { useAuth } from "@/components/auth/AuthProvider";
import {
  ContextualPageHeader,
  type BreadcrumbItem,
} from "@/components/navigation/ContextualPageHeader";
import { WorkspaceHeader } from "@/components/navigation/WorkspaceHeader";
import { buildSignInHref } from "@/lib/auth/return-path";

export function AppShell({
  title,
  subtitle,
  breadcrumbs,
  actions,
  hidePageHeader = false,
  hideWorkspaceNav = false,
  maxWidth = "6xl",
  children,
}: {
  title: string;
  subtitle?: string;
  breadcrumbs?: readonly BreadcrumbItem[];
  actions?: ReactNode;
  hidePageHeader?: boolean;
  hideWorkspaceNav?: boolean;
  maxWidth?: "6xl" | "7xl";
  children: ReactNode;
}) {
  const { user, loading, isConfigured } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user && isConfigured) {
      const target = `${window.location.pathname}${window.location.search}`;
      router.replace(buildSignInHref(target));
    }
  }, [loading, user, isConfigured, router]);

  if (loading || (!user && isConfigured)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-ink">
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface px-5 py-3 shadow-xs dark:border-white/[0.1]">
          <Loader2 className="h-4 w-4 animate-spin text-accent" />
          <span className="text-sm font-medium text-ink-muted">
            {loading ? "Loading your workspace..." : "Redirecting to sign in..."}
          </span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthGateView themeLayoutId="authgate-theme-pill" />;
  }

  if (hideWorkspaceNav) {
    return (
      <div className="min-h-screen bg-canvas text-ink print:min-h-0 print:bg-white">
        {children}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas text-ink print:min-h-0 print:bg-white">
      <WorkspaceHeader maxWidth={maxWidth} />

      <div
        className={`mx-auto w-full px-3 pt-6 pb-16 sm:px-6 sm:pt-8 sm:pb-16 lg:px-8 print:max-w-none print:p-0 ${
          maxWidth === "7xl" ? "max-w-7xl" : "max-w-6xl"
        }`}
      >
        {!hidePageHeader ? (
          <ContextualPageHeader
            title={title}
            subtitle={subtitle}
            breadcrumbs={breadcrumbs}
            actions={actions}
          />
        ) : null}

        <main id="main-content" className="print:w-full">
          {children}
        </main>
      </div>
    </div>
  );
}
