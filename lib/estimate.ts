import { totalsOf, type Totals } from "./classify";
import { computeTax } from "./tax";
import type { ClassifiedTxn, Details, StatementPeriod, TaxResult } from "./types";

export interface Estimate {
  totals: Totals;
  /** Income + lines the user did not confirm (counted to be safe). */
  counted: number;
  months: number;
  /** 12 / months when projecting a part-year statement, else 1. */
  factor: number;
  grossIncome: number;
  result: TaxResult;
  /** What the "every transfer is taxed" myth would charge on the same reliefs. */
  mythTax: number;
  /** mythTax − result.totalTax: what sorting saved. */
  mythCost: number;
  countsShare: number;
}

export function estimate(txns: ClassifiedTxn[], details: Details, period: StatementPeriod | null): Estimate {
  const totals = totalsOf(txns);
  const months = period?.months ?? 12;
  const factor = details.projectToFullYear && months < 12 ? 12 / months : 1;
  const counted = totals.income + totals.unsure;
  const grossIncome = Math.round(counted * factor);
  const result = computeTax({ ...details, grossIncome });
  const mythTax = computeTax({ ...details, grossIncome: Math.round(totals.inflow * factor) }).totalTax;
  return {
    totals,
    counted,
    months,
    factor,
    grossIncome,
    result,
    mythTax,
    mythCost: Math.max(0, mythTax - result.totalTax),
    countsShare: totals.inflow ? counted / totals.inflow : 0,
  };
}

/** Plain-text figures the user can copy into a State IRS self-assessment form. */
export function filingSummary(e: Estimate, details: Details, stateName: string, irs: string, naira: (n: number) => string): string {
  const r = e.result.reliefs;
  const reliefs = [
    r.rentRelief && `rent relief ${naira(r.rentRelief)}`,
    r.pension && `pension ${naira(r.pension)}`,
    r.nhf && `NHF ${naira(r.nhf)}`,
    r.nhis && `NHIS ${naira(r.nhis)}`,
    r.lifeInsurance && `life insurance ${naira(r.lifeInsurance)}`,
    r.mortgageInterest && `home loan interest ${naira(r.mortgageInterest)}`,
    r.businessExpenses && `work costs ${naira(r.businessExpenses)}`,
  ].filter(Boolean);
  return [
    "WetinIOwe estimate — year of assessment 2026 (Nigeria Tax Act 2025)",
    `State of residence: ${stateName} (${irs})`,
    `Gross income: ${naira(e.grossIncome)}${e.factor !== 1 ? ` (projected from ${e.months} months)` : ""}`,
    `Reliefs: ${reliefs.length ? reliefs.join("; ") : "none"} (total ${naira(r.total)})`,
    `Taxable income: ${naira(e.result.taxableIncome)}`,
    `Tax payable: ${naira(e.result.totalTax)}`,
    `Annual rent declared: ${naira(details.annualRent)}`,
    "Estimate only, not tax advice. Check the figures before you file.",
  ].join("\n");
}
