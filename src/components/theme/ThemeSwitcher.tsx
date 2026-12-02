"use client";

import { useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";
import { SNAPPY_SPRING } from "@/lib/motion";
import type { ThemePreference } from "@/lib/theme";

const THEME_OPTIONS: ReadonlyArray<{
  value: ThemePreference;
  label: string;
  icon: typeof Sun;
}> = [
  { value: "light", label: "Light mode", icon: Sun },
  { value: "dark", label: "Dark mode", icon: Moon },
  { value: "system", label: "System theme", icon: Monitor },
];

const emptySubscribe = () => () => {};

export function ThemeSwitcher({
  layoutId = "theme-pill",
}: {
  layoutId?: string;
}) {
  const { theme, setTheme } = useTheme();
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const activePreference: ThemePreference = hydrated ? theme : "system";
  const currentIndex = THEME_OPTIONS.findIndex(
    (opt) => opt.value === activePreference
  );
  const currentOption = THEME_OPTIONS[currentIndex >= 0 ? currentIndex : 2];
  const nextOption =
    THEME_OPTIONS[(currentIndex + 1) % THEME_OPTIONS.length];
  const ActiveIcon = currentOption.icon;

  return (
    <>
      <button
        type="button"
        onClick={() => setTheme(nextOption.value)}
        title={`Theme: ${currentOption.label} (tap for ${nextOption.label})`}
        aria-label={`Theme: ${currentOption.label}. Switch to ${nextOption.label}`}
        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-canvas text-ink-muted transition-colors hover:border-accent/40 hover:text-ink dark:border-white/[0.08] dark:bg-surface sm:hidden"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={currentOption.value}
            initial={{ opacity: 0, rotate: -25, scale: 0.78 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={{ opacity: 0, rotate: 25, scale: 0.78 }}
            transition={{ duration: 0.16 }}
            className="inline-flex items-center justify-center"
          >
            <ActiveIcon className="h-4 w-4" />
          </motion.span>
        </AnimatePresence>
      </button>

      <div
        role="group"
        aria-label="Color theme"
        className="hidden h-8 items-center gap-0.5 rounded-xl border border-border bg-canvas p-0.5 dark:border-white/[0.08] dark:bg-surface sm:inline-flex"
      >
        {THEME_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = hydrated && theme === opt.value;

          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setTheme(opt.value)}
              title={opt.label}
              aria-label={opt.label}
              aria-pressed={active}
              className={`relative z-10 inline-flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                active
                  ? "text-accent dark:text-purple-300"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {active ? (
                <motion.span
                  layoutId={layoutId}
                  transition={SNAPPY_SPRING}
                  className="absolute inset-0 -z-10 rounded-lg bg-surface shadow-2xs ring-1 ring-border dark:bg-elevated dark:ring-white/10"
                />
              ) : null}
              <Icon className="h-3.5 w-3.5" />
            </button>
          );
        })}
      </div>
    </>
  );
}
