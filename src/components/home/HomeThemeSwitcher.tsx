"use client";

import { useRef, useSyncExternalStore, type KeyboardEvent } from "react";
import { usePathname } from "next/navigation";
import { Moon, Sun } from "lucide-react";
import { useOptionalAuth } from "@/components/auth/AuthProvider";
import { useTheme } from "@/components/theme/ThemeProvider";
import { readAuthHint, subscribeAuthHint } from "@/lib/auth/session-hint";

const emptySubscribe = () => () => {};

export function HomeThemeSwitcher() {
  const pathname = usePathname();
  const auth = useOptionalAuth();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const hasSessionHint = useSyncExternalStore(
    subscribeAuthHint,
    readAuthHint,
    () => false
  );

  const lightRef = useRef<HTMLButtonElement>(null);
  const darkRef = useRef<HTMLButtonElement>(null);

  const activeSide = hydrated ? resolvedTheme : "light";
  const isOnboarding = pathname?.startsWith("/onboarding") ?? false;
  const isSettings =
    pathname === "/settings" || (pathname?.startsWith("/settings/") ?? false);
  const isHelp =
    pathname === "/help" || (pathname?.startsWith("/help/") ?? false);
  const isSignIn =
    pathname === "/sign-in" || (pathname?.startsWith("/sign-in/") ?? false);
  const isResumeStudio = pathname?.startsWith("/resumes/") ?? false;
  const isAuthenticatedArea =
    Boolean(auth?.user) ||
    Boolean(
      hasSessionHint &&
        (pathname === "/dashboard" ||
          pathname?.startsWith("/profile") ||
          pathname?.startsWith("/master-bank") ||
          pathname?.startsWith("/create") ||
          pathname?.startsWith("/tailor") ||
          pathname === "/preview")
    );

  if (
    isSettings ||
    isHelp ||
    isSignIn ||
    isOnboarding ||
    isResumeStudio ||
    isAuthenticatedArea
  ) {
    return null;
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (
      event.key === "ArrowLeft" ||
      event.key === "ArrowRight" ||
      event.key === "ArrowUp" ||
      event.key === "ArrowDown"
    ) {
      event.preventDefault();
      const next = activeSide === "light" ? "dark" : "light";
      setTheme(next);
      if (next === "light") {
        lightRef.current?.focus();
      } else {
        darkRef.current?.focus();
      }
    }
  };

  return (
    <div
      className={`${pathname === "/" ? "max-sm:relative max-sm:mx-auto max-sm:my-4 max-sm:w-fit sm:fixed" : "fixed"} z-40 sm:right-5 print:hidden ${
        isOnboarding
          ? "bottom-[max(4.75rem,calc(env(safe-area-inset-bottom)+4.25rem))] sm:bottom-20"
          : pathname === "/" ? "sm:bottom-5" : "right-3 bottom-[max(0.875rem,env(safe-area-inset-bottom))] sm:bottom-5"
      }`}
    >
      <div
        role="radiogroup"
        aria-label="Color theme"
        title={
          theme === "system"
            ? "Auto theme (follows system)"
            : "Switch light or dark theme"
        }
        className="rb-liquid-glass relative inline-flex items-center gap-0.5 rounded-full border p-[3px] backdrop-blur-md transition-[background-color,border-color] duration-180"
      >
        {hydrated ? (
          <span
            aria-hidden="true"
            className={`rb-liquid-glass-pill pointer-events-none absolute top-[3px] left-[3px] h-11 w-11 rounded-full transition-transform duration-180 ease-[var(--ease-out)] motion-reduce:transition-none sm:h-7 sm:w-7 ${
              activeSide === "dark"
                ? "translate-x-[46px] sm:translate-x-[30px]"
                : "translate-x-0"
            }`}
          />
        ) : (
          <span
            aria-hidden="true"
            className="rb-liquid-glass-pill pointer-events-none absolute top-[3px] left-[3px] h-11 w-11 translate-x-0 rounded-full sm:h-7 sm:w-7 dark:translate-x-[46px] sm:dark:translate-x-[30px]"
          />
        )}

        <button
          ref={lightRef}
          type="button"
          role="radio"
          aria-checked={activeSide === "light"}
          aria-label="Light"
          tabIndex={activeSide === "light" ? 0 : -1}
          onClick={() => setTheme("light")}
          onKeyDown={handleKeyDown}
          className={`relative z-10 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 sm:h-7 sm:w-7 ${
            activeSide === "light"
              ? "text-ink dark:text-white"
              : "text-ink-muted hover:text-ink dark:text-white/55 dark:hover:text-white"
          }`}
        >
          <Sun aria-hidden="true" className="h-4 w-4 sm:h-3.5 sm:w-3.5" strokeWidth={2} />
        </button>

        <button
          ref={darkRef}
          type="button"
          role="radio"
          aria-checked={activeSide === "dark"}
          aria-label="Dark"
          tabIndex={activeSide === "dark" ? 0 : -1}
          onClick={() => setTheme("dark")}
          onKeyDown={handleKeyDown}
          className={`relative z-10 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 sm:h-7 sm:w-7 ${
            activeSide === "dark"
              ? "text-ink dark:text-white"
              : "text-ink-muted hover:text-ink dark:text-white/55 dark:hover:text-white"
          }`}
        >
          <Moon aria-hidden="true" className="h-4 w-4 sm:h-3.5 sm:w-3.5" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}
