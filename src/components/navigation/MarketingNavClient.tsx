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
import { MobileNavigation } from "@/components/navigation/MobileNavigation";
import { ThemeSwitcher } from "@/components/navigation/ThemeSwitcher";
import { readAuthHint, subscribeAuthHint } from "@/lib/auth/session-hint";

export const MARKETING_NAV_LINKS = [
  { href: "/#features", label: "Features", matchPath: null, hash: "#features" },
  { href: "/preview", label: "Templates", matchPath: "/preview", hash: null },
  { href: "/#how-it-works", label: "How it works", matchPath: null, hash: "#how-it-works" },
  { href: "/#home-faq", label: "FAQ", matchPath: null, hash: "#home-faq" },
] as const;

export function MarketingCenterNav() {
  const pathname = usePathname();
  const [activeHash, setActiveHash] = useState("");

  useEffect(() => {
    const syncHash = () => setActiveHash(window.location.hash || "");
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [pathname]);

  return (
    <nav
      aria-label="Primary marketing navigation"
      className="hidden items-center gap-1 rounded-full border border-border/70 bg-canvas/70 p-1 lg:flex dark:border-white/[0.08] dark:bg-[#0B0B0F]/70"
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
            className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
              isCurrent
                ? "bg-surface text-accent shadow-2xs ring-1 ring-border/70 dark:bg-elevated dark:text-emerald-300 dark:ring-white/10"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function MarketingNavActions() {
  const pathname = usePathname();
  const isSignedIn = useSyncExternalStore(
    subscribeAuthHint,
    readAuthHint,
    () => false
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <ThemeSwitcher layoutId="marketing-theme-pill" />

        <div className="hidden items-center gap-2 md:flex">
          {isSignedIn ? (
            <Link
              href="/dashboard"
              className="inline-flex min-h-9 items-center whitespace-nowrap rounded-full border border-border bg-canvas/70 px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors duration-150 hover:border-accent/45 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:border-white/[0.1] dark:bg-white/[0.04] dark:hover:text-emerald-300"
            >
              Dashboard
            </Link>
          ) : (
            <Link
              href="/sign-in"
              prefetch={false}
              className="inline-flex min-h-9 items-center whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold text-ink-muted transition-colors duration-150 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
            >
              Sign in
            </Link>
          )}

          <Link
            href={isSignedIn ? "/create" : "/sign-in?next=%2Fcreate"}
            prefetch={false}
            className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-ink shadow-xs transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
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
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-canvas/70 text-ink transition-colors duration-150 hover:border-accent/40 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:border-white/[0.1] dark:bg-white/[0.04] lg:hidden"
        >
          <Menu aria-hidden="true" className="h-4 w-4" />
        </button>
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
                className={`flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold transition-colors duration-150 ${
                  isCurrent
                    ? "bg-accent-soft text-accent dark:bg-emerald-500/20 dark:text-emerald-300"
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
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-ink shadow-xs transition-colors duration-150 hover:bg-primary-hover"
          >
            <span>Build my resume</span>
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>

          {isSignedIn ? (
            <Link
              href="/dashboard"
              onClick={() => setDrawerOpen(false)}
              className="flex min-h-11 w-full items-center justify-center rounded-full border border-border bg-canvas px-4 text-sm font-semibold text-ink transition-colors duration-150 hover:border-accent/40 dark:border-white/[0.1]"
            >
              Dashboard
            </Link>
          ) : (
            <Link
              href="/sign-in"
              prefetch={false}
              onClick={() => setDrawerOpen(false)}
              className="flex min-h-11 w-full items-center justify-center rounded-full border border-border bg-canvas px-4 text-sm font-semibold text-ink transition-colors duration-150 hover:border-accent/40 dark:border-white/[0.1]"
            >
              Sign in
            </Link>
          )}
        </div>
      </MobileNavigation>
    </>
  );
}
