"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";

const LazyCommandPaletteDialog = dynamic(
  () =>
    import("@/components/navigation/CommandPaletteDialog").then(
      (mod) => mod.CommandPaletteDialog
    ),
  { ssr: false }
);

/**
 * Lightweight global listener for `Ctrl+K` / `Cmd+K`.
 * Lazily mounts the palette dialog only once opened so initial page bundles stay clean.
 */
export function CommandPalette() {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const handleClose = useCallback(() => {
    setOpen(false);
    const prev = previousFocusRef.current;
    previousFocusRef.current = null;
    if (prev && prev.isConnected) {
      requestAnimationFrame(() => prev.focus());
    }
  }, []);

  const handleOpen = useCallback(() => {
    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      previousFocusRef.current = document.activeElement;
    }
    setMounted(true);
    setOpen(true);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return;
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      if (event.key.toLowerCase() !== "k") return;

      event.preventDefault();
      if (open) {
        handleClose();
        return;
      }

      const otherDialog = document.querySelector('[role="dialog"], dialog[open]');
      if (otherDialog) return;

      handleOpen();
    };

    const onTrigger = () => {
      if (!open) handleOpen();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("rb-open-command-palette", onTrigger);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("rb-open-command-palette", onTrigger);
    };
  }, [open, handleOpen, handleClose]);

  if (!mounted) return null;

  return <LazyCommandPaletteDialog open={open} onClose={handleClose} />;
}
