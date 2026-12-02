"use client";

import { useSyncExternalStore } from "react";
import { motion } from "framer-motion";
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

  return (
    <div
      role="group"
      aria-label="Color theme"
      className="inline-flex h-8 items-center gap-0.5 rounded-xl border border-border bg-canvas p-0.5 dark:border-white/[0.08] dark:bg-surface"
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
  );
}
