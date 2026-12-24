"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ArrowRight,
  FileText,
  HelpCircle,
  LayoutTemplate,
  LogOut,
  Menu,
  Plus,
  Settings2,
  UserRound,
} from "lucide-react";
import { AuthProvider, useOptionalAuth } from "@/components/auth/AuthProvider";
import { AccountMenu } from "@/components/navigation/AccountMenu";
import { BrandIdentity } from "@/components/navigation/BrandIdentity";
import { HeaderFrame } from "@/components/navigation/HeaderFrame";
import { MobileNavigation } from "@/components/navigation/MobileNavigation";
import { ToastProvider, useOptionalToast } from "@/components/ui/ToastProvider";
import { rememberSettingsReturnPath } from "@/lib/auth/return-path";
import { readAuthHint, subscribeAuthHint } from "@/lib/auth/session-hint";

export const MARKETING_NAV_LINKS = [
  { href: "/#features", label: "Features", matchPath: null, hash: "#features" },
  { href: "/preview", label: "Templates", matchPath: "/preview", hash: null },
  { href: "/#how-it-works", label: "How it works", matchPath: null, hash: "#how-it-works" },
  { href: "/#home-faq", label: "FAQ", matchPath: null, hash: "#home-faq" },
] as const;

export const WORKSPACE_NAV_ITEMS = [
  { href: "/dashboard", label: "My Resumes", shortLabel: "My Resumes", icon: FileText },
  { href: "/profile", label: "Career Profile", shortLabel: "Profile", icon: UserRound },
  { href: "/preview", label: "Templates", shortLabel: "Templates", icon: LayoutTemplate },
] as const;

export function isWorkspaceNavActive(
  href: string,
  pathname: string | null | undefined
): boolean {
  const path = pathname ?? "";
  if (href === "/dashboard") {
    return (
      path === "/dashboard" ||
      path === "/published" ||
      path === "/create" ||
      path === "/tailor" ||
      path.startsWith("/resumes/")
    );
  }
  if (href === "/profile") {
    return path === "/profile" || path === "/master-bank";
  }
  if (href === "/preview") {
    return path === "/preview";
  }
  return false;
}

interface SharedHeaderProps {
  maxWidth?: "6xl" | "7xl" | "public" | "wide";
  skipToId?: string;
  onAuthChange?: (signedIn: boolean) => void;
}

function SharedHeaderInner({
  maxWidth = "wide",
  skipToId = "main-content",
  onAuthChange,
}: SharedHeaderProps) {
  const pathname = usePathname();
  const auth = useOptionalAuth();
  const toast = useOptionalToast();
  const hasSessionHint = useSyncExternalStore(
    subscribeAuthHint,
    readAuthHint,
    () => false
  );

  const [activeHash, setActiveHash] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const syncHash = () => setActiveHash(window.location.hash || "");
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [pathname]);

  useEffect(() => {
    if (auth && !auth.loading) {
      onAuthChange?.(Boolean(auth.user));
    }
  }, [auth, onAuthChange]);

  const user = auth?.user ?? null;
  const signedIn = auth
    ? Boolean(auth.user) || (!auth.loading ? false : hasSessionHint)
    : hasSessionHint;

  const handleMobileLogout = async () => {
    setDrawerOpen(false);
    await auth?.logout();
    toast?.showToast({ type: "info", message: "Signed out." });
  };

  return (
    <>
      <HeaderFrame maxWidth={maxWidth} sticky skipToId={skipToId}>
        <BrandIdentity
          href={signedIn ? "/dashboard" : "/"}
          size={24}
          bylineVisibility="always"
          animateLogo="entrance"
        />

        {signedIn ? (
          <nav
            aria-label="Workspace navigation"
            className="rb-liquid-glass-well hidden items-center gap-1 rounded-full border p-1 lg:flex"
          >
            {WORKSPACE_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isWorkspaceNavActive(item.href, pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={false}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-[color,background-color,transform] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
                    active
                      ? "rb-liquid-glass-pill-accent text-[#065F46] dark:text-emerald-300"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  <span className="xl:hidden">{item.shortLabel}</span>
                  <span className="hidden xl:inline">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        ) : (
          <nav
            aria-label="Primary marketing navigation"
            className="rb-liquid-glass-well hidden items-center gap-1 rounded-full border p-1 lg:flex"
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
                  className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-[color,background-color,transform] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
                    isCurrent
                      ? "rb-liquid-glass-pill text-accent dark:text-emerald-300"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {signedIn ? (
            <>
              <Link
                href="/create"
                aria-label="New Resume"
                className="hidden min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-ink shadow-[var(--shadow-surface)] transition-[background-color,transform] duration-150 hover:bg-primary-hover active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 sm:inline-flex"
              >
                <Plus aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span>New Resume</span>
              </Link>

              {user ? (
                <AccountMenu />
              ) : (
                <Link
                  href="/dashboard"
                  className="rb-liquid-glass-button hidden min-h-9 items-center whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold text-ink transition-[background-color,border-color,transform] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 md:inline-flex"
                >
                  Dashboard
                </Link>
              )}
            </>
          ) : (
            <>
              <Link
                href="/sign-in"
                prefetch={false}
                className="hidden min-h-9 items-center whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold text-ink-muted transition-colors duration-150 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 md:inline-flex"
              >
                Sign in
              </Link>

              <Link
                href="/sign-in?next=%2Fcreate"
                prefetch={false}
                className="hidden min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-ink shadow-[var(--shadow-surface)] transition-[background-color,transform] duration-150 hover:bg-primary-hover active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 sm:inline-flex"
              >
                <span>Build my resume</span>
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
              </Link>
            </>
          )}

          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label={signedIn ? "Open workspace navigation" : "Open navigation menu"}
            aria-expanded={drawerOpen}
            className="rb-liquid-glass-button inline-flex h-11 w-11 items-center justify-center rounded-full border text-ink transition-[background-color,border-color,transform] duration-150 hover:text-accent active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 sm:h-10 sm:w-10 dark:hover:text-emerald-300 lg:hidden"
          >
            <Menu aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      </HeaderFrame>

      <MobileNavigation
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={signedIn ? "Workspace navigation" : "Navigation menu"}
        brandHref={signedIn ? "/dashboard" : "/"}
        triggerRef={menuButtonRef}
      >
        <div className="space-y-4">
          <Link
            href={signedIn ? "/create" : "/sign-in?next=%2Fcreate"}
            prefetch={false}
            onClick={() => setDrawerOpen(false)}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-ink shadow-xs transition-colors duration-150 hover:bg-primary-hover"
          >
            {signedIn ? (
              <>
                <Plus aria-hidden="true" className="h-4 w-4" />
                <span>New Resume</span>
              </>
            ) : (
              <>
                <span>Build my resume</span>
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </>
            )}
          </Link>

          <nav
            aria-label={signedIn ? "Mobile workspace navigation" : "Mobile marketing navigation"}
            className="space-y-1"
          >
            {signedIn
              ? WORKSPACE_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = isWorkspaceNavActive(item.href, pathname);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch={false}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setDrawerOpen(false)}
                      className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors duration-150 ${
                        active
                          ? "bg-accent-soft text-accent dark:bg-emerald-500/20 dark:text-emerald-300"
                          : "text-ink hover:bg-canvas"
                      }`}
                    >
                      <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })
              : MARKETING_NAV_LINKS.map((item) => {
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

          <div className="space-y-1 border-t border-border/80 pt-3 dark:border-white/[0.08]">
            {signedIn ? (
              <>
                <Link
                  href="/settings"
                  aria-current={pathname === "/settings" ? "page" : undefined}
                  onClick={() => {
                    if (typeof window !== "undefined") {
                      rememberSettingsReturnPath(
                        `${window.location.pathname}${window.location.search}`
                      );
                    }
                    setDrawerOpen(false);
                  }}
                  className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors duration-150 ${
                    pathname === "/settings"
                      ? "bg-accent-soft text-accent dark:bg-emerald-500/20 dark:text-emerald-300"
                      : "text-ink hover:bg-canvas"
                  }`}
                >
                  <Settings2 aria-hidden="true" className="h-4 w-4 shrink-0 text-ink-muted" />
                  Account Settings
                </Link>
                <Link
                  href="/help"
                  onClick={() => {
                    if (typeof window !== "undefined") {
                      rememberSettingsReturnPath(
                        `${window.location.pathname}${window.location.search}`
                      );
                    }
                    setDrawerOpen(false);
                  }}
                  className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink transition-colors duration-150 hover:bg-canvas"
                >
                  <HelpCircle aria-hidden="true" className="h-4 w-4 shrink-0 text-ink-muted" />
                  Support &amp; FAQ
                </Link>
                {user ? (
                  <button
                    type="button"
                    onClick={handleMobileLogout}
                    className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold text-rose-700 transition-colors duration-150 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/15"
                  >
                    <LogOut aria-hidden="true" className="h-4 w-4 shrink-0" />
                    Sign Out
                  </button>
                ) : null}
              </>
            ) : (
              <Link
                href="/sign-in"
                prefetch={false}
                onClick={() => setDrawerOpen(false)}
                className="flex min-h-11 w-full items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors duration-150 hover:bg-canvas dark:border-white/[0.1]"
              >
                Sign in
              </Link>
            )}
          </div>
        </div>
      </MobileNavigation>
    </>
  );
}

export function SharedHeader(props: SharedHeaderProps) {
  const existingAuth = useOptionalAuth();
  if (existingAuth) {
    return <SharedHeaderInner {...props} />;
  }
  return (
    <ToastProvider>
      <AuthProvider>
        <SharedHeaderInner {...props} />
      </AuthProvider>
    </ToastProvider>
  );
}
