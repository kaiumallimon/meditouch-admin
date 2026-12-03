"use client";

import { useEffect, useState } from "react";

/**
 * Production-grade value debouncer.
 * Returns `[debouncedValue, isPending]` so UI controls (e.g. SearchField)
 * can show a loading indicator while waiting for the debounce window.
 */
export function useDebouncedValue<T>(
  value: T,
  delayMs = 350
): readonly [T, boolean] {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [value, delayMs]);

  const isPending = value !== debouncedValue;
  return [debouncedValue, isPending] as const;
}
