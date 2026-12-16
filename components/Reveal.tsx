"use client";

import { useCallback, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";

// One observer for the whole page. When an element first scrolls into view it gets
// data-in, which starts its CSS transition (see .reveal in globals.css). A data
// attribute, not a class, so React re-renders never take it away.
let io: IntersectionObserver | null = null;

function observer(): IntersectionObserver | null {
  if (io || typeof window === "undefined" || typeof IntersectionObserver === "undefined") return io;
  io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        (e.target as HTMLElement).dataset.in = "";
        io?.unobserve(e.target);
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
  );
  return io;
}

/** Ref callback: reveal this element once it scrolls into view. */
export function revealRef(el: HTMLElement | null) {
  if (!el) return;
  const o = observer();
  if (!o) {
    el.dataset.in = "";
    return;
  }
  o.observe(el);
  return () => o.unobserve(el);
}

type Tag = "div" | "section" | "li" | "ul" | "ol" | "p" | "footer" | "header" | "article";

/** Rises into place when it first scrolls into view. `i` staggers items in a group. */
export function Reveal({
  as: As = "div",
  i = 0,
  step,
  base,
  className = "",
  style,
  children,
  ...rest
}: { as?: Tag; i?: number; step?: number; base?: number; children: ReactNode } & HTMLAttributes<HTMLElement>) {
  const vars = {
    "--i": i,
    ...(step !== undefined ? { "--step": `${step}ms` } : {}),
    ...(base !== undefined ? { "--base": `${base}ms` } : {}),
    ...style,
  } as CSSProperties;
  return (
    <As ref={revealRef} className={`reveal ${className}`} style={vars} {...rest}>
      {children}
    </As>
  );
}

/** Inline style for staggered .enter / .word items. */
export const stagger = (i: number, base = 0, step?: number): CSSProperties =>
  ({ "--i": i, "--base": `${base}ms`, ...(step !== undefined ? { "--step": `${step}ms` } : {}) }) as CSSProperties;

/** For JS-driven motion (counting numbers, bars): true once the element has been on screen. */
export function useInView<T extends Element>(threshold = 0.25): [(el: T | null) => (() => void) | undefined, boolean] {
  const [inView, setInView] = useState(false);
  const ref = useCallback(
    (el: T | null) => {
      if (!el) return;
      if (typeof IntersectionObserver === "undefined") {
        setInView(true);
        return;
      }
      const o = new IntersectionObserver(
        ([e]) => {
          if (e.isIntersecting) {
            setInView(true);
            o.disconnect();
          }
        },
        { threshold },
      );
      o.observe(el);
      return () => o.disconnect();
    },
    [threshold],
  );
  return [ref, inView];
}
