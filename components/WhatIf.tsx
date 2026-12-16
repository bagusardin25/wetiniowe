"use client";

import { useId, useMemo, useState } from "react";
import { savingPlan } from "@/lib/dates";
import { naira, nairaShort, percent } from "@/lib/money";
import { computeTax, PIT_BANDS } from "@/lib/tax";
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
  paye,
  today,
  t,
}: {
  details: Details;
  grossIncome: number;
  tax: number;
  paye: number;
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
  const plan = savingPlan(Math.max(0, next.totalTax - paye), today);

  return (
    <Reveal as="section" aria-labelledby={`${id}-h`} className="rounded-2xl border-2 border-ink/10 bg-receipt p-4">
      <p className="font-mono text-xs uppercase tracking-widest text-ink-3">{t("What if")}</p>
      <h2 id={`${id}-h`} className="mt-1 font-display text-xl leading-tight font-extrabold">
        {t("More work comes in before 31 December?")}
      </h2>
      <label htmlFor={id} className="mt-3 flex items-baseline justify-between gap-3 text-sm">
        <span>{t("Extra income this year")}</span>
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
      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-paper-2/60 px-2 py-2">
          <dt className="text-xs text-ink-3">{t("Tax for 2026")}</dt>
          <dd className="font-mono text-sm font-bold tabular-nums">{naira(next.totalTax)}</dd>
        </div>
        <div className="rounded-xl bg-stamp-soft/70 px-2 py-2">
          <dt className="text-xs text-ink-3">{t("Extra tax")}</dt>
          <dd className="font-mono text-sm font-bold text-stamp tabular-nums">+{naira(more)}</dd>
        </div>
        <div className="rounded-xl bg-naira-soft/70 px-2 py-2">
          <dt className="text-xs text-ink-3">{t("You keep")}</dt>
          <dd className="font-mono text-sm font-bold text-naira tabular-nums">{naira(keep)}</dd>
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
