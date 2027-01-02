"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AuthGateView } from "@/components/auth/AuthGateView";
import { BrandLoader } from "@/components/ui/BrandLoader";
import { useAuth } from "@/components/auth/AuthProvider";
import {
  ContextualPageHeader,
  type BreadcrumbItem,
} from "@/components/navigation/ContextualPageHeader";
import { WorkspaceHeader } from "@/components/navigation/WorkspaceHeader";
import {
  buildSignInHref,
  rememberSettingsReturnPath,
} from "@/lib/auth/return-path";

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
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user && isConfigured) {
      const target = `${window.location.pathname}${window.location.search}`;
      router.replace(buildSignInHref(target));
    }
  }, [loading, user, isConfigured, router]);

  useEffect(() => {
    if (!user || !pathname) return;
    rememberSettingsReturnPath(`${window.location.pathname}${window.location.search}`);
  }, [user, pathname]);

  if (loading || (!user && isConfigured)) {
    if (hideWorkspaceNav) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-canvas px-4 text-ink">
          <BrandLoader
            variant="pill"
            label={loading ? "Loading your workspace..." : "Redirecting to sign in..."}
          />
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-canvas text-ink print:min-h-0 print:bg-white">
        <WorkspaceHeader maxWidth={maxWidth} />
        <div className="flex min-h-[calc(100vh-5rem)] items-center justify-center px-4">
          <BrandLoader
            variant="pill"
            label={loading ? "Loading your workspace..." : "Redirecting to sign in..."}
          />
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
        className={`mx-auto w-full px-3 pt-4 pb-14 sm:px-6 sm:pt-5 sm:pb-14 lg:px-8 print:max-w-none print:p-0 ${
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
