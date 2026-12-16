"use client";

import { RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { naira, nairaShort } from "@/lib/money";
import type { Category } from "@/lib/types";
import { useT } from "./i18n";
import { AnimatedNumber, useReducedMotion } from "./motion";
import { Stamp } from "./ui";

const LINES: { n: string; a: number; c: Category; interactive?: boolean }[] = [
  { n: "PAYONEER/UPWORK PAYOUT", a: 842_000, c: "income" },
  { n: "TRF FROM MUMMY UPKEEP", a: 30_000, c: "not_income" },
  { n: "TRF FROM MY KUDA TO GTB", a: 250_000, c: "not_income" },
  { n: "BRAND DEAL - GLOWUP AGENCY LTD", a: 560_000, c: "income" },
  { n: "GIFT FROM BEAUTYHAUS VENTURES", a: 350_000, c: "unsure", interactive: true },
  { n: "REVERSAL OF FAILED TRF", a: 18_000, c: "not_income" },
];

const STEP_MS = 560;

/** An interactive "stamp machine" that shows the whole idea in seconds and lets judges try stamping on the spot. */
export default function StampDemo() {
  const { t } = useT();
  const reduced = useReducedMotion();
  const [tick, setTick] = useState(0);
  const [brandChoice, setBrandChoice] = useState<Category>("unsure");
  const [seen, setSeen] = useState(false);
  const rootRef = useRef<HTMLElement>(null);

  // Start stamping when the demo is on screen (on phones it sits below the sample cards).
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      const id = setTimeout(() => setSeen(true), 0);
      return () => clearTimeout(id);
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (reduced || !seen || tick >= LINES.length) return;
    const id = setTimeout(() => setTick((t) => t + 1), tick === 0 ? 700 : STEP_MS);
    return () => clearTimeout(id);
  }, [reduced, seen, tick]);

  const shown = reduced ? LINES.length : Math.min(tick, LINES.length);
  const finished = shown === LINES.length;
  const effectiveLines = LINES.map((l) => (l.interactive ? { ...l, c: brandChoice } : l));
  const inflow = effectiveLines.reduce((s, l) => s + l.a, 0);
  const income = effectiveLines.slice(0, shown).reduce((s, l) => s + (l.c === "income" ? l.a : 0), 0);
  const ask = effectiveLines.slice(0, shown).filter((l) => l.c === "unsure").length;

  function replay() {
    setBrandChoice("unsure");
    setTick(0);
  }

  return (
    <figure ref={rootRef} className="receipt-shadow lg:rotate-[-1.5deg]" aria-label="Example: six inflows stamped as income, not income or ask me">
      <div className="receipt px-5 pt-8 pb-8 font-mono text-[0.8rem] sm:px-6">
        <div className="flex items-center justify-between text-[0.68rem] uppercase tracking-widest text-ink-3">
          <span>{t("Example statement")}</span>
          {finished && !reduced ? (
            <button
              type="button"
              onClick={replay}
              className="inline-flex cursor-pointer items-center gap-1 text-ink-3 transition-colors hover:text-ink"
            >
              <RotateCcw className="size-3" aria-hidden />
              {t("Replay")}
            </button>
          ) : (
            <span>{t("Credits only")}</span>
          )}
        </div>
        <hr className="dashed-rule my-3" />
        <ul className="space-y-2.5">
          {effectiveLines.map((l, i) => {
            const visible = i < shown;
            return (
              <li key={l.n}>
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 sm:flex-nowrap sm:gap-3">
                  <span className="min-w-0 flex-1 basis-full leading-snug break-words sm:basis-auto sm:truncate">{l.n}</span>
                  <span className="shrink-0 font-bold tabular-nums">{nairaShort(l.a)}</span>
                  <span className="w-[6.6rem] shrink-0 text-right">
                    {visible ? <Stamp category={l.c} animate={!reduced} /> : <span className="text-ink-3">· · ·</span>}
                  </span>
                </div>
                {l.interactive && finished && (
                  <div className="animate-rise mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-amber/50 bg-amber-soft/50 px-2.5 py-2 font-sans text-xs">
                    <span className="text-ink-2">
                      {brandChoice === "unsure" ? t('Try it: was this "gift" for work?') : t("Stamped! Tap again to switch:")}
                    </span>
                    <span className="inline-flex gap-1.5">
                      <button
                        type="button"
                        aria-pressed={brandChoice === "income"}
                        onClick={() => setBrandChoice("income")}
                        className={`min-h-8 cursor-pointer rounded-lg border px-2.5 font-semibold transition-[background-color,transform] duration-150 active:scale-95 ${
                          brandChoice === "income"
                            ? "border-naira bg-naira text-white"
                            : "border-naira/40 bg-receipt text-naira hover:bg-naira-soft"
                        }`}
                      >
                        {t("Income")}
                      </button>
                      <button
                        type="button"
                        aria-pressed={brandChoice === "not_income"}
                        onClick={() => setBrandChoice("not_income")}
                        className={`min-h-8 cursor-pointer rounded-lg border px-2.5 font-semibold transition-[background-color,transform] duration-150 active:scale-95 ${
                          brandChoice === "not_income"
                            ? "border-stamp bg-stamp text-white"
                            : "border-stamp/40 bg-receipt text-stamp hover:bg-stamp-soft"
                        }`}
                      >
                        {t("Not income")}
                      </button>
                    </span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <hr className="dashed-rule my-3" />
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[0.68rem] uppercase tracking-widest text-ink-3">{t("Came in")}</p>
            <p className="text-lg font-bold tabular-nums">{naira(inflow)}</p>
          </div>
          <div className="text-right">
            <p className="text-[0.68rem] uppercase tracking-widest text-ink-3">{t("Counts as income")}</p>
            <p className="text-lg font-bold text-naira">
              <span
                className={finished ? "marker marker-draw" : ""}
                style={finished ? ({ "--delay": "100ms" } as CSSProperties) : undefined}
              >
                <AnimatedNumber value={income} format={naira} duration={300} />
              </span>
            </p>
          </div>
        </div>
        <figcaption className="mt-2 text-right text-xs text-amber">
          {ask > 0 ? (
            t("+ {n} line to ask you about", { n: ask })
          ) : brandChoice === "income" ? (
            <span className="text-naira">{t("Counted as work income · ₦350k added")}</span>
          ) : brandChoice === "not_income" ? (
            <span className="text-naira">{t("Excluded as non-income · not taxed")}</span>
          ) : (
            "\u00A0"
          )}
        </figcaption>
      </div>
    </figure>
  );
}
