"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ArrowLeft, HelpCircle } from "lucide-react";
import { BrandIdentity } from "@/components/navigation/BrandIdentity";
import { HeaderFrame } from "@/components/navigation/HeaderFrame";
import { ThemeSwitcher } from "@/components/navigation/ThemeSwitcher";
import { resolveAuthBackHref } from "@/lib/auth/return-path";

interface AuthHeaderProps {
  themeLayoutId?: string;
  backHref?: string;
  backLabel?: string;
}

const emptySubscribe = () => () => {};

function getClientAuthBackHref(explicit?: string): string {
  if (typeof window === "undefined") {
    return resolveAuthBackHref(explicit, null, "/");
  }
  if (explicit) {
    return resolveAuthBackHref(explicit, window.location.origin, "/");
  }
  const fromParam = new URLSearchParams(window.location.search).get("from");
  if (fromParam) {
    return resolveAuthBackHref(fromParam, window.location.origin, "/");
  }
  if (document.referrer) {
    return resolveAuthBackHref(document.referrer, window.location.origin, "/");
  }
  return "/";
}

export function AuthHeader({
  themeLayoutId = "auth-header-theme-pill",
  backHref,
  backLabel = "Back",
}: AuthHeaderProps = {}) {
  const staticFallback = resolveAuthBackHref(backHref, null, "/");
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const resolvedBack = hydrated ? getClientAuthBackHref(backHref) : staticFallback;

  return (
    <HeaderFrame
      maxWidth="wide"
      layout="grid"
      sticky
      skipToId="auth-main"
      skipLabel="Skip to sign in"
      innerClassName="flex items-center justify-between gap-1.5 min-[375px]:grid min-[375px]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] min-[375px]:gap-2 sm:gap-3"
    >
      <div className="flex min-w-0 items-center justify-self-start">
        <Link
          href={resolvedBack}
          prefetch={false}
          aria-label={backLabel}
          className="rb-liquid-glass-button inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border px-0 text-xs font-semibold text-ink transition-[background-color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 active:scale-[0.97] sm:min-h-9 sm:min-w-0 sm:px-3.5"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" />
          <span className="hidden sm:inline">{backLabel}</span>
        </Link>
      </div>

      <div className="min-w-0 justify-self-center">
        <BrandIdentity
          href="/"
          size={21}
          bylineVisibility="always"
          animateLogo="none"
          className="gap-1.5 min-[360px]:gap-2"
          wordmarkClassName="[&>span:first-child]:text-[13.5px] min-[360px]:[&>span:first-child]:text-[15px] [&>span:nth-child(2)]:text-[9.5px] min-[360px]:[&>span:nth-child(2)]:text-[10px]"
        />
      </div>

      <div className="flex min-w-0 items-center gap-1.5 justify-self-end sm:gap-2">
        <ThemeSwitcher layoutId={themeLayoutId} variant="adaptive" compact />

        <Link
          href="/help?from=%2Fsign-in"
          prefetch={false}
          aria-label="Help Center"
          title="Help Center"
          className="rb-liquid-glass-button inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border px-0 text-xs font-semibold text-ink transition-[background-color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 active:scale-[0.97] sm:min-h-9 sm:min-w-0 sm:px-3"
        >
          <HelpCircle aria-hidden="true" className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" />
          <span className="hidden sm:inline">Help</span>
        </Link>
      </div>
    </HeaderFrame>
  );
}
