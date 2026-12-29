import { useEffect, useState } from "react";

/**
 * Returns a debounced copy of `value` that updates only after `delayMs`
 * of inactivity. Used for search inputs to avoid per-keystroke API storms.
 */
export function useDebouncedValue<T>(value: T, delayMs: number = 300): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(value);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
