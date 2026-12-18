"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";
import { motion } from "framer-motion";
import { Check, ChevronDown, Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";
import { SNAPPY_SPRING } from "@/lib/motion";
import type { ThemePreference } from "@/lib/theme";

const THEME_OPTIONS: ReadonlyArray<{
  value: ThemePreference;
  label: string;
  shortLabel: string;
  icon: typeof Sun;
}> = [
  { value: "light", label: "Light theme", shortLabel: "Light", icon: Sun },
  { value: "dark", label: "Dark theme", shortLabel: "Dark", icon: Moon },
  { value: "system", label: "System theme", shortLabel: "System", icon: Monitor },
];

const emptySubscribe = () => () => {};

interface ThemeSwitcherProps {
  /** Shared layoutId for segmented active pill animation in adaptive mode. */
  layoutId?: string;
  showLabel?: boolean;
  align?: "left" | "right";
  compact?: boolean;
  variant?: "dropdown" | "adaptive";
}

export function ThemeSwitcher({
  layoutId = "theme-pill",
  showLabel = false,
  align = "right",
  compact = false,
  variant = "dropdown",
}: ThemeSwitcherProps) {
  const { theme, setTheme } = useTheme();
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const menuId = useId();

  const activePreference: ThemePreference = hydrated ? theme : "system";
  const currentOption =
    THEME_OPTIONS.find((opt) => opt.value === activePreference) ?? THEME_OPTIONS[2];
  const ActiveIcon = currentOption.icon;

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

  const cycleTheme = () => {
    const idx = THEME_OPTIONS.findIndex((o) => o.value === activePreference);
    const next = THEME_OPTIONS[(idx + 1) % THEME_OPTIONS.length];
    setTheme(next.value);
  };

  if (variant === "adaptive") {
    return (
      <div className="flex items-center">
        {/* Mobile & Tablet (< 1024px): crisp single cycling icon button */}
        <button
          type="button"
          onClick={cycleTheme}
          aria-label={`Color theme: ${currentOption.label}. Switch theme`}
          title={`${currentOption.label} — tap to switch`}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-ink transition-colors duration-150 hover:border-accent/40 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 lg:hidden dark:border-white/[0.1] dark:bg-elevated dark:hover:text-emerald-300"
        >
          <ActiveIcon aria-hidden="true" className="h-4 w-4 shrink-0" />
        </button>

        {/* Desktop (>= 1024px): segmented Light | Dark | System pill */}
        <div
          role="radiogroup"
          aria-label="Color theme"
          className="hidden items-center gap-0.5 rounded-full border border-border bg-canvas/85 p-0.5 lg:inline-flex dark:border-white/[0.08] dark:bg-[#0B0B0F]"
        >
          {THEME_OPTIONS.map((option) => {
            const Icon = option.icon;
            const selected = activePreference === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setTheme(option.value)}
                className={`relative isolate inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
                  selected ? "text-ink" : "text-ink-muted hover:text-ink"
                }`}
              >
                {selected ? (
                  <motion.span
                    layoutId={layoutId}
                    transition={SNAPPY_SPRING}
                    className="absolute inset-0 -z-10 rounded-full bg-surface shadow-2xs ring-1 ring-border/70 dark:bg-elevated dark:ring-white/10"
                  />
                ) : null}
                <Icon aria-hidden="true" className="h-3 w-3 shrink-0" />
                <span>{option.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const openAndFocusIndex = (index: number) => {
    setOpen(true);
    window.requestAnimationFrame(() => {
      itemRefs.current[index]?.focus();
    });
  };

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        const activeIndex = Math.max(
          0,
          THEME_OPTIONS.findIndex((o) => o.value === activePreference)
        );
        openAndFocusIndex(activeIndex);
      }
    }
  };

  const handleMenuKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      itemRefs.current[(index + 1) % THEME_OPTIONS.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      itemRefs.current[
        (index - 1 + THEME_OPTIONS.length) % THEME_OPTIONS.length
      ]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      itemRefs.current[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      itemRefs.current[THEME_OPTIONS.length - 1]?.focus();
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          if (open) {
            setOpen(false);
          } else {
            const activeIndex = Math.max(
              0,
              THEME_OPTIONS.findIndex((o) => o.value === activePreference)
            );
            openAndFocusIndex(activeIndex);
          }
        }}
        onKeyDown={handleTriggerKeyDown}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`Color theme: ${currentOption.label}`}
        title={`Color theme: ${currentOption.label}`}
        className={`inline-flex items-center justify-center gap-1 rounded-full border border-border bg-surface text-xs font-semibold text-ink transition-colors duration-150 hover:border-accent/40 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 min-[360px]:gap-1.5 dark:border-white/[0.1] dark:bg-elevated dark:hover:border-emerald-400/45 dark:hover:text-emerald-300 ${
          compact
            ? "h-9 px-1.5 min-[360px]:px-2"
            : "min-h-10 px-2 min-[360px]:px-2.5 sm:min-h-9 sm:px-3"
        }`}
      >
        <ActiveIcon aria-hidden="true" className="h-4 w-4 shrink-0" />
        {showLabel ? (
          <span className="hidden sm:inline">{currentOption.shortLabel}</span>
        ) : null}
        <ChevronDown
          aria-hidden="true"
          className={`h-3 w-3 shrink-0 text-ink-muted transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-label="Select color theme"
          className={`absolute top-full z-50 mt-2.5 w-44 rounded-2xl border border-border bg-elevated p-1.5 shadow-lg dark:border-white/[0.1] dark:shadow-[0_18px_40px_-12px_rgba(0,0,0,0.8)] ${
            align === "left" ? "left-0" : "right-0"
          }`}
        >
          {THEME_OPTIONS.map((option, index) => {
            const Icon = option.icon;
            const selected = activePreference === option.value;
            return (
              <button
                key={option.value}
                ref={(el) => {
                  itemRefs.current[index] = el;
                }}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                onClick={() => {
                  setTheme(option.value);
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
                onKeyDown={(e) => handleMenuKeyDown(e, index)}
                className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
                  selected
                    ? "bg-accent-soft text-accent dark:bg-emerald-500/20 dark:text-emerald-300"
                    : "text-ink hover:bg-canvas"
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  <span>{option.shortLabel}</span>
                </span>
                {selected ? (
                  <Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
