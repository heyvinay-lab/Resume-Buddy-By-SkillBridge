"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import { ArrowLeft, Plus } from "lucide-react";
import { AuthProvider, useOptionalAuth } from "@/components/auth/AuthProvider";
import { AccountMenu } from "@/components/navigation/AccountMenu";
import { HeaderFrame } from "@/components/navigation/HeaderFrame";
import { ToastProvider } from "@/components/ui/ToastProvider";
import {
  readSettingsReturnPath,
  resolveSettingsBackHref,
} from "@/lib/auth/return-path";
import { readAuthHint, subscribeAuthHint } from "@/lib/auth/session-hint";

export function resolveSecondaryBackTarget({
  excludePrefix,
  fallback,
}: {
  excludePrefix: string;
  fallback: string;
}): string {
  if (typeof window === "undefined") return fallback;
  const options = { fallback, excludePrefix };
  const params = new URLSearchParams(window.location.search);
  const fromParam = params.get("from");
  if (fromParam) {
    return resolveSettingsBackHref(fromParam, window.location.origin, options);
  }
  const stored = readSettingsReturnPath(options);
  if (stored !== fallback) {
    return stored;
  }
  if (document.referrer) {
    return resolveSettingsBackHref(
      document.referrer,
      window.location.origin,
      options
    );
  }
  return fallback;
}

export interface SecondaryPageHeaderProps {
  title: string;
  skipToId?: string;
  skipLabel?: string;
  backExcludePrefix?: string;
  backFallback?: string;
  publicMode?: boolean;
  showNewResumeAction?: boolean;
  rightActions?: ReactNode;
}

function SecondaryPageHeaderInner({
  title,
  skipToId = "secondary-main",
  skipLabel,
  backExcludePrefix = "/settings",
  backFallback,
  publicMode = false,
  showNewResumeAction = true,
  rightActions,
}: SecondaryPageHeaderProps) {
  const router = useRouter();
  const auth = useOptionalAuth();
  const hasHint = useSyncExternalStore(
    subscribeAuthHint,
    readAuthHint,
    () => false
  );
  const user = auth?.user ?? null;
  // Deferred-auth public routes (e.g. /help) start with auth.loading=false;
  // rely on the session hint until Firebase resolves and clears stale hints.
  const signedIn = Boolean(user || hasHint);
  const resolvedFallback =
    backFallback ?? (publicMode && !signedIn ? "/" : "/dashboard");

  const handleBack = () => {
    router.push(
      resolveSecondaryBackTarget({
        excludePrefix: backExcludePrefix,
        fallback: resolvedFallback,
      })
    );
  };

  return (
    <HeaderFrame
      maxWidth="wide"
      layout="grid"
      sticky
      skipToId={skipToId}
      skipLabel={skipLabel ?? `Skip to ${title.toLowerCase()}`}
      innerClassName="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-3"
    >
      <div className="flex min-w-0 items-center justify-self-start">
        <button
          type="button"
          onClick={handleBack}
          aria-label="Back"
          className="rb-liquid-glass-button inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border px-0 text-xs font-semibold text-ink transition-[background-color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 active:scale-[0.97] sm:min-h-9 sm:min-w-0 sm:px-3.5"
        >
          <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden sm:inline">Back</span>
        </button>
      </div>

      <h1 className="min-w-0 justify-self-center truncate text-center font-display text-sm font-semibold tracking-tight text-ink sm:text-[15px]">
        {title}
      </h1>

      <div className="flex min-w-0 items-center gap-1.5 justify-self-end sm:gap-2">
        {rightActions}

        {showNewResumeAction ? (
          <Link
            href={!publicMode || signedIn ? "/create" : "/sign-in?next=%2Fcreate"}
            prefetch={false}
            aria-label="New Resume"
            className="hidden min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-ink shadow-[var(--shadow-surface)] transition-[background-color,transform] duration-150 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 active:scale-[0.97] sm:inline-flex"
          >
            <Plus aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            <span>New Resume</span>
          </Link>
        ) : null}

        {user ? (
          <AccountMenu alwaysShowNameOnLg showNewResumeOnMobile={showNewResumeAction} />
        ) : publicMode && !signedIn ? (
          <Link
            href="/sign-in"
            prefetch={false}
            className="rb-liquid-glass-button inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold text-ink transition-[background-color,border-color,transform] duration-150 hover:text-accent active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 sm:min-h-9 dark:hover:text-emerald-300"
          >
            Sign in
          </Link>
        ) : null}
      </div>
    </HeaderFrame>
  );
}

export function SecondaryPageHeader(props: SecondaryPageHeaderProps) {
  const existingAuth = useOptionalAuth();
  if (existingAuth) {
    return <SecondaryPageHeaderInner {...props} />;
  }
  return (
    <ToastProvider>
      <AuthProvider>
        <SecondaryPageHeaderInner {...props} />
      </AuthProvider>
    </ToastProvider>
  );
}

export interface SecondaryPageLayoutProps extends SecondaryPageHeaderProps {
  maxWidthClass?: string;
  mainClassName?: string;
  children: ReactNode;
}

export function SecondaryPageLayout({
  title,
  skipToId = "secondary-main",
  skipLabel,
  backExcludePrefix = "/settings",
  backFallback,
  publicMode = false,
  showNewResumeAction = true,
  rightActions,
  maxWidthClass = "max-w-[860px]",
  mainClassName = "",
  children,
}: SecondaryPageLayoutProps) {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <SecondaryPageHeader
        title={title}
        skipToId={skipToId}
        skipLabel={skipLabel}
        backExcludePrefix={backExcludePrefix}
        backFallback={backFallback}
        publicMode={publicMode}
        showNewResumeAction={showNewResumeAction}
        rightActions={rightActions}
      />

      <main
        id={skipToId}
        className={`workspace-enter mx-auto w-full px-4 pt-8 pb-24 sm:px-6 ${maxWidthClass} ${mainClassName}`}
      >
        {children}
      </main>
    </div>
  );
}
