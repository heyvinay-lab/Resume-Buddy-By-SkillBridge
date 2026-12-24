"use client";

import { useEffect, useRef } from "react";

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

interface KeyboardShortcutHandlers {
  onSave?: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  enabled?: boolean;
}

/**
 * Registers IME-safe workspace shortcuts (`Ctrl/Cmd+S`, `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`).
 * Undo/Redo defer to native input controls when typing inside text fields so field-level undo keeps working.
 */
export function useKeyboardShortcuts({
  onSave,
  onUndo,
  onRedo,
  enabled = true,
}: KeyboardShortcutHandlers) {
  const handlersRef = useRef({ onSave, onUndo, onRedo });

  useEffect(() => {
    handlersRef.current = { onSave, onUndo, onRedo };
  }, [onSave, onUndo, onRedo]);

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return;
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;

      const key = event.key.toLowerCase();

      if (key === "s" && handlersRef.current.onSave) {
        event.preventDefault();
        handlersRef.current.onSave();
        return;
      }

      if (isEditableTarget(event.target)) {
        return;
      }

      if (key === "z" && event.shiftKey && handlersRef.current.onRedo) {
        event.preventDefault();
        handlersRef.current.onRedo();
        return;
      }

      if (key === "y" && !event.shiftKey && handlersRef.current.onRedo) {
        event.preventDefault();
        handlersRef.current.onRedo();
        return;
      }

      if (key === "z" && !event.shiftKey && handlersRef.current.onUndo) {
        event.preventDefault();
        handlersRef.current.onUndo();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [enabled]);
}
