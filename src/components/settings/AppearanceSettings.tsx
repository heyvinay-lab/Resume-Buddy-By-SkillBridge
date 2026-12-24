"use client";

import type { KeyboardEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";
import type { ThemePreference } from "@/lib/theme";

const THEME_OPTIONS: ReadonlyArray<{
  value: ThemePreference;
  label: string;
  icon: typeof Sun;
}> = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

export function AppearanceSettings() {
  const { theme, setTheme } = useTheme();
  const prefersReducedMotion = useReducedMotion();

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const nextIndex =
      event.key === "ArrowRight"
        ? (index + 1) % THEME_OPTIONS.length
        : (index - 1 + THEME_OPTIONS.length) % THEME_OPTIONS.length;
    setTheme(THEME_OPTIONS[nextIndex].value);
  };

  return (
    <section
      aria-labelledby="settings-appearance-heading"
      className="rounded-2xl border border-border bg-surface p-5 shadow-2xs sm:p-6 dark:border-white/[0.08]"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="settings-appearance-heading"
            className="font-display text-base font-semibold text-ink"
          >
            Appearance
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Choose how Resume Buddy appears on this device.
          </p>
        </div>

        <div
          role="radiogroup"
          aria-labelledby="settings-appearance-heading"
          className="inline-grid w-full grid-cols-3 rounded-xl border border-border/80 bg-canvas p-1 sm:w-auto sm:min-w-[276px] dark:border-white/[0.08] dark:bg-[#0B0B10]"
        >
          {THEME_OPTIONS.map((option, index) => {
            const Icon = option.icon;
            const selected = theme === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setTheme(option.value)}
                onKeyDown={(event) => handleKeyDown(event, index)}
                className={`relative inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
                  selected
                    ? "text-accent dark:text-emerald-300"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {selected ? (
                  <motion.span
                    layoutId="settings-appearance-active-pill"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 520, damping: 38 }
                    }
                    aria-hidden="true"
                    className="absolute inset-0 rounded-lg bg-surface shadow-2xs ring-1 ring-border dark:bg-elevated dark:ring-white/10"
                  />
                ) : null}
                <Icon aria-hidden="true" className="relative z-10 h-3.5 w-3.5 shrink-0" />
                <span className="relative z-10">{option.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
