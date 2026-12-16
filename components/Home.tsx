"use client";

import { ArrowRight, BadgeCheck, CalendarClock, CodeXml, FileUp, Lock, ReceiptText, ShieldCheck, Sparkles } from "lucide-react";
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
      <header className="flex items-center justify-between gap-3 py-5">
        <div className="flex items-center gap-2">
          <span className="grid size-9 place-items-center rounded-lg bg-ink text-receipt">
            <ReceiptText className="size-5" aria-hidden />
          </span>
          <span className="font-display text-xl font-extrabold tracking-tight">WetinIOwe</span>
        </div>
        <nav aria-label="Page" className="flex items-center gap-1 text-sm font-semibold">
          <a href="#how" className="hidden rounded-lg px-3 py-2 text-ink-2 hover:bg-paper-2 hover:text-ink sm:inline-block">
            How it works
          </a>
          <a href="#myths" className="hidden rounded-lg px-3 py-2 text-ink-2 hover:bg-paper-2 hover:text-ink sm:inline-block">
            Myths
          </a>
          <span className="rounded-full border-2 border-ink/15 bg-receipt px-3 py-1 font-mono text-[0.68rem] uppercase tracking-wider text-ink-2">
            2026 tax · free
          </span>
        </nav>
      </header>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-x-14 lg:gap-y-10 lg:pt-6">
      <section className="pt-4 lg:col-start-1 lg:row-start-1 lg:pt-0">
        <p className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-marker px-3 py-1 text-sm font-semibold">
          <CalendarClock className="size-4" aria-hidden />
          {days === null ? (
            "File your 2026 tax by 31 March 2027"
          ) : (
            <>
              {days} days left to file your 2026 tax<span className="hidden sm:inline">&nbsp;· 31 Mar 2027</span>
            </>
          )}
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="try" className="font-display text-lg font-bold whitespace-nowrap">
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
          <ul aria-label="Why you can trust it" className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm text-ink-2">
            <li className="inline-flex items-center gap-1.5">
              <Lock className="size-4 text-naira" aria-hidden />
              Stays in your browser
            </li>
            <li className="inline-flex items-center gap-1.5">
              <BadgeCheck className="size-4 text-naira" aria-hidden />
              No signup
            </li>
            <li className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-naira" aria-hidden />
              Sources cited
            </li>
          </ul>
        </div>
      </section>
      </div>

      <section aria-labelledby="how" className="mt-12">
        <h2 id="how" className="scroll-mt-6 font-display text-2xl font-bold">
          How e dey work
        </h2>
        <ol className="mt-4 grid gap-3 lg:grid-cols-3">
          {[
            ["Add your statement", "Upload the PDF, Excel or CSV statement from your bank app, or paste your credit alerts."],
            ["Sort what came in", "Rules stamp each inflow as income or not income; AI suggests the unclear ones. Tap to change any stamp."],
            ["Get your tax receipt", "2026 bands and reliefs applied, plus what to set aside and how to file."],
          ].map(([title, body], i) => (
            <li key={title} className="flex gap-4 rounded-2xl border-2 border-ink/10 bg-receipt p-4">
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

      <footer className="mt-14 border-t-2 border-dashed border-line pt-8 pb-4 text-sm text-ink-3">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-md space-y-2">
            <p className="flex items-center gap-2 font-display text-base font-extrabold text-ink">
              <ReceiptText className="size-4" aria-hidden /> WetinIOwe
            </p>
            <p>
              An estimate, not tax advice. Bands and reliefs from the Nigeria Tax Act 2025, as summarised by{" "}
              <a className="underline hover:text-ink" href="https://taxsummaries.pwc.com/nigeria/individual/taxes-on-personal-income" target="_blank" rel="noreferrer">
                PwC Worldwide Tax Summaries
              </a>{" "}
              (reviewed 29 May 2026).
            </p>
          </div>
          <ul className="space-y-2">
            <li className="flex items-center gap-2">
              <Lock className="size-4" aria-hidden /> Your statement never leaves this browser
            </li>
            <li className="flex items-center gap-2">
              <Sparkles className="size-4" aria-hidden /> AI sees unclear narrations only, numbers removed
            </li>
            <li>
              <a className="inline-flex items-center gap-2 underline hover:text-ink" href="https://github.com/bagusardin25/wetiniowe" target="_blank" rel="noreferrer">
                <CodeXml className="size-4" aria-hidden /> Open source on GitHub
              </a>
            </li>
          </ul>
        </div>
        <p className="mt-6 font-mono text-xs uppercase tracking-wider">Built for Zura Hack: Beta Edition</p>
      </footer>
    </div>
  );
}
