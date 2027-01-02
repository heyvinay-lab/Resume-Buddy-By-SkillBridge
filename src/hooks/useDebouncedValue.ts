"use client";

import { useEffect, useState } from "react";

/**
 * Returns a debounced mirror of `value` after `delayMs` of inactivity.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    if (delayMs <= 0) return;
    const timer = setTimeout(() => {
      setDebounced(value);
    }, delayMs);
    return () => {
      clearTimeout(timer);
    };
  }, [value, delayMs]);

  return delayMs <= 0 ? value : debounced;
}
