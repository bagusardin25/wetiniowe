"use client";

import { Check, X } from "lucide-react";
import { useId } from "react";
import type { Estimate } from "@/lib/estimate";
import { naira, percent } from "@/lib/money";
import type { FoundGroup, ReliefField } from "@/lib/reliefs";
import { RENT_RELIEF_CAP, rentForOneYear, rentYearsOf, TAX_YEAR } from "@/lib/tax";
import type { Details } from "@/lib/types";
import type { T } from "./i18n";
import { Reveal } from "./Reveal";

type StepKind = "start" | "minus" | "plus" | "total";
type Step = { label: string; note?: string; amount: number; kind: StepKind; from: number; to: number };

type ReliefKey = "businessExpenses" | "rentRelief" | "pension" | "nhis" | "nhf" | "lifeInsurance" | "mortgageInterest";

/** Each deduction, the field the user's money-out fills, and the rule behind it. */
const RELIEFS: { key: ReliefKey; field?: ReliefField; label: string; rule: string }[] = [
  { key: "businessExpenses", field: "businessExpensesAnnual", label: "Business and work costs", rule: "Only costs wholly and exclusively for your work." },
  { key: "rentRelief", field: "annualRent", label: "Rent relief", rule: "20% of the rent you paid, up to ₦500,000 · NTA 2025, s. 30(2)(a)(vi)." },
  { key: "pension", field: "pensionAnnual", label: "Pension", rule: "Contributions under the Pension Reform Act · NTA 2025, s. 30(2)(a)(iii)." },
  { key: "nhis", field: "nhisAnnual", label: "Health insurance (NHIS)", rule: "National Health Insurance contributions · NTA 2025, s. 30(2)(a)(ii)." },
  { key: "nhf", field: "nhfAnnual", label: "NHF", rule: "National Housing Fund contributions · NTA 2025, s. 30." },
  { key: "lifeInsurance", field: "lifeInsuranceAnnual", label: "Life insurance", rule: "Life insurance premiums · NTA 2025, s. 30." },
  { key: "mortgageInterest", label: "Home loan interest", rule: "Interest on a loan for the home you live in · NTA 2025, s. 30." },
];

// Darker as the rate climbs, so the chart reads as a staircase.
const BAND_FILL = ["var(--color-naira-soft)", "#e9c46a", "#e0a03a", "#d17a2a", "#b3561f", "#8f3a17"];

/**
 * "How we got the number": money in → taxable income as a waterfall, the tax as blocks whose
 * width is the income in each 2026 band and whose height is its rate (so each block's area is
 * the tax on that slice), and every deduction with the statement lines it came from.
 */
export default function TaxBreakdown({
  e,
  details,
  found,
  foundOff,
  t,
}: {
  e: Estimate;
  details: Details;
  found: FoundGroup[];
  foundOff: string[];
  t: T;
}) {
  const id = useId();
  const { totals, result: r } = e;
  const credits = e.paye + e.wht;

  // 1) Waterfall from money in to taxable income. Every step's bar starts where the last one ended.
  const steps: Step[] = [];
  let run = totals.inflow;
  steps.push({ label: t("Money that came in"), amount: run, kind: "start", from: 0, to: run });
  if (totals.notIncome > 0) {
    steps.push({ label: t("Not income"), note: t("Family, your own transfers, loans, refunds"), amount: totals.notIncome, kind: "minus", from: run - totals.notIncome, to: run });
    run -= totals.notIncome;
  }
  steps.push({ label: t("Counts as income"), amount: e.counted, kind: "total", from: 0, to: e.counted });
  run = e.counted;
  const projected = Math.round(e.counted * e.factor);
  if (projected !== e.counted) {
    steps.push({ label: t("Spread to 12 months (×{x})", { x: (12 / e.months).toFixed(2) }), amount: projected - e.counted, kind: "plus", from: run, to: projected });
    run = projected;
  }
  if (credits > 0) {
    steps.push({ label: t("Tax already taken, added back"), note: t("PAYE and withholding tax are part of what you earned"), amount: credits, kind: "plus", from: run, to: run + credits });
    run += credits;
  }
  if (e.cryptoCost > 0) {
    steps.push({ label: t("Crypto: what you paid for it"), amount: e.cryptoCost, kind: "minus", from: run - e.cryptoCost, to: run });
    run -= e.cryptoCost;
  }
  // Only worth its own line when projection, tax added back or crypto cost changed the figure.
  if (steps[steps.length - 1].kind !== "total") steps.push({ label: t("Gross income"), amount: e.grossIncome, kind: "total", from: 0, to: e.grossIncome });
  run = e.grossIncome;
  for (const rl of RELIEFS) {
    const amount = r.reliefs[rl.key];
    if (amount <= 0) continue;
    const take = Math.min(amount, run);
    steps.push({ label: t(rl.label), amount, kind: "minus", from: run - take, to: run });
    run -= take;
  }
  steps.push({ label: t("Taxable income"), amount: r.taxableIncome, kind: "total", from: 0, to: r.taxableIncome });
  const scale = Math.max(totals.inflow, projected + credits, e.grossIncome, 1);

  // 2) Band blocks: x = income, y = rate. Area = tax.
  const used = r.bands.filter((b) => b.amountInBand > 0);
  const W = 320;
  const H = 118;
  const PAD = { l: 4, r: 4, t: 18, b: 4 };
  const w = W - PAD.l - PAD.r;
  const h = H - PAD.t - PAD.b;
  const maxRate = Math.max(0.15, ...used.map((b) => b.rate));
  const ypx = (rate: number) => PAD.t + h - (rate / maxRate) * h;
  const blocks = used.map((b, i) => {
    const start = used.slice(0, i).reduce((sum, prev) => sum + prev.amountInBand, 0);
    const x = PAD.l + (r.taxableIncome ? (start / r.taxableIncome) * w : 0);
    const bw = r.taxableIncome ? (b.amountInBand / r.taxableIncome) * w : 0;
    return { ...b, x, bw, i };
  });
  const eff = r.taxableIncome ? r.totalTax / r.taxableIncome : 0;

  // 3) Deductions and the money-out lines behind them. Rent paid for several years counts one year's share.
  const years = rentYearsOf(details.rentYears);
  const oneYearRent = rentForOneYear(details.annualRent, details.rentYears);
  const groupsFor = (field?: ReliefField) => (field ? found.filter((g) => g.field === field) : []);
  const reliefRows = RELIEFS.map((rl) => {
    const groups = groupsFor(rl.field);
    const fromStatement = groups.filter((g) => !foundOff.includes(g.key)).reduce((s, g) => s + g.annual, 0);
    const entered = rl.key === "mortgageInterest" ? details.mortgageInterestAnnual : rl.field ? details[rl.field] : 0;
    return { ...rl, groups, fromStatement, entered: Math.max(0, Math.round(entered || 0)), deduction: r.reliefs[rl.key] };
  }).filter((x) => x.deduction > 0 || x.groups.length > 0);

  return (
    <Reveal as="section" aria-labelledby={`${id}-h`} className="rounded-2xl border-2 border-ink bg-receipt p-4 shadow-[0_4px_0_0_var(--color-ink)] sm:p-5">
      <p className="font-mono text-xs uppercase tracking-widest text-ink-3">{t("The working")}</p>
      <h2 id={`${id}-h`} className="mt-1 font-display text-xl leading-tight font-extrabold">
        {t("How we got {tax}", { tax: naira(r.totalTax) })}
      </h2>

      {/* 1. Money in → taxable income */}
      <h3 className="mt-4 font-mono text-xs font-bold uppercase tracking-widest text-ink-2">{t("1 · From money in to taxable income")}</h3>
      <ol className="mt-2 space-y-2.5">
        {steps.map((s, i) => (
          <li key={i}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className={s.kind === "total" || s.kind === "start" ? "font-semibold" : "text-ink-2"}>
                {s.kind === "minus" ? "− " : s.kind === "plus" ? "+ " : s.kind === "total" ? "= " : ""}
                {s.label}
                {s.note && <span className="block text-xs font-normal text-ink-3">{s.note}</span>}
              </span>
              <span
                className={`shrink-0 font-mono tabular-nums ${s.kind === "minus" ? "text-stamp" : s.kind === "plus" ? "text-amber" : s.kind === "total" ? "font-bold" : ""}`}
              >
                {s.kind === "minus" ? "−" : s.kind === "plus" ? "+" : ""}
                {naira(s.amount)}
              </span>
            </div>
            <div className="relative mt-1 h-2.5 overflow-hidden rounded-full bg-paper-2" aria-hidden>
              <span
                className={`absolute inset-y-0 rounded-full ${s.kind === "minus" ? "bg-stamp" : s.kind === "plus" ? "bg-amber" : s.kind === "total" ? "bg-naira" : "bg-ink"}`}
                style={{ left: `${(s.from / scale) * 100}%`, width: `${Math.max(0.5, ((s.to - s.from) / scale) * 100)}%` }}
              />
            </div>
          </li>
        ))}
      </ol>

      {/* 2. Tax band by band */}
      <h3 className="mt-6 font-mono text-xs font-bold uppercase tracking-widest text-ink-2">
        {t("2 · Tax on {amount}, band by band", { amount: naira(r.taxableIncome) })}
      </h3>
      {r.taxableIncome > 0 ? (
        <>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="mt-2 w-full"
            role="img"
            aria-label={t("Tax by band: {list}. Total {tax}.", {
              list: used.map((b) => `${naira(b.amountInBand)} at ${Math.round(b.rate * 100)}%`).join(", "),
              tax: naira(r.totalTax),
            })}
          >
            <line x1={PAD.l} x2={W - PAD.r} y1={PAD.t + h} y2={PAD.t + h} stroke="var(--color-ink)" strokeWidth="1.5" />
            {blocks.map((b) => (
              <g key={b.label}>
                {b.rate === 0 ? (
                  <rect x={b.x} y={PAD.t + h - 3} width={Math.max(1, b.bw)} height={3} fill="var(--color-naira)" />
                ) : (
                  <rect x={b.x} y={ypx(b.rate)} width={Math.max(1, b.bw - 1)} height={PAD.t + h - ypx(b.rate)} fill={BAND_FILL[b.i] ?? BAND_FILL[BAND_FILL.length - 1]} />
                )}
                {b.bw >= 24 && (
                  <text
                    x={b.x + b.bw / 2}
                    y={b.rate === 0 ? PAD.t + h - 7 : ypx(b.rate) + 12}
                    fontSize="9.5"
                    fontWeight="700"
                    textAnchor="middle"
                    fill={b.rate >= 0.21 ? "var(--color-receipt)" : "var(--color-ink)"}
                  >
                    {Math.round(b.rate * 100)}%
                  </text>
                )}
              </g>
            ))}
            {eff > 0 && (
              <g>
                <line x1={PAD.l} x2={W - PAD.r} y1={ypx(eff)} y2={ypx(eff)} stroke="var(--color-ink)" strokeDasharray="4 3" strokeWidth="1" />
                <text x={PAD.l + 2} y={ypx(eff) - 3} fontSize="8.5" fill="var(--color-ink-2)" stroke="var(--color-receipt)" strokeWidth={3} paintOrder="stroke">
                  {t("average {rate} of taxable income", { rate: percent(eff) })}
                </text>
              </g>
            )}
          </svg>
          <p className="mt-1 text-xs text-ink-3">{t("Width is the income in each band, height its rate: each block's area is the tax on that slice.")}</p>
          <dl className="mt-3 text-sm">
            {blocks.map((b) => (
              <div key={b.label} className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-dotted border-line py-1.5">
                <dt className="flex items-center gap-1.5">
                  <span className="inline-block size-2.5 shrink-0 rounded-sm" style={{ background: b.rate === 0 ? "var(--color-naira)" : (BAND_FILL[b.i] ?? BAND_FILL[BAND_FILL.length - 1]) }} aria-hidden />
                  {t(b.label)}
                </dt>
                <dd className="ml-auto font-mono text-xs whitespace-nowrap tabular-nums sm:text-sm">
                  {naira(b.amountInBand)} × {Math.round(b.rate * 100)}% = <b>{naira(b.tax)}</b>
                </dd>
              </div>
            ))}
            <div className="flex items-baseline justify-between gap-3 pt-2">
              <dt className="font-semibold">{t("Tax for {year}", { year: TAX_YEAR })}</dt>
              <dd className="font-mono font-bold tabular-nums">{naira(r.totalTax)}</dd>
            </div>
            {e.paye > 0 && (
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-ink-2">− {t("Already taken as PAYE")}</dt>
                <dd className="font-mono text-stamp tabular-nums">−{naira(e.paye)}</dd>
              </div>
            )}
            {e.wht > 0 && (
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-ink-2">− {t("Withholding tax credit")}</dt>
                <dd className="font-mono text-stamp tabular-nums">−{naira(e.wht)}</dd>
              </div>
            )}
            {credits > 0 && (
              <div className="flex items-baseline justify-between gap-3">
                <dt className="font-semibold">= {t("Left to pay for {year}", { year: TAX_YEAR })}</dt>
                <dd className="font-mono font-bold tabular-nums">{naira(e.toPay)}</dd>
              </div>
            )}
          </dl>
          {e.minWageExempt && <p className="mt-2 text-sm text-naira">{t("Minimum-wage pay is exempt: ₦0 tax. Keep your payslips.")}</p>}
        </>
      ) : (
        <p className="mt-2 text-sm text-naira">{t("Nothing is left after reliefs, so there is no tax to pay. You still need to file.")}</p>
      )}

      {/* 3. Deductions and where they came from */}
      <h3 className="mt-6 font-mono text-xs font-bold uppercase tracking-widest text-ink-2">{t("3 · Deductions, and where we found them")}</h3>
      {reliefRows.length ? (
        <ul className="mt-2 space-y-3">
          {reliefRows.map((x) => (
            <li key={x.key} className="rounded-xl bg-paper/70 p-3 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-semibold">{t(x.label)}</span>
                <span className="shrink-0 font-mono font-bold text-stamp tabular-nums">−{naira(x.deduction)}</span>
              </div>
              <p className="text-xs text-ink-3">{t(x.rule)}</p>
              {x.key === "rentRelief" && x.entered > 0 && (
                <p className="mt-1 font-mono text-xs text-ink-2">
                  {years > 1 && `${t("{total} ÷ {n} years = {year}", { total: naira(x.entered), n: years, year: naira(oneYearRent) })} · `}
                  {t("{rent} rent × 20% = {relief}", { rent: naira(oneYearRent), relief: naira(Math.round(oneYearRent * 0.2)) })}
                  {Math.round(oneYearRent * 0.2) > RENT_RELIEF_CAP ? ` → ${t("capped at {cap}", { cap: naira(RENT_RELIEF_CAP) })}` : ""}
                </p>
              )}
              {x.groups.length > 0 && (
                <ul className="mt-1.5 space-y-1">
                  {x.groups.map((g) => {
                    const on = !foundOff.includes(g.key);
                    return (
                      <li key={g.key} className={`flex items-start gap-2 text-xs ${on ? "text-ink-2" : "text-ink-3 line-through"}`}>
                        {on ? <Check className="mt-0.5 size-3.5 shrink-0 text-naira" aria-hidden /> : <X className="mt-0.5 size-3.5 shrink-0 text-stamp" aria-hidden />}
                        <span className="min-w-0 flex-1 break-words">
                          <span className="sr-only">{on ? t("Counted:") : t("Not counted:")} </span>
                          {g.label} · {g.lines.length === 1 ? t("1 payment") : t("{n} payments", { n: g.lines.length })}
                        </span>
                        <span className="shrink-0 font-mono tabular-nums">{naira(g.projected ? g.annual : g.total)}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
              {x.entered > x.fromStatement && x.groups.length > 0 && (
                <p className="mt-1 text-xs text-ink-2">{t("Plus {amount} you typed in.", { amount: naira(x.entered - x.fromStatement) })}</p>
              )}
              {x.groups.length === 0 && x.entered > 0 && <p className="mt-1 text-xs text-ink-2">{t("You typed this in on Rent & reliefs.")}</p>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-ink-2">{t("No deductions yet. Rent, pension and work costs you paid lower the tax: add them on Rent & reliefs.")}</p>
      )}
    </Reveal>
  );
}
