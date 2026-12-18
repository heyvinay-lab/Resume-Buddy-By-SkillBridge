"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ArrowRight, Menu } from "lucide-react";
import { BrandIdentity } from "@/components/navigation/BrandIdentity";
import { MARKETING_NAV_LINKS } from "@/components/navigation/MarketingNavClient";
import { MobileNavigation } from "@/components/navigation/MobileNavigation";
import { ThemeSwitcher } from "@/components/navigation/ThemeSwitcher";
import { readAuthHint, subscribeAuthHint } from "@/lib/auth/session-hint";

export function HomeHeader() {
  const pathname = usePathname();
  const [activeHash, setActiveHash] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const isSignedIn = useSyncExternalStore(
    subscribeAuthHint,
    readAuthHint,
    () => false
  );

  useEffect(() => {
    const syncHash = () => setActiveHash(window.location.hash || "");
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [pathname]);

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-6 sm:pt-4 pointer-events-none print:hidden">
      <a
        href="#main-content"
        className="sr-only pointer-events-auto rounded-full bg-surface px-4 py-2 text-xs font-semibold text-ink shadow-md ring-2 ring-accent focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 dark:bg-elevated"
      >
        Skip to content
      </a>

      <div className="pointer-events-auto mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 rounded-full border border-border/90 bg-surface/90 px-3 shadow-[0_8px_28px_-12px_rgba(20,20,19,0.12)] backdrop-blur-md transition-colors duration-150 dark:border-white/[0.11] dark:bg-[#14141B]/90 dark:shadow-[0_14px_34px_-12px_rgba(0,0,0,0.7)] sm:h-[60px] sm:px-4">
        <BrandIdentity href="/" size={28} bylineVisibility="sm" />

        <nav
          aria-label="Primary marketing navigation"
          className="hidden items-center gap-1 lg:flex"
        >
          {MARKETING_NAV_LINKS.map((item) => {
            const isCurrent = item.matchPath
              ? pathname === item.matchPath
              : pathname === "/" && item.hash === activeHash;

            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                aria-current={isCurrent ? "page" : undefined}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${
                  isCurrent
                    ? "bg-canvas text-ink font-semibold dark:bg-white/[0.08]"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <ThemeSwitcher layoutId="home-theme-pill" />

          <div className="hidden items-center gap-1.5 md:flex">
            {isSignedIn ? (
              <Link
                href="/dashboard"
                className="inline-flex min-h-9 items-center whitespace-nowrap rounded-full border border-border bg-canvas/70 px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors duration-150 hover:border-accent/45 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 dark:border-white/[0.1] dark:bg-white/[0.04] dark:hover:text-purple-300"
              >
                Dashboard
              </Link>
            ) : (
              <Link
                href="/sign-in"
                prefetch={false}
                className="inline-flex min-h-9 items-center whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold text-ink-muted transition-colors duration-150 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
              >
                Sign in
              </Link>
            )}

            <Link
              href={isSignedIn ? "/create" : "/sign-in?next=%2Fcreate"}
              prefetch={false}
              className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-accent px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors duration-150 hover:bg-purple-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            >
              <span>Build my resume</span>
              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          </div>

          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={drawerOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-canvas/70 text-ink transition-colors duration-150 hover:border-accent/40 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 dark:border-white/[0.1] dark:bg-white/[0.04] lg:hidden"
          >
            <Menu aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      </div>

      <MobileNavigation
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Navigation menu"
        brandHref="/"
        triggerRef={menuButtonRef}
      >
        <nav aria-label="Mobile marketing navigation" className="space-y-1">
          {MARKETING_NAV_LINKS.map((item) => {
            const isCurrent = item.matchPath ? pathname === item.matchPath : false;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                aria-current={isCurrent ? "page" : undefined}
                onClick={() => setDrawerOpen(false)}
                className={`flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${
                  isCurrent
                    ? "bg-accent-soft text-accent dark:bg-purple-500/20 dark:text-purple-300"
                    : "text-ink hover:bg-canvas"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-5 space-y-2 border-t border-border/80 pt-5 dark:border-white/[0.08]">
          <Link
            href={isSignedIn ? "/create" : "/sign-in?next=%2Fcreate"}
            prefetch={false}
            onClick={() => setDrawerOpen(false)}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-accent px-4 text-sm font-semibold text-white shadow-xs transition-colors duration-150 hover:bg-purple-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          >
            <span>Build my resume</span>
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>

          {isSignedIn ? (
            <Link
              href="/dashboard"
              onClick={() => setDrawerOpen(false)}
              className="flex min-h-11 w-full items-center justify-center rounded-full border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors duration-150 hover:border-accent/45 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 dark:border-white/[0.1]"
            >
              Open Dashboard
            </Link>
          ) : (
            <Link
              href="/sign-in"
              prefetch={false}
              onClick={() => setDrawerOpen(false)}
              className="flex min-h-11 w-full items-center justify-center rounded-full border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors duration-150 hover:border-accent/45 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 dark:border-white/[0.1]"
            >
              Sign in
            </Link>
          )}
        </div>
      </MobileNavigation>
    </header>
  );
}
