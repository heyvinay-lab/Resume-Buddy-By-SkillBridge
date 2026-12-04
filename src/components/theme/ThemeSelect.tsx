"use client";

import { useTheme } from "@/components/theme/ThemeProvider";
import type { ThemePreference } from "@/lib/theme";

export function ThemeSelect() {
  const { theme, setTheme } = useTheme();
  return (
    <label className="inline-flex items-center gap-2 text-sm text-ink-muted">
      <span className="sr-only">Color theme</span>
      <select className="min-h-10 rounded-lg border border-border bg-surface px-2 text-ink"
        value={theme} onChange={(event) => setTheme(event.target.value as ThemePreference)}>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
        <option value="system">System</option>
      </select>
    </label>
  );
}
