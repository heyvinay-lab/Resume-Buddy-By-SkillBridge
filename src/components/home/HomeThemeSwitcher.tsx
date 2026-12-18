"use client";

import { useRef, useSyncExternalStore, type KeyboardEvent } from "react";
import { usePathname } from "next/navigation";
import { MotionConfig, motion } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";

const emptySubscribe = () => () => {};

const SLIDE_OFFSET_PX = 30;

export function HomeThemeSwitcher() {
  const pathname = usePathname();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const lightRef = useRef<HTMLButtonElement>(null);
  const darkRef = useRef<HTMLButtonElement>(null);

  const activeSide = hydrated ? resolvedTheme : "light";
  const isOnboarding = pathname?.startsWith("/onboarding") ?? false;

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
      className={`fixed right-3 z-40 sm:right-5 print:hidden ${
        isOnboarding
          ? "bottom-[max(4.75rem,calc(env(safe-area-inset-bottom)+4.25rem))] sm:bottom-20"
          : "bottom-[max(0.875rem,env(safe-area-inset-bottom))] sm:bottom-5"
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
        className="relative inline-flex items-center gap-0.5 rounded-full border border-border/85 bg-surface/95 p-[3px] shadow-[0_6px_18px_-4px_rgba(20,20,19,0.16)] backdrop-blur-md transition-colors duration-200 dark:border-white/[0.12] dark:bg-[#181820]/95 dark:shadow-[0_10px_24px_-4px_rgba(0,0,0,0.68)]"
      >
        {hydrated ? (
          <MotionConfig reducedMotion="user">
            <motion.span
              aria-hidden="true"
              initial={false}
              animate={{ x: activeSide === "dark" ? SLIDE_OFFSET_PX : 0 }}
              transition={{ type: "spring", stiffness: 360, damping: 28, mass: 0.85 }}
              className="pointer-events-none absolute top-[3px] left-[3px] h-7 w-7 rounded-full bg-ink/[0.08] dark:bg-white/[0.14]"
            />
          </MotionConfig>
        ) : (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-[3px] left-[3px] h-7 w-7 translate-x-0 rounded-full bg-ink/[0.08] dark:translate-x-[30px] dark:bg-white/[0.14]"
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
          className={`relative z-10 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${
            activeSide === "light"
              ? "text-ink dark:text-white"
              : "text-ink-muted hover:text-ink dark:text-white/55 dark:hover:text-white"
          }`}
        >
          <Sun aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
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
          className={`relative z-10 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${
            activeSide === "dark"
              ? "text-ink dark:text-white"
              : "text-ink-muted hover:text-ink dark:text-white/55 dark:hover:text-white"
          }`}
        >
          <Moon aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}
