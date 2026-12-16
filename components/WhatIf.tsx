"use client";

import { useId, useMemo, useState } from "react";
import { savingPlan } from "@/lib/dates";
import { naira, nairaShort, percent } from "@/lib/money";
import { computeTax, PIT_BANDS, TAX_YEAR } from "@/lib/tax";
import type { Details } from "@/lib/types";
import type { T } from "./i18n";
import { Reveal } from "./Reveal";

/** The rate on the next naira at this taxable income. */
function topRate(taxable: number): number {
  let edge = 0;
  for (const b of PIT_BANDS) {
    edge += b.size;
    if (taxable < edge) return b.rate;
  }
  return PIT_BANDS[PIT_BANDS.length - 1].rate;
}

/** Slide in money that might still come in before 31 December and see the tax move. */
export default function WhatIf({
  details,
  grossIncome,
  tax,
  credits,
  today,
  t,
}: {
  details: Details;
  grossIncome: number;
  tax: number;
  /** PAYE + WHT credits already taken. */
  credits: number;
  today: string;
  t: T;
}) {
  const id = useId();
  const step = 50_000;
  const max = Math.max(1_000_000, Math.ceil((grossIncome * 0.6) / step) * step);
  const [extra, setExtra] = useState(0);
  const next = useMemo(() => computeTax({ ...details, grossIncome: grossIncome + extra }), [details, grossIncome, extra]);
  const more = next.totalTax - tax;
  const keep = extra - more;
  const rate = topRate(next.taxableIncome);
  const plan = savingPlan(Math.max(0, next.totalTax - credits), today);
  const pillAmount = (n: number) => (Math.abs(n) >= 10_000_000 ? nairaShort(n) : naira(n));

  return (
    <Reveal as="section" aria-labelledby={`${id}-h`} className="rounded-2xl border-2 border-ink/10 bg-receipt p-4">
      <p className="font-mono text-xs uppercase tracking-widest text-ink-3">{t("What if")}</p>
      <h2 id={`${id}-h`} className="mt-1 font-display text-xl leading-tight font-extrabold">
        {/* After 31 December the 2026 year is closed: ask what a bigger year would have cost. */}
        {today <= `${TAX_YEAR}-12-31` ? t("More work comes in before 31 December?") : t("What if {year} had been a bigger year?", { year: TAX_YEAR })}
      </h2>
      <label htmlFor={id} className="mt-3 flex items-baseline justify-between gap-3 text-sm">
        <span>{today <= `${TAX_YEAR}-12-31` ? t("Extra income this year") : t("Extra income in {year}", { year: TAX_YEAR })}</span>
        <output htmlFor={id} className="font-mono text-lg font-bold tabular-nums">
          +{naira(extra)}
        </output>
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={max}
        step={step}
        value={extra}
        onChange={(e) => setExtra(Number(e.target.value))}
        aria-valuetext={naira(extra)}
        className="mt-2 h-11 w-full cursor-pointer accent-naira"
      />
      <div className="flex justify-between font-mono text-[0.7rem] text-ink-3">
        <span>₦0</span>
        <span>{nairaShort(max)}</span>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-1.5 text-center sm:gap-2">
        <div className="min-w-0 rounded-xl bg-paper-2/60 px-1.5 py-2 sm:px-2">
          <dt className="text-xs text-ink-3">{t("Tax for 2026")}</dt>
          <dd title={naira(next.totalTax)} className="truncate font-mono text-[0.72rem] font-bold tracking-tight tabular-nums sm:text-sm sm:tracking-normal">
            {pillAmount(next.totalTax)}
          </dd>
        </div>
        <div className="min-w-0 rounded-xl bg-stamp-soft/70 px-1.5 py-2 sm:px-2">
          <dt className="text-xs text-ink-3">{t("Extra tax")}</dt>
          <dd title={`+${naira(more)}`} className="truncate font-mono text-[0.72rem] font-bold tracking-tight text-stamp tabular-nums sm:text-sm sm:tracking-normal">
            +{pillAmount(more)}
          </dd>
        </div>
        <div className="min-w-0 rounded-xl bg-naira-soft/70 px-1.5 py-2 sm:px-2">
          <dt className="text-xs text-ink-3">{t("You keep")}</dt>
          <dd title={naira(keep)} className="truncate font-mono text-[0.72rem] font-bold tracking-tight text-naira tabular-nums sm:text-sm sm:tracking-normal">
            {pillAmount(keep)}
          </dd>
        </div>
      </dl>
      <p className="mt-2 text-sm text-ink-2">
        {extra === 0
          ? t("Your next ₦1,000 is taxed at {rate}. Slide to try a bigger year.", { rate: percent(rate, 0) })
          : plan.months > 1
            ? t("Your top band would be {rate}, so set aside {month} a month until 31 March instead.", { rate: percent(rate, 0), month: naira(plan.perMonth) })
            : t("Your top band would be {rate}.", { rate: percent(rate, 0) })}
      </p>
    </Reveal>
  );
}
