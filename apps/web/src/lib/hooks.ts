import { useEffect, useState } from 'react';

/** Returns `value` after it has stopped changing for `delayMs` (search inputs). */
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}

/** Sets the browser tab title as "<title> · Toast" while the page is mounted. */
export function usePageTitle(title: string | null | undefined) {
  useEffect(() => {
    const previous = document.title;
    document.title = title ? `${title} · Toast` : 'Toast';
    return () => {
      document.title = previous;
    };
  }, [title]);
}
