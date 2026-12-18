"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import {
  FileText,
  Globe,
  HelpCircle,
  LayoutTemplate,
  LogOut,
  Menu,
  Plus,
  Settings2,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { AccountMenu } from "@/components/navigation/AccountMenu";
import { BrandIdentity } from "@/components/navigation/BrandIdentity";
import { HeaderFrame } from "@/components/navigation/HeaderFrame";
import { MobileNavigation } from "@/components/navigation/MobileNavigation";
import { ThemeSwitcher } from "@/components/navigation/ThemeSwitcher";
import { useToast } from "@/components/ui/ToastProvider";

export const WORKSPACE_NAV_ITEMS = [
  { href: "/dashboard", label: "My Resumes", shortLabel: "Resumes", icon: FileText },
  { href: "/profile", label: "Career Profile", shortLabel: "Profile", icon: UserRound },
  { href: "/preview", label: "Templates", shortLabel: "Templates", icon: LayoutTemplate },
  { href: "/published", label: "Published Resumes", shortLabel: "Published", icon: Globe },
] as const;

export function isWorkspaceNavActive(href: string, pathname: string): boolean {
  if (href === "/dashboard") {
    return (
      pathname === "/dashboard" ||
      pathname === "/create" ||
      pathname === "/tailor" ||
      pathname.startsWith("/resumes/")
    );
  }
  if (href === "/profile") {
    return pathname === "/profile" || pathname === "/master-bank";
  }
  if (href === "/preview") {
    return pathname === "/preview";
  }
  return pathname === "/published";
}

export function WorkspaceHeader({
  maxWidth = "6xl",
  skipToId = "main-content",
}: {
  maxWidth?: "6xl" | "7xl";
  skipToId?: string;
}) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const handleMobileLogout = async () => {
    setDrawerOpen(false);
    await logout();
    showToast({ type: "info", message: "Signed out." });
  };

  return (
    <>
      <HeaderFrame maxWidth={maxWidth} sticky skipToId={skipToId}>
        <BrandIdentity
          href="/dashboard"
          size={24}
          bylineVisibility="never"
          srSuffix="dashboard"
        />

        <nav
          aria-label="Workspace navigation"
          className="hidden items-center gap-1 rounded-full border border-border/80 bg-canvas/80 p-1 lg:flex dark:border-white/[0.08] dark:bg-[#0B0B0F]/80"
        >
          {WORKSPACE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isWorkspaceNavActive(item.href, pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 xl:px-3.5 ${
                  active
                    ? "bg-accent-soft text-accent shadow-2xs ring-1 ring-accent/20 dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-emerald-400/25"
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

        <div className="flex shrink-0 items-center gap-1 min-[360px]:gap-1.5 sm:gap-2">
          <ThemeSwitcher layoutId="app-theme-pill" compact />

          <Link
            href="/create"
            aria-label="New Resume"
            className="hidden min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-ink shadow-xs transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 sm:inline-flex"
          >
            <Plus aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            <span>New Resume</span>
          </Link>

          <AccountMenu />

          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open workspace navigation"
            aria-expanded={drawerOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-ink transition-colors duration-150 hover:border-accent/40 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:border-white/[0.1] sm:h-10 sm:w-10 lg:hidden"
          >
            <Menu aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      </HeaderFrame>

      <MobileNavigation
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Workspace navigation"
        brandHref="/dashboard"
        triggerRef={menuButtonRef}
      >
        <div className="space-y-4">
          <Link
            href="/create"
            onClick={() => setDrawerOpen(false)}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-ink shadow-xs transition-colors duration-150 hover:bg-primary-hover"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            New Resume
          </Link>

          <nav aria-label="Mobile workspace navigation" className="space-y-1">
            {WORKSPACE_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isWorkspaceNavActive(item.href, pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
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
            })}
          </nav>

          <div className="space-y-1 border-t border-border/80 pt-3 dark:border-white/[0.08]">
            <Link
              href="/settings"
              aria-current={pathname === "/settings" ? "page" : undefined}
              onClick={() => setDrawerOpen(false)}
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
              onClick={() => setDrawerOpen(false)}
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
          </div>
        </div>
      </MobileNavigation>
    </>
  );
}
