"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

export function usePreviewFullscreen(containerRef: RefObject<HTMLElement | null>) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const savedScrollYRef = useRef(0);

  const restoreScrollPosition = useCallback(() => {
    const targetY = savedScrollYRef.current;
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: targetY, behavior: "instant" as ScrollBehavior });
    });
  }, []);

  const enterFullscreen = useCallback(async () => {
    if (typeof window === "undefined") return;
    savedScrollYRef.current = window.scrollY;
    setIsFullscreen(true);

    const el = containerRef.current;
    if (el && typeof el.requestFullscreen === "function") {
      try {
        await el.requestFullscreen();
      } catch {
        // Fallback overlay fullscreen stays active cleanly when Fullscreen API is blocked
      }
    }
  }, [containerRef]);

  const exitFullscreen = useCallback(async () => {
    if (typeof document !== "undefined" && document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // Continue state cleanup
      }
    }
    setIsFullscreen(false);
    restoreScrollPosition();
  }, [restoreScrollPosition]);

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) {
      void exitFullscreen();
    } else {
      void enterFullscreen();
    }
  }, [isFullscreen, enterFullscreen, exitFullscreen]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const onFsChange = () => {
      if (!document.fullscreenElement && isFullscreen) {
        setIsFullscreen(false);
        restoreScrollPosition();
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, [isFullscreen, restoreScrollPosition]);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        // Do not hijack Escape if an inner dialog or menu is currently open
        if (document.querySelector("dialog[open]")) return;
        event.preventDefault();
        void exitFullscreen();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFullscreen, exitFullscreen]);

  return {
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
  };
}
