"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

function subscribeReducedMotion(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/** Reactive prefers-reduced-motion check safe for SSR hydration. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

/**
 * Lightweight requestAnimationFrame number roll (0 dependencies, tabular-nums).
 * Pass `from` for an entrance count-up/down, or omit it to smoothly roll between updates.
 */
export function AnimatedNumber({
  value,
  format,
  from,
  duration = 420,
  delay = 0,
  className = "",
  finalValue,
}: {
  value: number;
  format: (n: number) => string;
  from?: number;
  duration?: number;
  delay?: number;
  className?: string;
  /** What a screen reader hears when `value` is a placeholder until the card scrolls into view. */
  finalValue?: number;
}) {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(() => (from !== undefined ? from : value));
  const currentRef = useRef(from !== undefined ? from : value);

  useEffect(() => {
    if (reduced) {
      currentRef.current = value;
      return;
    }

    const startVal = currentRef.current;
    if (startVal === value) return;

    let raf = 0;
    let startTime = 0;

    const tick = (now: number) => {
      if (!startTime) startTime = now;
      const elapsed = now - startTime;
      if (elapsed < delay) {
        raf = requestAnimationFrame(tick);
        return;
      }
      const progress = Math.min(1, (elapsed - delay) / Math.max(1, duration));
      const eased = 1 - (1 - progress) ** 3;
      const next = startVal + (value - startVal) * eased;
      currentRef.current = next;
      setDisplay(next);
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        currentRef.current = value;
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration, delay, reduced]);

  // Screen readers get the final figure at once, not ₦0 or a number mid-roll.
  return (
    <span className={`tabular-nums ${className}`}>
      <span aria-hidden>{format(reduced ? value : display)}</span>
      <span className="sr-only">{format(finalValue ?? value)}</span>
    </span>
  );
}
