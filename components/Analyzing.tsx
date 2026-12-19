"use client";

import { Check, ChevronsRight, LoaderCircle } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { naira } from "@/lib/money";
import type { Category } from "@/lib/types";
import { useT } from "./i18n";
import { AnimatedNumber } from "./motion";
import { Stamp, TopBar } from "./ui";

export interface AnalysisSummary {
  lines: number;
  accounts: number;
  matched: number;
  income: number;
  notIncome: number;
  unsure: number;
  /** Unclear lines actually sent to AI (excludes crypto sales, which never leave the browser). */
  aiLines: number;
  /** The user switched the AI off: unclear lines wait for them instead. */
  aiOff?: boolean;
  reliefs: number;
  preview: { narration: string; amount: number; category: Category }[];
}

const ROW = 34; // px, one line of tape
const VISIBLE = 6;
const STEP_MS = 430;
const fmt = (n: number) => String(Math.round(n));
const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

/**
 * The "sorting machine": a short, skippable run-through of what really happened to the
 * statement (lines read, transfers matched, stamps by rule, reliefs found, lines sent to
 * AI). Every figure is the real one. The AI request is already running underneath.
 */
export default function Analyzing({ summary, onDone, onBack }: { summary: AnalysisSummary; onDone: () => void; onBack: () => void }) {
  const { t } = useT();
  const multi = summary.accounts > 1;
  const steps = [
    {
      key: "read",
      label: multi
        ? t("Reading {n} lines from {a} statements", { n: summary.lines, a: summary.accounts })
        : t("Reading {n} lines from your statement", { n: summary.lines }),
      result: null as string | null,
    },
    ...(multi
      ? [{ key: "match", label: t("Matching transfers between your accounts"), result: t("{n} matched", { n: summary.matched }) }]
      : []),
    { key: "stamp", label: t("Stamping each line with Nigerian tax rules"), result: null },
    { key: "reliefs", label: t("Looking for rent, pension and work costs in money out"), result: t("{n} found", { n: summary.reliefs }) },
    {
      key: "ai",
      label: summary.aiOff
        ? t("AI is off: {n} unclear lines wait for you", { n: summary.aiLines })
        : summary.aiLines
          ? t("Sending {n} unclear lines to AI, names and account numbers removed", { n: summary.aiLines })
          : t("Nothing unclear left for AI"),
      result: null,
    },
  ];
  const total = steps.length * STEP_MS + 520;
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const timers = steps.map((_, i) => setTimeout(() => setStage(i + 1), (i + 1) * STEP_MS));
    timers.push(setTimeout(onDone, total));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onDone();
    window.addEventListener("keydown", onKey);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("keydown", onKey);
    };
    // The run is fixed once it starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const preview = summary.preview;
  const lineGap = Math.max(110, Math.floor((total - 700) / Math.max(1, preview.length)));
  const shift = -Math.max(0, preview.length - VISIBLE) * ROW;
  const stampAt = steps.findIndex((s) => s.key === "stamp");

  return (
    <div className="animate-page">
      <TopBar onBack={onBack} step={2} title={t("Sorting your statement…")} />

      <div className="mx-auto max-w-md">
        <p role="status" aria-live="polite" className="sr-only">
          {stage >= steps.length ? t("Done. Opening your sorted list.") : steps[Math.min(stage, steps.length - 1)].label}
        </p>

        {/* Thermal tape: real narrations roll past and get stamped. */}
        <div className="receipt-shadow">
          <div className="receipt px-4 pt-7 pb-7 font-mono text-[0.78rem]">
            <div className="flex items-center justify-between text-xs uppercase tracking-widest text-ink-3">
              <span>{t("Sorting machine")}</span>
              <span className="tabular-nums">
                <AnimatedNumber value={summary.lines} from={0} format={fmt} duration={STEP_MS * 2} /> {t("lines")}
              </span>
            </div>
            <hr className="dashed-rule my-3" />
            <div className="relative overflow-hidden" style={{ height: ROW * Math.min(VISIBLE, preview.length) }} aria-hidden>
              <ul
                style={{ "--shift": `${shift}px`, animation: shift ? `tape ${total - 500}ms cubic-bezier(0.65, 0, 0.35, 1) 500ms both` : undefined } as CSSProperties}
              >
                {preview.map((l, i) => (
                  <li key={i} className="receipt-line flex items-center gap-2" style={{ height: ROW, ...delay(150 + i * lineGap) }}>
                    <span className="min-w-0 flex-1 truncate">{l.narration}</span>
                    <span className="shrink-0 tabular-nums text-ink-2">{naira(l.amount)}</span>
                    <span className="shrink-0">
                      <Stamp category={l.category} delay={150 + i * lineGap + 160} />
                    </span>
                  </li>
                ))}
              </ul>
              <div className="pointer-events-none absolute inset-x-0 top-0 h-5 bg-linear-to-b from-receipt to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-5 bg-linear-to-t from-receipt to-transparent" />
            </div>
          </div>
        </div>

        <ol className="mt-6 space-y-2.5">
          {steps.map((s, i) => {
            const state = stage > i ? "done" : stage === i ? "active" : "todo";
            return (
              <li key={s.key} className="enter flex items-start gap-3" style={{ "--i": i, "--step": "60ms" } as CSSProperties}>
                <span
                  className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors duration-300 ${
                    state === "done" ? "border-naira bg-naira text-white" : state === "active" ? "border-ink" : "border-ink/20"
                  }`}
                >
                  {state === "done" ? (
                    <Check className="animate-pop size-3.5" strokeWidth={3} aria-hidden />
                  ) : state === "active" ? (
                    <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
                  ) : null}
                </span>
                <span className={`min-w-0 flex-1 text-sm transition-colors duration-300 ${state === "todo" ? "text-ink-3" : "text-ink"}`}>
                  {s.label}
                  {s.result && stage > i && <b className="animate-pop ml-1.5 inline-block font-mono text-naira">{s.result}</b>}
                  {s.key === "stamp" && stage >= stampAt && (
                    <span className="animate-rise mt-1.5 flex flex-wrap gap-x-3 gap-y-1 font-mono text-xs">
                      <span className="text-naira">
                        <AnimatedNumber value={summary.income} from={0} format={fmt} duration={STEP_MS * 1.6} /> {t("income")}
                      </span>
                      <span className="text-stamp">
                        <AnimatedNumber value={summary.notIncome} from={0} format={fmt} duration={STEP_MS * 1.6} /> {t("not income")}
                      </span>
                      <span className="text-amber">
                        <AnimatedNumber value={summary.unsure} from={0} format={fmt} duration={STEP_MS * 1.6} /> {t("ask me")}
                      </span>
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>

        <div className="mt-6 flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/10">
            <div className="grow-x h-full rounded-full bg-naira" style={{ animationDuration: `${total}ms`, animationTimingFunction: "linear", ...delay(0) }} />
          </div>
          <button
            type="button"
            onClick={onDone}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-lg px-2 text-sm font-semibold text-ink-2 hover:bg-paper-2 hover:text-ink"
          >
            {t("Skip")} <ChevronsRight className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
