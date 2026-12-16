"use client";

import { ArrowRight, CalendarClock, FileUp, Lock, ReceiptText } from "lucide-react";
import { useSyncExternalStore, type CSSProperties } from "react";
import { classifyAll, totalsOf } from "@/lib/classify";
import { daysUntilDeadline } from "@/lib/dates";
import { nairaShort } from "@/lib/money";
import { PERSONAS, type Persona } from "@/lib/samples";
import type { Details, ParseResult } from "@/lib/types";
import Myths from "./Myths";
import StampDemo from "./StampDemo";
import type { Source } from "./WetinApp";
import { Button, SampleTag } from "./ui";

const noop = () => () => {};

function useDaysLeft(): number | null {
  return useSyncExternalStore(noop, () => daysUntilDeadline(), () => null);
}

function personaParse(p: Persona): ParseResult {
  const dates = p.txns.map((t) => t.date).sort();
  return {
    txns: p.txns,
    period: { from: dates[0], to: dates[dates.length - 1], months: 12 },
    skippedDebits: 0,
    warnings: [],
  };
}

export default function Home({
  onSample,
  onOwn,
}: {
  onSample: (parsed: ParseResult, src: Source, preset?: Partial<Details>) => void;
  onOwn: () => void;
}) {
  const days = useDaysLeft();

  return (
    <div className="animate-rise">
      <header className="flex items-center justify-between py-5">
        <div className="flex items-center gap-2">
          <span className="grid size-9 place-items-center rounded-lg bg-ink text-receipt">
            <ReceiptText className="size-5" aria-hidden />
          </span>
          <span className="font-display text-xl font-extrabold tracking-tight">WetinIOwe</span>
        </div>
        <span className="font-mono text-xs uppercase tracking-wider text-ink-3">2026 tax · estimate</span>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-x-14 lg:gap-y-10 lg:pt-6">
      <section className="pt-4 lg:col-start-1 lg:row-start-1 lg:pt-0">
        <p className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-marker px-3 py-1 text-sm font-semibold">
          <CalendarClock className="size-4" aria-hidden />
          {days === null ? "File your 2026 tax by 31 March 2027" : `${days} days to file your 2026 tax · 31 Mar 2027`}
        </p>
        <h1 className="mt-5 font-display text-[2.7rem] leading-[0.98] font-extrabold tracking-tight sm:text-6xl lg:text-7xl">
          Your inflow no be your{" "}
          <span className="marker marker-draw" style={{ "--delay": "160ms" } as CSSProperties}>
            income.
          </span>
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-ink-2">
          Since January, people dey fear say every transfer go get tax. It won&apos;t. Drop your bank statement and see
          which money Nigeria&apos;s new tax law actually counts, and what you owe for 2026.
        </p>
        <dl className="mt-6 grid grid-cols-3 gap-2 text-center">
          {[
            ["1 Jan 2026", "new tax law in force"],
            ["₦800,000", "first slice taxed at 0%"],
            ["31 Mar 2027", "first returns due"],
          ].map(([v, k]) => (
            <div key={k} className="rounded-xl border-2 border-ink/10 bg-receipt px-2 py-3">
              <dt className="sr-only">{k}</dt>
              <dd className="font-mono text-sm font-bold sm:text-base">{v}</dd>
              <dd className="mt-0.5 text-xs leading-snug text-ink-3">{k}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="order-3 lg:order-none lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
        <StampDemo />
      </div>

      <section aria-labelledby="try" className="space-y-3 lg:col-start-1 lg:row-start-2">
        <div className="flex items-baseline justify-between">
          <h2 id="try" className="font-display text-lg font-bold">
            Try a sample statement
          </h2>
          <SampleTag>Fictional people</SampleTag>
        </div>
        <ul className="space-y-3">
          {PERSONAS.map((p) => {
            const t = totalsOf(classifyAll(p.txns));
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => onSample(personaParse(p), { kind: "sample", persona: p }, p.details)}
                  className="group flex w-full cursor-pointer items-center gap-4 rounded-2xl border-2 border-ink bg-receipt p-4 text-left shadow-[0_4px_0_0_var(--color-ink)] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-1 active:shadow-none"
                >
                  <span className="grid size-12 shrink-0 place-items-center rounded-full bg-naira-soft font-display text-xl font-extrabold text-naira-2">
                    {p.name[0]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">
                      {p.name} · {p.city}
                    </span>
                    <span className="block text-sm text-ink-2">{p.role}</span>
                    <span className="mt-1 block font-mono text-xs text-ink-3">
                      {nairaShort(t.inflow)} came in · {p.txns.length} inflows
                    </span>
                  </span>
                  <ArrowRight className="size-5 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>

        <div className="pt-2">
          <Button variant="secondary" className="w-full" onClick={onOwn}>
            <FileUp className="size-5" aria-hidden />
            Use my own statement
          </Button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-sm text-ink-3">
            <Lock className="size-4" aria-hidden />
            Runs in your browser. Nothing is uploaded or stored.
          </p>
        </div>
      </section>
      </div>

      <section aria-labelledby="how" className="mt-12">
        <h2 id="how" className="font-display text-2xl font-bold">
          How e dey work
        </h2>
        <ol className="mt-4 grid gap-3 lg:grid-cols-3">
          {[
            ["Add your statement", "Upload an Excel (.xlsx) or CSV export from your bank, or paste your credit alerts."],
            ["Sort what came in", "We stamp each inflow: income, not income, or ask you. Tap to change any of them."],
            ["Get your tax receipt", "2026 bands and reliefs applied, plus what to set aside and how to file."],
          ].map(([title, body], i) => (
            <li key={title} className="flex gap-4 rounded-2xl bg-receipt p-4">
              <span className="font-mono text-2xl font-bold text-naira">{String(i + 1).padStart(2, "0")}</span>
              <span>
                <span className="block font-semibold">{title}</span>
                <span className="block text-ink-2">{body}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <Myths />

      <footer className="mt-12 space-y-2 border-t-2 border-dashed border-line pt-6 text-sm text-ink-3">
        <p>
          An estimate, not tax advice. Rules: Nigeria Tax Act 2025 personal income tax bands and reliefs, as summarised by{" "}
          <a className="underline" href="https://taxsummaries.pwc.com/nigeria/individual/taxes-on-personal-income" target="_blank" rel="noreferrer">
            PwC Worldwide Tax Summaries
          </a>{" "}
          (reviewed 29 May 2026).
        </p>
        <p>Built for Zura Hack: Beta Edition.</p>
      </footer>
    </div>
  );
}
