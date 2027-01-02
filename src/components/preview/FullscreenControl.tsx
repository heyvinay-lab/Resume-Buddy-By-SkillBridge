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
      className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-ink-muted transition-colors duration-150 hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 dark:hover:bg-white/[0.06]"
    >
      {isFullscreen ? (
        <Minimize2 aria-hidden="true" className="h-4 w-4" />
      ) : (
        <Maximize2 aria-hidden="true" className="h-4 w-4" />
      )}
    </button>
  );
}
