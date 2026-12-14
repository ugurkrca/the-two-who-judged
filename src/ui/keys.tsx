// Keyboard play: one hook to bind keys while a part of the screen is active, and the
// small badge that shows a key on its button.
import { useEffect, useRef } from 'react';

/**
 * Binds keys while `active`. Keys are KeyboardEvent.key values, case-insensitive for
 * letters ('c', 'Enter', 'Escape', 'ArrowUp', '1'). Typing in a field, held-down
 * repeats and shortcuts with Ctrl/Cmd/Alt are ignored.
 */
export function useKeys(bindings: Record<string, () => void>, active = true): void {
  const ref = useRef(bindings);
  ref.current = bindings;
  useEffect(() => {
    if (!active) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const t = ev.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return;
      const fn = ref.current[ev.key.length === 1 ? ev.key.toLowerCase() : ev.key] ?? (ev.key === ' ' ? ref.current.Space : undefined);
      if (!fn) return;
      ev.preventDefault();
      fn();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);
}

/** A key's badge on its button (hidden when the player turns key hints off). */
export function K({ k }: { k: string }) {
  return <kbd className="key-hint">{k}</kbd>;
}
