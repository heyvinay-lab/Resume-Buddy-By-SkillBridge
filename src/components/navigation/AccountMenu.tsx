"use client";

import Link from "next/link";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  ChevronDown,
  HelpCircle,
  LayoutTemplate,
  LogOut,
  Monitor,
  Moon,
  Plus,
  Settings2,
  Sun,
} from "lucide-react";
import { useOptionalAuth } from "@/components/auth/AuthProvider";
import { useTheme } from "@/components/theme/ThemeProvider";
import { useOptionalToast } from "@/components/ui/ToastProvider";
import { rememberSettingsReturnPath } from "@/lib/auth/return-path";
import type { ThemePreference } from "@/lib/theme";

function getInitials(name: string | null | undefined, email: string | null | undefined): string {
  const raw = (name || email || "U").trim();
  const parts = raw.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return raw.slice(0, 2).toUpperCase();
}

const APPEARANCE_OPTIONS: ReadonlyArray<{
  value: ThemePreference;
  label: string;
  icon: typeof Sun;
}> = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

export function AccountMenu({
  compact = false,
  borderless = false,
  alwaysShowNameOnLg = false,
  onOpenTemplates,
  showNewResumeOnMobile = false,
}: {
  compact?: boolean;
  borderless?: boolean;
  alwaysShowNameOnLg?: boolean;
  onOpenTemplates?: () => void;
  showNewResumeOnMobile?: boolean;
}) {
  const auth = useOptionalAuth();
  const user = auth?.user ?? null;
  const { theme, setTheme } = useTheme();
  const toast = useOptionalToast();

  const [open, setOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (!user) return null;

  const trimmedName = user.displayName?.trim() || "";
  const trimmedEmail = user.email?.trim() || "";
  const displayIdentity = trimmedName || "Member account";
  const secondaryIdentity = trimmedEmail || "Signed in";
  const shortIdentity =
    trimmedName.split(/\s+/)[0] || trimmedEmail.split("@")[0] || "Account";
  const initials = getInitials(user.displayName, user.email);
  const showPhoto = Boolean(user.photoURL && !avatarFailed);

  const handleLogout = async () => {
    setOpen(false);
    await auth?.logout();
    toast?.showToast({ type: "info", message: "Signed out." });
  };

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!menuRef.current) return;
    if (
      event.key !== "ArrowDown" &&
      event.key !== "ArrowUp" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }

    const items = Array.from(
      menuRef.current.querySelectorAll<HTMLElement>('[role="menuitem"]')
    );
    if (!items.length) return;

    event.preventDefault();
    if (event.key === "Home") {
      items[0]?.focus();
      return;
    }
    if (event.key === "End") {
      items[items.length - 1]?.focus();
      return;
    }
    const currentIdx = items.indexOf(document.activeElement as HTMLElement);
    const nextIdx =
      event.key === "ArrowDown"
        ? (currentIdx + 1) % items.length
        : (currentIdx - 1 + items.length) % items.length;
    items[nextIdx]?.focus();
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls={open ? menuId : undefined}
        className={
          borderless
            ? "inline-flex min-h-9 items-center gap-1 rounded-full border border-transparent bg-transparent py-1 pr-1.5 pl-1 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 min-[360px]:gap-1.5 min-[360px]:pr-2 dark:hover:bg-white/[0.06] xl:gap-2 xl:pr-2.5"
            : "rb-liquid-glass-button inline-flex min-h-11 items-center gap-1 rounded-full border py-1 pr-1.5 pl-1 text-xs font-semibold text-ink transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 sm:min-h-9 min-[360px]:gap-1.5 min-[360px]:pr-2 xl:gap-2 xl:pr-2.5"
        }
      >
        <span className="sr-only">Account menu </span>
        {showPhoto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.photoURL ?? ""}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setAvatarFailed(true)}
            className="h-7 w-7 rounded-full object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-accent-soft text-[11px] font-bold text-accent dark:bg-emerald-500/20 dark:text-emerald-300"
          >
            {initials}
          </span>
        )}
        {!compact ? (
          <span
            className={`hidden truncate ${
              alwaysShowNameOnLg
                ? "max-w-[120px] lg:inline"
                : "max-w-[96px] xl:inline"
            }`}
          >
            {shortIdentity}
          </span>
        ) : null}
        <ChevronDown
          aria-hidden="true"
          className={`h-3.5 w-3.5 text-ink-muted transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open ? (
        <div
          id={menuId}
          ref={menuRef}
          role="menu"
          aria-label="Account options"
          onKeyDown={handleMenuKeyDown}
          className="absolute right-0 z-50 mt-2.5 w-64 origin-top-right rounded-2xl border border-border bg-elevated p-2 shadow-[var(--shadow-dropdown)] dark:border-white/[0.1]"
        >
          <div className="border-b border-border/80 px-3 py-2.5 dark:border-white/[0.08]">
            <p className="truncate text-sm font-semibold text-ink">
              {displayIdentity}
            </p>
            <p className="truncate text-xs text-ink-muted">
              {secondaryIdentity}
            </p>
          </div>

          <div className="mt-1 space-y-0.5">
            {showNewResumeOnMobile ? (
              <Link
                href="/create"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-accent transition-colors duration-150 hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 sm:hidden dark:text-emerald-300"
              >
                <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                New Resume
              </Link>
            ) : null}
            <Link
              href="/settings"
              role="menuitem"
              onClick={() => {
                if (typeof window !== "undefined") {
                  rememberSettingsReturnPath(
                    `${window.location.pathname}${window.location.search}`
                  );
                }
                setOpen(false);
              }}
              className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-canvas hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:hover:text-emerald-300"
            >
              <Settings2 aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
              Account Settings
            </Link>
            {onOpenTemplates ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onOpenTemplates();
                }}
                className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-ink transition-colors duration-150 hover:bg-canvas hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:hover:text-emerald-300"
              >
                <LayoutTemplate aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
                Layout &amp; typography
              </button>
            ) : (
              <Link
                href="/preview"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-canvas hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:hover:text-emerald-300"
              >
                <LayoutTemplate aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
                Sample A4 layout
              </Link>
            )}
            <Link
              href="/help"
              role="menuitem"
              onClick={() => {
                if (typeof window !== "undefined") {
                  rememberSettingsReturnPath(
                    `${window.location.pathname}${window.location.search}`
                  );
                }
                setOpen(false);
              }}
              className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-canvas hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:hover:text-emerald-300"
            >
              <HelpCircle aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
              Support &amp; FAQ
            </Link>
          </div>

          <div className="mt-2 border-t border-border/80 px-2 pt-2 dark:border-white/[0.08]">
            <p className="px-1 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Appearance
            </p>
            <div
              role="group"
              aria-label="Account appearance preference"
              className="grid grid-cols-3 gap-1 rounded-xl bg-canvas p-1 dark:bg-[#0B0B0F]"
            >
              {APPEARANCE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = theme === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTheme(opt.value)}
                    className={`inline-flex min-h-10 sm:min-h-8 items-center justify-center gap-1 rounded-lg px-2 text-[11px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
                      active
                        ? "bg-surface text-accent shadow-2xs ring-1 ring-border dark:bg-elevated dark:text-emerald-300 dark:ring-white/10"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    <Icon aria-hidden="true" className="h-3 w-3 shrink-0" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-2 border-t border-border/80 pt-1.5 dark:border-white/[0.08]">
            <button
              type="button"
              role="menuitem"
              onClick={handleLogout}
              className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-700 transition-colors duration-150 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40 dark:text-rose-300 dark:hover:bg-rose-500/15"
            >
              <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
