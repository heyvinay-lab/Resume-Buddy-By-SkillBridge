"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  FileText,
  Loader2,
  LogOut,
  Plus,
  Sparkles,
  UserRound,
} from "lucide-react";
import { AuthCard } from "@/components/auth/AuthCard";
import { useAuth } from "@/components/auth/AuthProvider";
import { GuestUpgradeBanner } from "@/components/auth/GuestUpgradeBanner";
import { ThemeSwitcher } from "@/components/theme/ThemeSwitcher";
import { BrandMark } from "@/components/ui/MotionPrimitives";
import { useToast } from "@/components/ui/ToastProvider";
import { EDITORIAL_TRANSITION, SNAPPY_SPRING } from "@/lib/motion";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Resumes", icon: FileText },
  { href: "/profile", label: "Profile", icon: UserRound },
] as const;

function isNavItemActive(href: string, pathname: string): boolean {
  if (href === "/dashboard") {
    return (
      pathname === "/dashboard" ||
      pathname.startsWith("/resumes/") ||
      pathname === "/tailor" ||
      pathname === "/create"
    );
  }
  return pathname === "/profile" || pathname === "/master-bank";
}

function getInitials(name: string | null | undefined, email: string | null | undefined, isGuest: boolean): string {
  if (isGuest) return "G";
  const raw = (name || email || "U").trim();
  const parts = raw.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return raw.slice(0, 2).toUpperCase();
}

export function AppShell({
  title,
  subtitle,
  actions,
  hidePageHeader = false,
  maxWidth = "6xl",
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  hidePageHeader?: boolean;
  maxWidth?: "6xl" | "7xl";
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { user, loading, isGuest, linkGoogle, logout } = useAuth();
  const { showToast } = useToast();

  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [upgradingGuest, setUpgradingGuest] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    showToast({ type: "info", message: "Signed out." });
  };

  const handleQuickGuestUpgrade = async () => {
    setUpgradingGuest(true);
    try {
      await linkGoogle();
      setMenuOpen(false);
      showToast({
        type: "success",
        message: "Guest account linked to Google. All your resumes are preserved!",
      });
    } catch (err) {
      showToast({
        type: "error",
        message:
          err instanceof Error ? err.message : "Could not link Google account.",
      });
    } finally {
      setUpgradingGuest(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-ink">
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface px-5 py-3 shadow-xs">
          <Loader2 className="h-4 w-4 animate-spin text-accent" />
          <span className="text-sm font-medium text-ink-muted">
            Loading your workspace...
          </span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="relative min-h-screen overflow-hidden bg-canvas px-4 py-12 text-ink">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-accent/10 blur-3xl"
        />
        <div className="mx-auto mb-4 flex max-w-md justify-end">
          <ThemeSwitcher layoutId="authgate-theme-pill" />
        </div>
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={EDITORIAL_TRANSITION}
          className="relative mx-auto max-w-md space-y-6"
        >
          <div className="flex flex-col items-center space-y-2 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 transition hover:opacity-90"
            >
              <BrandMark size={36} />
              <div className="flex items-baseline gap-1.5 text-left">
                <span className="font-display text-2xl font-bold tracking-tight text-ink">
                  Resume Buddy
                </span>
                <span className="text-xs font-medium text-ink-muted">
                  by SkillBridge
                </span>
              </div>
            </Link>
            <p className="text-sm text-ink-muted">
              Sign in to access your resumes and permanent profile
            </p>
          </div>
          <AuthCard />
        </motion.div>
      </div>
    );
  }

  const displayIdentity = isGuest
    ? "Guest Session"
    : user.displayName || user.email || "Member";
  const shortIdentity = isGuest
    ? "Guest"
    : user.displayName?.split(" ")[0] || user.email?.split("@")[0] || "Account";
  const initials = getInitials(user.displayName, user.email, isGuest);
  const showPhoto = Boolean(user.photoURL && !avatarFailed);

  return (
    <div className="min-h-screen bg-canvas text-ink print:min-h-0 print:bg-white">
      <GuestUpgradeBanner />

      {/* Sticky 64px Frosted Top Navigation Bar */}
      <header className="sticky top-0 z-40 h-16 border-b border-border/80 bg-surface/85 backdrop-blur-md dark:border-white/[0.08] dark:bg-[#14141B]/85 print:hidden">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: Geometric Brand Mark + Title */}
          <Link
            href="/dashboard"
            className="flex shrink-0 items-center gap-2.5 transition hover:opacity-90"
          >
            <BrandMark size={32} />
            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-base font-bold tracking-tight text-ink sm:text-lg">
                Resume Buddy
              </span>
              <span className="hidden text-xs font-medium text-ink-muted sm:inline">
                by SkillBridge
              </span>
            </div>
          </Link>

          {/* Center: Segmented Navigation with Sliding Lavender Pill */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 rounded-2xl border border-border/80 bg-canvas/80 p-1 dark:border-white/[0.08] dark:bg-[#0B0B0F]/80 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isNavItemActive(item.href, pathname);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative flex items-center gap-2 rounded-xl px-4 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "text-accent dark:text-purple-300"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {active ? (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={SNAPPY_SPRING}
                      className="absolute inset-0 rounded-xl border border-accent/20 bg-accent-soft shadow-2xs dark:border-purple-400/25 dark:bg-purple-500/20"
                    />
                  ) : null}
                  <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right: Theme Switcher + Primary + Create Resume CTA + User Avatar Popover */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <ThemeSwitcher layoutId="app-theme-pill" />

            <motion.div whileTap={{ scale: 0.98 }} className="hidden md:block">
              <Link
                href="/tailor"
                className="group relative inline-flex items-center gap-1.5 overflow-hidden rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-purple-700"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full"
                />
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span>Create Resume</span>
              </Link>
            </motion.div>

            {/* User Avatar Pill + Animated Popover */}
            <div ref={menuContainerRef} className="relative">
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-2 rounded-full border border-border bg-surface py-1 pr-2.5 pl-1 text-xs font-semibold text-ink shadow-2xs transition hover:border-accent/40 dark:border-white/[0.08] dark:bg-elevated dark:hover:border-purple-400/45"
              >
                {showPhoto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.photoURL ?? ""}
                    alt={displayIdentity}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="h-7 w-7 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent-soft text-[11px] font-bold text-accent dark:bg-purple-500/20 dark:text-purple-300">
                    {initials}
                  </span>
                )}
                <span className="hidden max-w-[110px] truncate sm:inline">
                  {shortIdentity}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-ink-muted transition-transform duration-200 ${
                    menuOpen ? "rotate-180" : ""
                  }`}
                />
              </motion.button>

              <AnimatePresence>
                {menuOpen ? (
                  <motion.div
                    role="menu"
                    initial={{ opacity: 0, y: 6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.96 }}
                    transition={SNAPPY_SPRING}
                    className="absolute right-0 mt-2 w-64 origin-top-right rounded-2xl border border-border bg-elevated p-2 shadow-xl dark:border-white/10 dark:shadow-[0_20px_50px_-12px_rgba(0,0,0,0.85)]"
                  >
                    <div className="border-b border-border/80 px-3 py-2.5">
                      <p className="truncate text-sm font-semibold text-ink">
                        {displayIdentity}
                      </p>
                      <p className="truncate text-xs text-ink-muted">
                        {isGuest
                          ? "Temporary guest session"
                          : user.email ?? "Signed in"}
                      </p>
                    </div>

                    <div className="mt-1 space-y-0.5">
                      <Link
                        href="/profile"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-ink transition hover:bg-canvas hover:text-accent dark:hover:bg-white/[0.05] dark:hover:text-purple-300"
                      >
                        <UserRound className="h-3.5 w-3.5 text-ink-muted" />
                        Permanent Profile
                      </Link>

                      {isGuest ? (
                        <button
                          type="button"
                          role="menuitem"
                          disabled={upgradingGuest}
                          onClick={handleQuickGuestUpgrade}
                          className="flex w-full items-center gap-2.5 rounded-xl bg-accent-soft/60 px-3 py-2 text-left text-xs font-semibold text-accent transition hover:bg-accent-soft disabled:opacity-60 dark:bg-purple-500/15 dark:text-purple-300 dark:hover:bg-purple-500/25"
                        >
                          {upgradingGuest ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" />
                          )}
                          Upgrade with Google
                        </button>
                      ) : null}

                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-700 transition hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/15"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign Out
                      </button>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div
        className={`mx-auto w-full px-4 py-6 pb-28 sm:px-6 md:pb-8 lg:px-8 print:max-w-none print:p-0 ${
          maxWidth === "7xl" ? "max-w-7xl" : "max-w-6xl"
        }`}
      >
        {!hidePageHeader ? (
          <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end print:hidden">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                {title}
              </h1>
              {subtitle ? (
                <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>
              ) : null}
            </div>
            {actions ? (
              <div className="flex flex-wrap items-center gap-2">{actions}</div>
            ) : null}
          </div>
        ) : null}

        <main className="print:w-full">{children}</main>
      </div>

      {/* Mobile Bottom Frosted Glass Dock (< 768px) */}
      <nav
        aria-label="Mobile navigation"
        style={{ bottom: "calc(0.75rem + env(safe-area-inset-bottom, 0px))" }}
        className="fixed inset-x-3 z-40 grid h-14 grid-cols-3 items-center gap-1 rounded-2xl border border-border/80 bg-surface/90 px-1.5 py-1 shadow-xl backdrop-blur-lg dark:border-white/[0.08] dark:bg-[#14141B]/90 md:hidden print:hidden"
      >
        <Link
          href="/dashboard"
          className={`flex h-full flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-semibold leading-none transition ${
            isNavItemActive("/dashboard", pathname) &&
            pathname !== "/tailor" &&
            pathname !== "/create"
              ? "bg-accent-soft text-accent dark:bg-purple-500/20 dark:text-purple-300"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          <FileText className="h-4 w-4" />
          <span>Resumes</span>
        </Link>

        <Link
          href="/tailor"
          className="flex h-full flex-col items-center justify-center gap-0.5 rounded-xl bg-accent py-1 text-[11px] font-semibold leading-none text-white shadow-xs transition active:scale-95"
        >
          <Plus className="h-4 w-4" />
          <span>Create</span>
        </Link>

        <Link
          href="/profile"
          className={`flex h-full flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-semibold leading-none transition ${
            isNavItemActive("/profile", pathname)
              ? "bg-accent-soft text-accent dark:bg-purple-500/20 dark:text-purple-300"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          <UserRound className="h-4 w-4" />
          <span>Profile</span>
        </Link>
      </nav>
    </div>
  );
}
