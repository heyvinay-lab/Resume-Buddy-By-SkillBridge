"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  Briefcase,
  Database,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Sparkles,
  UserRound,
  Wand2,
  X,
} from "lucide-react";
import { AuthCard } from "@/components/auth/AuthCard";
import { useAuth } from "@/components/auth/AuthProvider";
import { GuestUpgradeBanner } from "@/components/auth/GuestUpgradeBanner";
import { AiOnboardingModal } from "@/components/onboarding/AiOnboardingModal";
import { useToast } from "@/components/ui/ToastProvider";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", shortLabel: "Home", icon: LayoutDashboard },
  { href: "/master-bank", label: "Master Bank", shortLabel: "Bank", icon: Database },
  { href: "/tailor", label: "Tailor Resume", shortLabel: "Tailor", icon: Sparkles },
  { href: "/applications", label: "Application Tracker", shortLabel: "Tracker", icon: Briefcase },
] as const;

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { user, loading, isGuest, logout } = useAuth();
  const { showToast } = useToast();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    showToast({ type: "info", message: "Signed out." });
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-ink">
        <div className="flex items-center gap-3 rounded-xl border border-border bg-surface px-5 py-3 shadow-xs">
          <Loader2 className="h-4 w-4 animate-spin text-accent" />
          <span className="font-mono text-xs text-ink-muted">
            Verifying session...
          </span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-canvas px-4 py-12 text-ink">
        <div className="mx-auto max-w-md space-y-6">
          <div className="text-center">
            <Link
              href="/"
              className="font-display text-2xl font-bold tracking-tight text-ink"
            >
              Resume Buddy
            </Link>
            <p className="mt-1 font-mono text-xs text-ink-muted">
              Sign in required to access your workspace
            </p>
          </div>
          <AuthCard />
        </div>
      </div>
    );
  }

  const displayIdentity = isGuest
    ? "Guest Session"
    : user.displayName || user.email || "Signed-in User";

  return (
    <div className="min-h-screen bg-canvas text-ink print:min-h-0 print:bg-white">
      <GuestUpgradeBanner />

      <div className="flex min-h-screen print:block print:min-h-0">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-border bg-surface lg:flex print:hidden">
          <div>
            <div className="flex h-16 items-center justify-between border-b border-border px-5">
              <Link href="/dashboard" className="flex items-baseline gap-2">
                <span className="font-display text-lg font-bold tracking-tight text-ink">
                  Resume Buddy
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider text-accent">
                  Free
                </span>
              </Link>
            </div>

            <nav className="space-y-1 p-3" aria-label="Primary navigation">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  (item.href === "/tailor" && pathname.startsWith("/resumes/"));

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={
                      active
                        ? "flex items-center gap-3 rounded-xl bg-accent-soft/70 px-3.5 py-2.5 text-sm font-semibold text-accent"
                        : "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-ink-muted transition hover:bg-canvas hover:text-ink"
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="px-3 pt-1">
              <button
                type="button"
                onClick={() => setOnboardingOpen(true)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-accent/30 bg-accent-soft/50 px-3.5 py-2.5 text-left text-xs font-semibold text-accent transition hover:bg-accent-soft"
              >
                <span className="flex items-center gap-2">
                  <Wand2 className="h-3.5 w-3.5 shrink-0" />
                  <span>AI Quick Setup</span>
                </span>
                <span className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-accent">
                  1-Step
                </span>
              </button>
            </div>
          </div>

          <div className="border-t border-border p-4">
            <div className="mb-3 flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                <UserRound className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-ink">
                  {displayIdentity}
                </p>
                <p className="truncate font-mono text-[10px] text-ink-muted">
                  {isGuest ? "Anonymous UID" : user.email ?? "Verified"}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border px-3 py-2 text-xs font-semibold text-ink-muted transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </aside>

        {/* Mobile/Tablet Top Header */}
        <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0 print:block print:pb-0">
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-surface/95 px-4 backdrop-blur-sm lg:hidden print:hidden">
            <Link href="/dashboard" className="font-display text-base font-bold text-ink">
              Resume Buddy
            </Link>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOnboardingOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-accent/30 bg-accent-soft/60 px-2.5 py-1.5 text-[11px] font-semibold text-accent"
              >
                <Wand2 className="h-3 w-3" />
                AI Setup
              </button>
              <button
                type="button"
                onClick={() => setDrawerOpen((prev) => !prev)}
                aria-label="Toggle navigation menu"
                className="rounded-lg border border-border p-2 text-ink"
              >
                {drawerOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            </div>
          </header>

          {/* Mobile Drawer */}
          {drawerOpen ? (
            <div className="border-b border-border bg-surface px-4 py-3 lg:hidden print:hidden">
              <nav className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setDrawerOpen(false)}
                      className={
                        active
                          ? "flex items-center gap-3 rounded-xl bg-accent-soft/70 px-3 py-2 text-sm font-semibold text-accent"
                          : "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-ink-muted"
                      }
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
              <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setOnboardingOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 font-semibold text-accent"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  AI Quick Setup
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 font-semibold text-red-700"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          ) : null}

          {/* Page Header */}
          <div className="border-b border-border bg-surface/70 px-4 py-5 sm:px-8 print:hidden">
            <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
                  {title}
                </h1>
                {subtitle ? (
                  <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>
                ) : null}
              </div>
              {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
            </div>
          </div>

          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-8 print:max-w-none print:p-0">
            {children}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-border bg-surface/95 backdrop-blur-sm lg:hidden print:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href ||
            (item.href === "/tailor" && pathname.startsWith("/resumes/"));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={
                active
                  ? "flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-semibold text-accent"
                  : "flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium text-ink-muted"
              }
            >
              <Icon className="h-4 w-4" />
              <span>{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>
      <AiOnboardingModal
        open={onboardingOpen}
        onClose={() => setOnboardingOpen(false)}
      />
    </div>
  );
}
