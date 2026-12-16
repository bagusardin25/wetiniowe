"use client";

import { ExternalLink, Printer, X } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import type { Estimate } from "@/lib/estimate";
import { naira, percent } from "@/lib/money";
import type { StateInfo } from "@/lib/states";
import { rentForOneYear, rentYearsOf, TAX_YEAR } from "@/lib/tax";
import type { Details, StatementPeriod } from "@/lib/types";
import type { T } from "./i18n";
import { Button } from "./ui";

const SITE = "wetiniowe.vercel.app";

function Row({ label, value, strong = false, note }: { label: string; value: string; strong?: boolean; note?: string }) {
  return (
    <tr className={`border-b border-ink/10 ${strong ? "bg-paper/60 font-bold" : ""}`}>
      <td className="py-1.5 pr-3 align-top">
        <span>{label}</span>
        {note && <span className="block text-[0.72rem] font-normal text-ink-3">{note}</span>}
      </td>
      <td className="py-1.5 text-right font-mono whitespace-nowrap tabular-nums">{value}</td>
    </tr>
  );
}

/**
 * Formal, A4-printable Personal Income Tax Self-Assessment Computation Sheet with
 * Nigeria Tax Act 2025 citations (Fourth Schedule, s. 30) and the Nigeria Tax Administration
 * Act 2025 return checklist (s. 13(2)) and late-filing penalty (s. 101), read from the Act's text.
 */
export default function ComputationSheet({
  e,
  details,
  period,
  state,
  accounts,
  sample,
  today,
  t,
  pidgin = false,
  onClose,
}: {
  e: Estimate;
  details: Details;
  period: StatementPeriod | null;
  state: StateInfo;
  accounts: string[];
  sample: boolean;
  today: string;
  t: T;
  pidgin?: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const { totals, result: r } = e;
  const credits = e.paye + e.wht;
  const otherReliefs = r.reliefs.nhf + r.reliefs.nhis + r.reliefs.lifeInsurance + r.reliefs.mortgageInterest;
  const yearIncome = Math.round(e.counted * e.factor);
  // The sheet goes to a tax office, so its body stays in formal English whatever the app language.
  const en: T = (text, vars) => (vars ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : text);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      id="computation-sheet-portal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-title"
      onClick={(ev) => ev.target === ev.currentTarget && onClose()}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/60 p-3 backdrop-blur-xs sm:p-6"
    >
      <div className="print-sheet animate-rise my-auto w-full max-w-3xl rounded-2xl border-2 border-ink bg-white p-5 text-ink shadow-[0_16px_40px_rgb(22_19_15/0.35)] sm:p-8">
        <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-ink/15 pb-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-ink-3">{t("Ready for printing or Save as PDF")}</p>
            <h2 id="sheet-title" className="font-display text-lg font-extrabold">
              {t("Self-assessment computation sheet")}
            </h2>
            {pidgin && <p className="text-xs text-ink-3">{t("The sheet stays in English, for the tax office.")}</p>}
          </div>
          <div className="flex items-center gap-2">
            <Button className="min-h-10 px-4 text-sm" onClick={() => window.print()}>
              <Printer className="size-4" aria-hidden />
              {t("Print / Save PDF")}
            </Button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("Close")}
              className="grid size-10 cursor-pointer place-items-center rounded-lg text-ink-2 hover:bg-paper-2 hover:text-ink"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
        </div>

        {/* Printable A4 Computation Document */}
        <article className="space-y-5 text-sm leading-relaxed">
          <header className="border-b-2 border-ink pb-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[0.7rem] font-bold uppercase tracking-widest text-naira-2">
                  WetinIOwe · {en("Personal income tax computation")}
                </p>
                <h1 className="mt-0.5 font-display text-2xl font-extrabold tracking-tight">
                  {en("Year of assessment {year} — Self-Assessment Schedule", { year: TAX_YEAR })}
                </h1>
              </div>
              {sample && (
                <span className="rounded border-2 border-amber bg-amber-soft px-2.5 py-1 font-mono text-xs font-bold uppercase tracking-wider text-amber">
                  {en("Sample data · fictional")}
                </span>
              )}
            </div>
            <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2">
              <div className="flex justify-between gap-2 border-b border-ink/10 py-1">
                <dt className="text-ink-3">{en("State of residence")}</dt>
                <dd className="font-semibold text-right">{state.name}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-ink/10 py-1">
                <dt className="text-ink-3">{en("Relevant tax authority")}</dt>
                <dd className="font-semibold text-right">{state.irs}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-ink/10 py-1">
                <dt className="text-ink-3">{en("Return due")}</dt>
                <dd className="font-mono font-semibold text-right">31 March 2027</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-ink/10 py-1">
                <dt className="text-ink-3">{en("Prepared on")}</dt>
                <dd className="font-mono font-semibold text-right">{today}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-ink/10 py-1">
                <dt className="text-ink-3">{en("Statement period")}</dt>
                <dd className="font-mono font-semibold text-right">
                  {period ? `${period.from} – ${period.to} (${period.months}m)` : `${TAX_YEAR}`}
                  {e.factor !== 1 ? ` · ×${(12 / e.months).toFixed(2)}` : ""}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-ink/10 py-1">
                <dt className="text-ink-3">{en("Statements included")}</dt>
                <dd className="font-semibold text-right">
                  {accounts.length ? accounts.join(", ") : en("Pasted alerts")}
                  {sample ? ` ${en("(sample, fictional)")}` : ""}
                </dd>
              </div>
            </dl>
          </header>

          {/* Part A: Income */}
          <section>
            <h3 className="font-mono text-xs font-bold uppercase tracking-widest text-ink-3">
              {en("Part A — Statement inflows & statutory gross income")}
            </h3>
            <table className="mt-1.5 w-full border-collapse">
              <tbody>
                <Row label={en("Total inflows read from statements")} value={naira(totals.inflow)} />
                <Row
                  label={en("Less: Non-income inflows (own transfers, family, loans, refunds)")}
                  value={totals.notIncome > 0 ? `−${naira(totals.notIncome)}` : naira(0)}
                />
                <Row
                  label={en("Counted income inflows")}
                  value={naira(e.counted)}
                  note={totals.unsure > 0 ? en("incl. {amount} you didn't confirm, counted to be safe", { amount: naira(totals.unsure) }) : undefined}
                />
                {e.factor !== 1 && (
                  <Row label={en("Projected to 12 months (×{x})", { x: (12 / e.months).toFixed(2) })} value={naira(Math.round(e.counted * e.factor))} />
                )}
                {credits > 0 && <Row label={en("Add back: Tax already deducted at source (PAYE / WHT)")} value={`+${naira(credits)}`} />}
                {e.cryptoCost > 0 && <Row label={en("Less: Cost basis of crypto sold")} value={`−${naira(e.cryptoCost)}`} />}
                <Row label={en("Statutory gross income")} value={naira(e.grossIncome)} strong />
              </tbody>
            </table>
          </section>

          {/* Part B: Deductions & Reliefs */}
          <section>
            <h3 className="font-mono text-xs font-bold uppercase tracking-widest text-ink-3">
              {en("Part B — Allowable deductions & reliefs (NTA 2025, s. 30)")}
            </h3>
            <table className="mt-1.5 w-full border-collapse">
              <tbody>
                {r.reliefs.businessExpenses > 0 && (
                  <Row label={en("Business and work costs (wholly & exclusively incurred)")} value={`−${naira(r.reliefs.businessExpenses)}`} />
                )}
                <Row
                  label={en("Rent relief (20% of rent paid, capped at ₦500,000)")}
                  value={r.reliefs.rentRelief > 0 ? `−${naira(r.reliefs.rentRelief)}` : naira(0)}
                  note={
                    details.annualRent > 0
                      ? rentYearsOf(details.rentYears) > 1
                        ? en("Rent paid: {amount} for {n} years, so one year is {year}", { amount: naira(details.annualRent), n: rentYearsOf(details.rentYears), year: naira(rentForOneYear(details.annualRent, details.rentYears)) })
                        : en("Annual rent declared: {amount}", { amount: naira(details.annualRent) })
                      : undefined
                  }
                />
                {r.reliefs.pension > 0 && <Row label={en("Pension contributions (RSA / micro-pension)")} value={`−${naira(r.reliefs.pension)}`} />}
                {otherReliefs > 0 && <Row label={en("NHF, NHIS, life insurance & owner-occupier mortgage interest")} value={`−${naira(otherReliefs)}`} />}
                <Row label={en("Total deductions & reliefs")} value={r.reliefs.total > 0 ? `−${naira(r.reliefs.total)}` : naira(0)} />
                <Row label={en("Chargeable / taxable income")} value={naira(r.taxableIncome)} strong />
              </tbody>
            </table>
          </section>

          {/* Part C: Tax Bands */}
          <section>
            <h3 className="font-mono text-xs font-bold uppercase tracking-widest text-ink-3">
              {en("Part C — Progressive tax bands (NTA 2025, Fourth Schedule)")}
            </h3>
            <table className="mt-1.5 w-full border-collapse">
              <thead>
                <tr className="border-b-2 border-ink/20 text-left font-mono text-xs uppercase text-ink-3">
                  <th className="py-1.5 pr-3">{en("Band")}</th>
                  <th className="py-1.5 pr-3 text-right">{en("Rate")}</th>
                  <th className="py-1.5 pr-3 text-right">{en("Income in band")}</th>
                  <th className="py-1.5 text-right">{en("Tax")}</th>
                </tr>
              </thead>
              <tbody>
                {r.bands
                  .filter((b) => b.amountInBand > 0)
                  .map((b) => (
                    <tr key={b.label} className="border-b border-ink/10">
                      <td className="py-1.5 pr-3">{en(b.label)}</td>
                      <td className="py-1.5 pr-3 text-right font-mono tabular-nums">{percent(b.rate, 0)}</td>
                      <td className="py-1.5 pr-3 text-right font-mono tabular-nums">{naira(b.amountInBand)}</td>
                      <td className="py-1.5 text-right font-mono tabular-nums">{naira(b.tax)}</td>
                    </tr>
                  ))}
                {r.taxableIncome === 0 && (
                  <tr className="border-b border-ink/10">
                    <td className="py-1.5 pr-3">{en("First ₦800k")}</td>
                    <td className="py-1.5 pr-3 text-right font-mono tabular-nums">0%</td>
                    <td className="py-1.5 pr-3 text-right font-mono tabular-nums">{naira(0)}</td>
                    <td className="py-1.5 text-right font-mono tabular-nums">{naira(0)}</td>
                  </tr>
                )}
              </tbody>
            </table>

            <table className="mt-2 w-full border-collapse">
              <tbody>
                <Row
                  label={en("Annual tax payable (effective rate {rate})", { rate: percent(r.effectiveRate) })}
                  value={naira(r.totalTax)}
                  strong={credits === 0}
                />
                {e.paye > 0 && <Row label={en("Less: PAYE already remitted by employer")} value={`−${naira(e.paye)}`} />}
                {e.wht > 0 && <Row label={en("Less: Withholding tax (WHT) credit notes")} value={`−${naira(e.wht)}`} />}
                {credits > 0 && <Row label={en("Net balance payable by 31 March 2027")} value={naira(e.toPay)} strong />}
              </tbody>
            </table>

            {e.grossIncome > 0 && (
              <p className="mt-2 text-xs text-ink-2">
                {en("Reference (pre-2026 PITA): on the same income and deductions, tax would have been {old} (CRA {cra}).", {
                  old: naira(e.oldLaw.totalTax),
                  cra: naira(e.oldLaw.cra),
                })}
              </p>
            )}
          </section>

          {/* Part D: Statement of accounts, attested (NTAA 2025 s. 13(2)(d)) */}
          <section>
            <h3 className="font-mono text-xs font-bold uppercase tracking-widest text-ink-3">
              {en("Part D — Statement of income and business costs (NTAA 2025, s. 13(2)(d))")}
            </h3>
            <table className="mt-1.5 w-full border-collapse">
              <tbody>
                <Row
                  label={en("Income received from work, business and other sources")}
                  value={naira(yearIncome)}
                  note={e.factor !== 1 ? en("Projected to 12 months from your statements") : en("Sorted from your statements; every line is in the Tax Pack CSV")}
                />
                <Row label={en("Less: business and work costs")} value={r.reliefs.businessExpenses > 0 ? `−${naira(r.reliefs.businessExpenses)}` : naira(0)} />
                <Row label={en("Net income for the year")} value={naira(Math.max(0, yearIncome - r.reliefs.businessExpenses))} strong />
              </tbody>
            </table>
            <div className="mt-2 rounded-lg border border-dashed border-ink/30 p-3 text-xs">
              <p className="text-ink-2">
                {en("I attest that this statement of my income and business costs for {year} is true and complete.", { year: TAX_YEAR })}
              </p>
              <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-3">
                {[en("Full name"), en("Signature"), en("Date")].map((label) => (
                  <div key={label}>
                    <dd className="h-6 border-b border-ink/40" />
                    <dt className="mt-1 font-mono text-[0.68rem] uppercase tracking-wider text-ink-3">{label}</dt>
                  </div>
                ))}
              </dl>
            </div>
          </section>

          {/* Part E: What the return must contain (NTAA 2025 s. 13(2)) + documents + portal */}
          <section className="rounded-xl border border-ink/15 bg-paper/40 p-3 text-xs">
            <p className="font-mono font-bold uppercase tracking-wider text-ink-3">{en("Part E — What your return must contain (NTAA 2025, s. 13(2))")}</p>
            <ol className="mt-1.5 list-[lower-alpha] space-y-1 pl-5 text-ink-2">
              <li>{en("A completed self-assessment form, from {irs}.", { irs: state.irs })}</li>
              <li>{en("Your income from every source: Part A.")}</li>
              <li>{en("Your reliefs and tax computation: Parts B and C.")}</li>
              <li>{en("If you earn from work or business, a statement of accounts you attest: Part D, signed.")}</li>
              <li>{en("Evidence that you paid the tax: the receipt {irs} gives you.", { irs: state.irs })}</li>
            </ol>
            <p className="mt-2.5 font-mono font-bold uppercase tracking-wider text-ink-3">{en("Supporting documents to keep")}</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-ink-2">
              <li>{en("Bank statements and sorted inflow ledger (WetinIOwe Tax Pack CSV).")}</li>
              {details.annualRent > 0 && <li>{en("Tenancy agreement and rent receipts in your name (required for rent relief).")}</li>}
              {r.reliefs.pension > 0 && <li>{en("RSA / micro-pension contribution statement from your PFA.")}</li>}
              {e.paye > 0 && <li>{en("Employer payslips / annual PAYE tax deduction card.")}</li>}
              {e.wht > 0 && <li>{en("Withholding tax (WHT) credit notes issued by clients.")}</li>}
            </ul>
            {state.portalUrl && (
              <p className="mt-2 flex flex-wrap items-center gap-1.5 font-semibold text-ink">
                <span>{en("Official filing portal:")}</span>
                <a
                  href={state.portalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-naira-2 underline underline-offset-2"
                >
                  {state.portalName} ({state.portalUrl.replace(/^https?:\/\//, "")})
                  <ExternalLink className="no-print size-3" aria-hidden />
                </a>
              </p>
            )}
          </section>

          <footer className="border-t border-dashed border-ink/20 pt-3 text-[0.7rem] text-ink-3">
            <p>
              {en(
                "Generated client-side by WetinIOwe ({site}). Bands and reliefs follow the Nigeria Tax Act 2025 (Fourth Schedule & s. 30) as summarised by PwC Worldwide Tax Summaries (reviewed 29 May 2026). Every taxable person files a return even with nothing to pay (Nigeria Tax Administration Act 2025, s. 13); filing late costs ₦100,000 for the first month and ₦50,000 for each month after (s. 101). 31 March is the date tax authorities have announced for individual returns. This schedule is a working estimate, not legal or tax advice; verify all figures before submitting to your State IRS.",
                { site: SITE },
              )}
            </p>
          </footer>
        </article>
      </div>
    </div>,
    document.body,
  );
}
