"use client";

import { Maximize2, Minimize2 } from "lucide-react";

interface FullscreenControlProps {
  isFullscreen: boolean;
  onToggle: () => void;
}

export function FullscreenControl({
  isFullscreen,
  onToggle,
}: FullscreenControlProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={isFullscreen}
      aria-label={isFullscreen ? "Exit fullscreen preview" : "Enter fullscreen preview"}
      title={isFullscreen ? "Exit fullscreen (Esc)" : "Fullscreen preview"}
      className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-[#64748B] transition-colors duration-150 hover:bg-[#F7F8FA] hover:text-[#171717] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34D399]/60 dark:text-ink-muted dark:hover:bg-white/[0.06] dark:hover:text-ink"
    >
      {isFullscreen ? (
        <Minimize2 aria-hidden="true" className="h-4 w-4" />
      ) : (
        <Maximize2 aria-hidden="true" className="h-4 w-4" />
      )}
    </button>
  );
}
