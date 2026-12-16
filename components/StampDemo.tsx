"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { naira, nairaShort } from "@/lib/money";
import type { Category } from "@/lib/types";
import { Stamp } from "./ui";

const LINES: { n: string; a: number; c: Category }[] = [
  { n: "PAYONEER/UPWORK PAYOUT", a: 842_000, c: "income" },
  { n: "TRF FROM MUMMY UPKEEP", a: 30_000, c: "not_income" },
  { n: "TRF FROM MY KUDA TO GTB", a: 250_000, c: "not_income" },
  { n: "BRAND DEAL - GLOWUP AGENCY LTD", a: 560_000, c: "income" },
  { n: "GIFT FROM BEAUTYHAUS VENTURES", a: 350_000, c: "unsure" },
  { n: "REVERSAL OF FAILED TRF", a: 18_500, c: "not_income" },
];

const STEP_MS = 650;
const HOLD_STEPS = 5;

function subscribeReducedMotion(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/** A looping "stamp machine" that shows the whole idea before any tap. */
export default function StampDemo() {
  const reduced = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => setTick((t) => (t + 1) % (LINES.length + HOLD_STEPS)), STEP_MS);
    return () => clearInterval(id);
  }, [reduced]);

  const shown = reduced ? LINES.length : Math.min(tick, LINES.length);
  const inflow = LINES.reduce((s, l) => s + l.a, 0);
  const income = LINES.slice(0, shown).reduce((s, l) => s + (l.c === "income" ? l.a : 0), 0);
  const ask = LINES.slice(0, shown).filter((l) => l.c === "unsure").length;
  const finished = shown === LINES.length;

  return (
    <figure className="receipt-shadow lg:rotate-[-1.5deg]" aria-label="Example: six inflows stamped as income, not income or ask me">
      <div className="receipt px-5 pt-8 pb-8 font-mono text-[0.8rem] sm:px-6">
        <div className="flex items-center justify-between text-[0.68rem] uppercase tracking-widest text-ink-3">
          <span>Example statement</span>
          <span>Credits only</span>
        </div>
        <hr className="dashed-rule my-3" />
        <ul className="space-y-2.5">
          {LINES.map((l, i) => (
            <li key={l.n} className="flex items-center gap-3">
              <span className="min-w-0 flex-1 truncate">{l.n}</span>
              <span className="shrink-0 font-bold">{nairaShort(l.a)}</span>
              <span className="w-[6.6rem] shrink-0 text-right">
                {i < shown ? <Stamp category={l.c} animate={!reduced} /> : <span className="text-ink-3">· · ·</span>}
              </span>
            </li>
          ))}
        </ul>
        <hr className="dashed-rule my-3" />
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[0.68rem] uppercase tracking-widest text-ink-3">Came in</p>
            <p className="text-lg font-bold">{naira(inflow)}</p>
          </div>
          <div className="text-right">
            <p className="text-[0.68rem] uppercase tracking-widest text-ink-3">Counts as income</p>
            <p className="text-lg font-bold text-naira">
              <span className={finished ? "marker" : ""}>{naira(income)}</span>
            </p>
          </div>
        </div>
        <figcaption className="mt-2 text-right text-xs text-amber">{ask > 0 ? `+ ${ask} line to ask you about` : " "}</figcaption>
      </div>
    </figure>
  );
}
